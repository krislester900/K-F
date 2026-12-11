import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import {
  FIELD_LIMITS,
  type BannerColor,
  type DumpKind,
  type FocusMode,
  type Salon,
  type StickerShape,
  type UserPrivateSettings,
  type UserProfile
} from "../types/models";
import type { ThoughtMusicPreset } from "../utils/musicPlayer";
import { toCanonicalYoutubeUrl } from "../utils/youtube";

function clampStr(val: string, maxLen: number): string {
  return val.trim().slice(0, maxLen);
}

export async function ensureUserDocuments(user: User): Promise<{
  profile: UserProfile;
  settings: UserPrivateSettings;
}> {
  const uid = user.uid;
  const userRef = doc(db, "users", uid);
  const settingsRef = doc(db, "users", uid, "private", "settings");

  let profileData: UserProfile | null = null;
  let settingsData: UserPrivateSettings | null = null;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      profileData = snap.data() as UserProfile;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }

  if (!profileData) {
    const rawName = user.displayName || user.email?.split("@")[0] || "Utilisateur";
    const displayName = clampStr(rawName, FIELD_LIMITS.displayNameMax) || "Utilisateur";
    const handleBase = displayName.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24) || "membre";
    const payload = {
      uid,
      displayName,
      handle: `@${handleBase}`,
      bio: "",
      avatarKey: "kris-mascot",
      photoDataUrl: "",
      bannerColor: "bg-pop-pink" as BannerColor,
      moodTag: "Dispo",
      thoughtText: "",
      thoughtMusicTitle: "",
      thoughtMusicPreset: "none" as ThoughtMusicPreset,
      thoughtMusicUrl: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    try {
      await setDoc(userRef, payload);
      const createdSnap = await getDoc(userRef);
      profileData = createdSnap.data() as UserProfile;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}`);
    }
  }

  try {
    const snap = await getDoc(settingsRef);
    if (snap.exists()) {
      settingsData = snap.data() as UserPrivateSettings;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/settings`);
  }

  if (!settingsData) {
    const payload = {
      ownerId: uid,
      email: clampStr(user.email || "", FIELD_LIMITS.emailMax),
      phone: "",
      theme: "light" as const,
      sounds: true,
      dumpNotifs: true,
      readReceipts: true,
      showLoaderOnStart: true,
      focusMode: "off" as FocusMode,
      keepScreenAwake: false,
      pushNotificationsEnabled: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };
    try {
      await setDoc(settingsRef, payload);
      const createdSnap = await getDoc(settingsRef);
      settingsData = createdSnap.data() as UserPrivateSettings;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${uid}/private/settings`);
    }
  }

  return { profile: profileData!, settings: settingsData! };
}

export async function updateUserProfileAndPhone(
  uid: string,
  updates: {
    displayName: string;
    handle: string;
    bio: string;
    avatarKey: string;
    photoDataUrl: string;
    bannerColor: BannerColor;
    moodTag: string;
    thoughtText: string;
    thoughtMusicTitle: string;
    thoughtMusicPreset: ThoughtMusicPreset;
    thoughtMusicUrl?: string;
    phone: string;
  }
): Promise<void> {
  const userRef = doc(db, "users", uid);
  const settingsRef = doc(db, "users", uid, "private", "settings");
  const cleanUrl =
    updates.thoughtMusicPreset === "youtube"
      ? toCanonicalYoutubeUrl(updates.thoughtMusicUrl || "").slice(0, FIELD_LIMITS.thoughtMusicUrlMax)
      : "";

  try {
    await updateDoc(userRef, {
      displayName: clampStr(updates.displayName, FIELD_LIMITS.displayNameMax) || "Utilisateur",
      handle: clampStr(updates.handle, FIELD_LIMITS.handleMax) || "@membre",
      bio: clampStr(updates.bio, FIELD_LIMITS.bioMax),
      avatarKey: clampStr(updates.avatarKey, 64) || "kris-mascot",
      photoDataUrl: updates.photoDataUrl.slice(0, 35000),
      bannerColor: updates.bannerColor,
      moodTag: clampStr(updates.moodTag, FIELD_LIMITS.moodTagMax),
      thoughtText: clampStr(updates.thoughtText, FIELD_LIMITS.thoughtTextMax),
      thoughtMusicTitle: clampStr(updates.thoughtMusicTitle, FIELD_LIMITS.thoughtMusicTitleMax),
      thoughtMusicPreset: updates.thoughtMusicPreset,
      thoughtMusicUrl: cleanUrl,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }

  try {
    await updateDoc(settingsRef, {
      phone: clampStr(updates.phone, FIELD_LIMITS.phoneMax),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/settings`);
  }
}

export async function updateMyThoughtBubble(
  uid: string,
  updates: {
    moodTag?: string;
    thoughtText: string;
    thoughtMusicTitle: string;
    thoughtMusicPreset: ThoughtMusicPreset;
    thoughtMusicUrl?: string;
  }
): Promise<void> {
  const userRef = doc(db, "users", uid);
  const cleanUrl =
    updates.thoughtMusicPreset === "youtube"
      ? toCanonicalYoutubeUrl(updates.thoughtMusicUrl || "").slice(0, FIELD_LIMITS.thoughtMusicUrlMax)
      : "";
  const payload: Record<string, unknown> = {
    thoughtText: clampStr(updates.thoughtText, FIELD_LIMITS.thoughtTextMax),
    thoughtMusicTitle: clampStr(updates.thoughtMusicTitle, FIELD_LIMITS.thoughtMusicTitleMax),
    thoughtMusicPreset: updates.thoughtMusicPreset,
    thoughtMusicUrl: cleanUrl,
    updatedAt: serverTimestamp()
  };
  if (updates.moodTag !== undefined) {
    payload.moodTag = clampStr(updates.moodTag, FIELD_LIMITS.moodTagMax);
  }
  try {
    await updateDoc(userRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateUserSettings(
  uid: string,
  updates: Partial<
    Pick<
      UserPrivateSettings,
      | "theme"
      | "sounds"
      | "dumpNotifs"
      | "readReceipts"
      | "showLoaderOnStart"
      | "focusMode"
      | "keepScreenAwake"
      | "pushNotificationsEnabled"
      | "phone"
    >
  >
): Promise<void> {
  const settingsRef = doc(db, "users", uid, "private", "settings");
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.theme !== undefined) clean.theme = updates.theme;
  if (updates.sounds !== undefined) clean.sounds = updates.sounds;
  if (updates.dumpNotifs !== undefined) clean.dumpNotifs = updates.dumpNotifs;
  if (updates.readReceipts !== undefined) clean.readReceipts = updates.readReceipts;
  if (updates.showLoaderOnStart !== undefined) clean.showLoaderOnStart = updates.showLoaderOnStart;
  if (updates.focusMode !== undefined) clean.focusMode = updates.focusMode;
  if (updates.keepScreenAwake !== undefined) clean.keepScreenAwake = updates.keepScreenAwake;
  if (updates.pushNotificationsEnabled !== undefined) clean.pushNotificationsEnabled = updates.pushNotificationsEnabled;
  if (updates.phone !== undefined) clean.phone = clampStr(updates.phone, FIELD_LIMITS.phoneMax);

  try {
    await updateDoc(settingsRef, clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/settings`);
  }
}

export async function createContact(
  uid: string,
  input: {
    name: string;
    phone: string;
    avatarKey: string;
    photoDataUrl?: string;
    userUid?: string;
    online?: boolean;
    note?: string;
    thoughtText?: string;
    thoughtMusicTitle?: string;
    thoughtMusicPreset?: ThoughtMusicPreset;
    thoughtMusicUrl?: string;
  }
): Promise<string> {
  const cleanPhone = clampStr(input.phone, FIELD_LIMITS.phoneMax);
  if (cleanPhone.length < 3) {
    throw new Error("Indique un numéro ou identifiant d'au moins 3 caractères.");
  }
  const cleanUrl =
    input.thoughtMusicPreset === "youtube"
      ? toCanonicalYoutubeUrl(input.thoughtMusicUrl || "").slice(0, FIELD_LIMITS.thoughtMusicUrlMax)
      : "";
  const payload = {
    ownerId: uid,
    userUid: clampStr(input.userUid || "", 128),
    name: clampStr(input.name, FIELD_LIMITS.contactNameMax) || "Contact",
    phone: cleanPhone,
    avatarKey: clampStr(input.avatarKey, 64) || "kris-mascot",
    photoDataUrl: (input.photoDataUrl || "").slice(0, 35000),
    online: input.online ?? true,
    favorite: false,
    note: clampStr(input.note || "", FIELD_LIMITS.contactNoteMax),
    thoughtText: clampStr(input.thoughtText || "", FIELD_LIMITS.thoughtTextMax),
    thoughtMusicTitle: clampStr(input.thoughtMusicTitle || "", FIELD_LIMITS.thoughtMusicTitleMax),
    thoughtMusicPreset: input.thoughtMusicPreset || "none",
    thoughtMusicUrl: cleanUrl,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  try {
    const ref = await addDoc(collection(db, "contacts"), payload);
    return ref.id;
  } catch (error) {
    // Older deployed rules may not know `userUid` yet: retry once without it
    // so adding a friend never breaks because of the extra field.
    if (payload.userUid) {
      const { userUid: _omit, ...legacyPayload } = payload;
      try {
        const ref = await addDoc(collection(db, "contacts"), legacyPayload);
        return ref.id;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.CREATE, "contacts");
      }
    }
    handleFirestoreError(error, OperationType.CREATE, "contacts");
  }
}

export async function updateContactThought(
  contactId: string,
  updates: {
    thoughtText?: string;
    thoughtMusicTitle?: string;
    thoughtMusicPreset?: ThoughtMusicPreset;
    thoughtMusicUrl?: string;
    photoDataUrl?: string;
    note?: string;
    userUid?: string;
  }
): Promise<void> {
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.userUid !== undefined) clean.userUid = clampStr(updates.userUid, 128);
  if (updates.thoughtText !== undefined) clean.thoughtText = clampStr(updates.thoughtText, FIELD_LIMITS.thoughtTextMax);
  if (updates.thoughtMusicTitle !== undefined) clean.thoughtMusicTitle = clampStr(updates.thoughtMusicTitle, FIELD_LIMITS.thoughtMusicTitleMax);
  if (updates.thoughtMusicPreset !== undefined) clean.thoughtMusicPreset = updates.thoughtMusicPreset;
  if (updates.thoughtMusicUrl !== undefined) {
    clean.thoughtMusicUrl =
      updates.thoughtMusicPreset === "youtube" || updates.thoughtMusicPreset === undefined
        ? toCanonicalYoutubeUrl(updates.thoughtMusicUrl).slice(0, FIELD_LIMITS.thoughtMusicUrlMax)
        : "";
  }
  if (updates.photoDataUrl !== undefined) clean.photoDataUrl = updates.photoDataUrl.slice(0, 35000);
  if (updates.note !== undefined) clean.note = clampStr(updates.note, FIELD_LIMITS.contactNoteMax);

  try {
    await updateDoc(doc(db, "contacts", contactId), clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contacts/${contactId}`);
  }
}

export async function toggleContactFavorite(contactId: string, favorite: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, "contacts", contactId), {
      favorite,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `contacts/${contactId}`);
  }
}

export async function removeContact(contactId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "contacts", contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `contacts/${contactId}`);
  }
}

export async function createSalon(
  uid: string,
  input: {
    name: string;
    statusText: string;
    category: "direct" | "group";
    avatarKey: string;
    photoDataUrl?: string;
    memberNames: string[];
    memberIds?: string[];
  }
): Promise<string> {
  try {
    const memberIds = Array.from(
      new Set([uid, ...(input.memberIds || []).filter((id) => typeof id === "string" && id.trim().length > 0)])
    ).slice(0, 20);
    const ref = await addDoc(collection(db, "salons"), {
      ownerId: uid,
      memberIds,
      name: clampStr(input.name, FIELD_LIMITS.salonNameMax) || "Nouveau Salon",
      statusText: clampStr(input.statusText, FIELD_LIMITS.salonStatusMax) || "En ligne",
      category: input.category,
      avatarKey: clampStr(input.avatarKey, 64) || "kris-mascot",
      photoDataUrl: (input.photoDataUrl || "").slice(0, 35000),
      memberNames: input.memberNames.slice(0, 20),
      watcherNames: [],
      pinned: false,
      unreadCount: 0,
      lastMessageText: "",
      lastMessageSender: "",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "salons");
  }
}

export async function updateSalonMeta(
  salonId: string,
  updates: Partial<{
    name: string;
    statusText: string;
    pinned: boolean;
    unreadCount: number;
    avatarKey: string;
    photoDataUrl: string;
    watcherNames: string[];
    memberNames: string[];
    memberIds: string[];
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, FIELD_LIMITS.salonNameMax) || "Salon";
  if (updates.statusText !== undefined) payload.statusText = clampStr(updates.statusText, FIELD_LIMITS.salonStatusMax);
  if (updates.pinned !== undefined) payload.pinned = updates.pinned;
  if (updates.unreadCount !== undefined) payload.unreadCount = Math.max(0, Math.min(999, Math.round(updates.unreadCount)));
  if (updates.avatarKey !== undefined) payload.avatarKey = clampStr(updates.avatarKey, 64);
  if (updates.photoDataUrl !== undefined) payload.photoDataUrl = updates.photoDataUrl.slice(0, 35000);
  if (updates.watcherNames !== undefined) payload.watcherNames = updates.watcherNames.slice(0, 20);
  if (updates.memberNames !== undefined) payload.memberNames = updates.memberNames.slice(0, 20);
  if (updates.memberIds !== undefined) {
    payload.memberIds = Array.from(new Set(updates.memberIds.filter((id) => typeof id === "string" && id.trim().length > 0))).slice(0, 20);
  }

  try {
    await updateDoc(doc(db, "salons", salonId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `salons/${salonId}`);
  }
}

export async function deleteSalon(salonId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "salons", salonId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `salons/${salonId}`);
  }
}

/**
 * Delete a conversation for the current user: owners delete the salon for
 * everyone; other members leave it (removed from memberIds, so it disappears
 * from their list and they lose access to its messages).
 */
export async function deleteSalonForUser(salon: Salon, uid: string, displayName?: string): Promise<void> {
  if (salon.ownerId === uid) {
    await deleteSalon(salon.id);
    return;
  }
  try {
    await updateDoc(doc(db, "salons", salon.id), {
      memberIds: (salon.memberIds || []).filter((id) => id !== uid),
      memberNames: (salon.memberNames || []).filter(
        (n) => !displayName || n.toLowerCase() !== displayName.toLowerCase()
      ),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `salons/${salon.id}`);
  }
}

export async function fetchRecentSalonMessages(
  salonId: string,
  maxItems = 6
): Promise<Array<{ id: string; senderName: string; text: string; type: string; createdAtMs: number }>> {
  const msgPath = `salons/${salonId}/messages`;
  try {
    const q = query(collection(db, msgPath), orderBy("createdAt", "desc"), limit(Math.max(1, Math.min(12, maxItems))));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data() as Record<string, unknown>;
        const ts = data.createdAt as { toMillis?: () => number } | undefined;
        return {
          id: d.id,
          senderName: typeof data.senderName === "string" ? data.senderName : "Membre",
          text: typeof data.text === "string" ? data.text : "",
          type: typeof data.type === "string" ? data.type : "text",
          createdAtMs: ts?.toMillis?.() ?? 0
        };
      })
      .reverse();
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, msgPath);
  }
}

export async function sendSalonMessage(
  uid: string,
  salonId: string,
  senderName: string,
  senderAvatarKey: string,
  input: {
    type: "text" | "sticker" | "audio" | "thought";
    text: string;
    stickerTag?: string;
    stickerFrameClass?: string;
    stickerImgKey?: string;
    stickerPhotoDataUrl?: string;
    audioDurationSec?: number;
    audioDataUrl?: string;
    mentions?: string[];
    currentWatchers?: string[];
    readByOwner: boolean;
  }
): Promise<void> {
  const msgPath = `salons/${salonId}/messages`;
  const cleanSender = clampStr(senderName, FIELD_LIMITS.displayNameMax) || "Moi";
  const cleanText = clampStr(input.text, FIELD_LIMITS.messageTextMax);
  const mentions = (input.mentions || []).slice(0, 10);
  const summary =
    input.type === "sticker"
      ? `[Sticker] ${clampStr(input.stickerTag || "POP", 24)}`
      : input.type === "audio"
        ? `Note vocale (${input.audioDurationSec || 4}s)`
        : input.type === "thought"
          ? `Pensée : ${cleanText}`
          : cleanText;

  const nextWatchers = Array.from(
    new Set([...(input.currentWatchers || []), ...mentions])
  ).slice(0, 20);

  const salonPatch: Record<string, unknown> = {
    lastMessageText: clampStr(summary, 200),
    lastMessageSender: cleanSender,
    unreadCount: 0,
    updatedAt: serverTimestamp()
  };
  if (mentions.length > 0) {
    salonPatch.watcherNames = nextWatchers;
  }

  // Send the message first: delivery must never depend on the salon preview
  // update below (a non-owner member's preview patch can be rejected by the
  // stricter salon rules, which would otherwise block their messages entirely).
  try {
    await addDoc(collection(db, msgPath), {
      ownerId: uid,
      senderName: cleanSender,
      senderAvatarKey: clampStr(senderAvatarKey, 64) || "kris-mascot",
      type: input.type,
      text: cleanText,
      stickerTag: clampStr(input.stickerTag || "", 24),
      stickerFrameClass: clampStr(input.stickerFrameClass || "", 48),
      stickerImgKey: clampStr(input.stickerImgKey || "", 64),
      stickerPhotoDataUrl: (input.stickerPhotoDataUrl || "").slice(0, 35000),
      audioDurationSec: Math.max(0, Math.min(300, Math.round(input.audioDurationSec || 0))),
      audioDataUrl: (input.audioDataUrl || "").slice(0, 60000),
      mentions,
      // A message is unread until the other participant actually opens the
      // conversation (see markSalonMessagesRead). Never mark it read on send.
      readByOwner: false,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, msgPath);
  }

  // Best-effort salon preview for the conversation list: log only, never throw.
  try {
    await updateDoc(doc(db, "salons", salonId), salonPatch);
  } catch (error) {
    console.error("Salon preview update failed (message was sent):", error instanceof Error ? error.message : String(error));
  }
}

let presenceWarned = false;

/** Best-effort presence heartbeat. Never throws (e.g. before rules deploy). */
export async function touchPresence(uid: string, state: "online" | "offline"): Promise<void> {
  const ref = doc(db, "presence", uid);
  try {
    await updateDoc(ref, {
      state,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch {
    try {
      await setDoc(ref, {
        uid,
        state,
        lastSeenAt: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    } catch (error) {
      if (!presenceWarned) {
        presenceWarned = true;
        console.warn("Presence update unavailable:", error instanceof Error ? error.message : String(error));
      }
    }
  }
}

/** Mark messages as read by the current viewer. Best-effort, never throws. */
export async function markSalonMessagesRead(salonId: string, messageIds: string[]): Promise<void> {
  const ids = Array.from(new Set(messageIds)).filter(Boolean);
  if (ids.length === 0) return;
  try {
    for (let i = 0; i < ids.length; i += 100) {
      const batch = writeBatch(db);
      for (const id of ids.slice(i, i + 100)) {
        batch.update(doc(db, "salons", salonId, "messages", id), { readByOwner: true });
      }
      await batch.commit();
    }
  } catch (error) {
    console.warn("Mark messages read failed:", error instanceof Error ? error.message : String(error));
  }
}

export async function deleteSalonMessage(salonId: string, messageId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "salons", salonId, "messages", messageId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `salons/${salonId}/messages/${messageId}`);
  }
}

export async function createDump(
  uid: string,
  profile: UserProfile,
  input: {
    kind: DumpKind;
    text: string;
    mediaKey: string;
    videoDataUrl?: string;
    posterDataUrl?: string;
    videoMeta?: string;
    communityId?: string;
    communityName?: string;
    accentClass: string;
  }
): Promise<void> {
  try {
    const cleanText =
      clampStr(input.text, FIELD_LIMITS.dumpTextMax) ||
      (input.kind === "video" ? "Statut vidéo" : "Statut");
    await addDoc(collection(db, "dumps"), {
      ownerId: uid,
      authorName: clampStr(profile.displayName, FIELD_LIMITS.displayNameMax) || "Utilisateur",
      authorAvatarKey: clampStr(profile.avatarKey, 64) || "kris-mascot",
      kind: input.kind,
      text: cleanText,
      mediaKey: clampStr(input.mediaKey, 64),
      videoDataUrl: (input.videoDataUrl || "").slice(0, 550000),
      posterDataUrl: (input.posterDataUrl || "").slice(0, 35000),
      videoMeta: clampStr(input.videoMeta || "", 80),
      communityId: clampStr(input.communityId || "", 128),
      communityName: clampStr(input.communityName || "", FIELD_LIMITS.communityNameMax),
      accentClass: clampStr(input.accentClass, 48) || "bg-pop-yellow",
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "dumps");
  }
}

export async function createCommunity(
  uid: string,
  profile: UserProfile,
  input: {
    name: string;
    description: string;
    topic: string;
    avatarKey: string;
    photoDataUrl?: string;
    accentClass: string;
  }
): Promise<string> {
  const cleanName = clampStr(input.name, FIELD_LIMITS.communityNameMax);
  if (!cleanName) {
    throw new Error("Donne un nom à ta communauté.");
  }
  const cleanCreator = clampStr(profile.displayName, FIELD_LIMITS.displayNameMax) || "Membre";
  const communityRef = doc(collection(db, "communities"));
  const memberRef = doc(db, "communities", communityRef.id, "members", uid);
  const batch = writeBatch(db);

  batch.set(communityRef, {
    ownerId: uid,
    creatorName: cleanCreator,
    name: cleanName,
    description: clampStr(input.description, FIELD_LIMITS.communityDescMax),
    topic: clampStr(input.topic, FIELD_LIMITS.communityTopicMax) || "Général",
    avatarKey: clampStr(input.avatarKey, 64) || "kris-mascot",
    photoDataUrl: (input.photoDataUrl || "").slice(0, 35000),
    accentClass: clampStr(input.accentClass, 48) || "bg-pop-yellow",
    membersCount: 1,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  batch.set(memberRef, {
    ownerId: uid,
    memberName: cleanCreator,
    createdAt: serverTimestamp()
  });

  try {
    await batch.commit();
    return communityRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `communities/${communityRef.id}`);
  }
}

export async function toggleCommunityMembership(
  uid: string,
  communityId: string,
  memberName: string,
  currentlyMember: boolean
): Promise<void> {
  const communityRef = doc(db, "communities", communityId);
  const memberRef = doc(db, "communities", communityId, "members", uid);
  const batch = writeBatch(db);

  if (currentlyMember) {
    batch.delete(memberRef);
    batch.update(communityRef, {
      membersCount: increment(-1),
      updatedAt: serverTimestamp()
    });
  } else {
    batch.set(memberRef, {
      ownerId: uid,
      memberName: clampStr(memberName, FIELD_LIMITS.displayNameMax) || "Membre",
      createdAt: serverTimestamp()
    });
    batch.update(communityRef, {
      membersCount: increment(1),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `communities/${communityId}/members/${uid}`);
  }
}

export async function deleteCommunity(communityId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "communities", communityId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `communities/${communityId}`);
  }
}

export async function toggleDumpLike(uid: string, dumpId: string, currentlyLiked: boolean): Promise<void> {
  const dumpRef = doc(db, "dumps", dumpId);
  const likeRef = doc(db, "dumps", dumpId, "likes", uid);
  const batch = writeBatch(db);

  if (currentlyLiked) {
    batch.delete(likeRef);
    batch.update(dumpRef, {
      likesCount: increment(-1),
      updatedAt: serverTimestamp()
    });
  } else {
    batch.set(likeRef, {
      ownerId: uid,
      createdAt: serverTimestamp()
    });
    batch.update(dumpRef, {
      likesCount: increment(1),
      updatedAt: serverTimestamp()
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `dumps/${dumpId}/likes/${uid}`);
  }
}

export async function deleteDump(dumpId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "dumps", dumpId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dumps/${dumpId}`);
  }
}

export async function createSticker(
  uid: string,
  creatorName: string,
  input: {
    tag: string;
    frameClass: string;
    imgKey: string;
    photoDataUrl?: string;
    shape: StickerShape;
    rotation: number;
    isPublic: boolean;
  }
): Promise<void> {
  try {
    await addDoc(collection(db, "stickers"), {
      ownerId: uid,
      creatorName: clampStr(creatorName, FIELD_LIMITS.displayNameMax) || "Utilisateur",
      tag: clampStr(input.tag.toUpperCase(), FIELD_LIMITS.stickerTagMax) || "POP",
      frameClass: clampStr(input.frameClass, 48) || "bg-pop-pink",
      imgKey: clampStr(input.imgKey, 64) || "victor",
      photoDataUrl: (input.photoDataUrl || "").slice(0, 35000),
      shape: input.shape,
      rotation: Math.max(-15, Math.min(15, Math.round(input.rotation))),
      isPublic: input.isPublic,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "stickers");
  }
}

export async function deleteSticker(stickerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, "stickers", stickerId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `stickers/${stickerId}`);
  }
}

const LEGACY_TEST_PHONES = new Set([
  "+33 6 11 22 33 44",
  "+33 6 77 88 99 00",
  "+33 6 54 32 10 98",
  "+33 6 23 45 67 89",
  "+33 6 19 28 37 46"
]);

const LEGACY_TEST_NAMES = new Set(["Léo & Mochi", "Maya", "Sacha", "Nino", "Victor"]);

export async function purgeLegacyMockData(uid: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    let ops = 0;

    // 1. Clean legacy test contacts
    const cSnap = await getDocs(query(collection(db, "contacts"), where("ownerId", "==", uid), limit(50)));
    cSnap.forEach((d) => {
      const data = d.data() as { phone?: string; name?: string };
      if ((data.phone && LEGACY_TEST_PHONES.has(data.phone)) || (data.name && LEGACY_TEST_NAMES.has(data.name))) {
        batch.delete(d.ref);
        ops++;
      }
    });

    // 2. Clean legacy test salons
    const sSnap = await getDocs(query(collection(db, "salons"), where("memberIds", "array-contains", uid), limit(50)));
    sSnap.forEach((d) => {
      const data = d.data() as { ownerId?: string; name?: string; lastMessageSender?: string };
      if (
        data.ownerId === uid &&
        ((data.name === "Crew Atelier 2026" && data.lastMessageSender === "Maya") ||
          (data.name === "Léo & Mochi" && data.lastMessageSender === "Léo & Mochi"))
      ) {
        batch.delete(d.ref);
        ops++;
      }
    });

    // 3. Clean legacy starter dump owned by user
    const dSnap = await getDocs(query(collection(db, "dumps"), where("ownerId", "==", uid), limit(50)));
    dSnap.forEach((d) => {
      const data = d.data() as { text?: string };
      if (data.text?.includes("Ouverture du QG kris&her 2026")) {
        batch.delete(d.ref);
        ops++;
      }
    });

    // 4. Clean legacy starter stickers owned by user
    const stSnap = await getDocs(query(collection(db, "stickers"), where("ownerId", "==", uid), limit(50)));
    stSnap.forEach((d) => {
      const data = d.data() as { tag?: string; imgKey?: string };
      if ((data.tag === "POP 2026" && data.imgKey === "victor") || (data.tag === "MOOD" && data.imgKey === "mochi")) {
        batch.delete(d.ref);
        ops++;
      }
    });

    if (ops > 0) {
      await batch.commit();
    }

    // 5. Reset legacy default template thought/bio on user's own profile if untouched
    const userRef = doc(db, "users", uid);
    const userSnap = await getDoc(userRef);
    if (userSnap.exists()) {
      const u = userSnap.data() as UserProfile;
      const patch: Record<string, unknown> = {};
      if (u.bio === "Pop Street 2026 · Toujours connecté.") patch.bio = "";
      if (u.thoughtText === "Prêt à capter le crew aujourd'hui") patch.thoughtText = "";
      if (u.thoughtMusicTitle === "Pop Street Bounce") {
        patch.thoughtMusicTitle = "";
        patch.thoughtMusicPreset = "none";
      }
      if (Object.keys(patch).length > 0) {
        patch.updatedAt = serverTimestamp();
        await updateDoc(userRef, patch);
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "purge_legacy_mock");
  }
}

export async function clearAllUserData(uid: string): Promise<void> {
  try {
    const [cSnap, sSnap, dSnap, stSnap, comSnap] = await Promise.all([
      getDocs(query(collection(db, "contacts"), where("ownerId", "==", uid), limit(50))),
      getDocs(query(collection(db, "salons"), where("memberIds", "array-contains", uid), limit(50))),
      getDocs(query(collection(db, "dumps"), where("ownerId", "==", uid), limit(50))),
      getDocs(query(collection(db, "stickers"), where("ownerId", "==", uid), limit(50))),
      getDocs(query(collection(db, "communities"), where("ownerId", "==", uid), limit(50)))
    ]);

    const batch = writeBatch(db);
    cSnap.forEach((d) => batch.delete(d.ref));
    sSnap.forEach((d) => {
      if ((d.data() as { ownerId?: string }).ownerId === uid) batch.delete(d.ref);
    });
    dSnap.forEach((d) => batch.delete(d.ref));
    stSnap.forEach((d) => batch.delete(d.ref));
    comSnap.forEach((d) => batch.delete(d.ref));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, "clear_all_user_data");
  }
}
