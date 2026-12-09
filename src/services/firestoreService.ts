import type { User } from "firebase/auth";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  increment,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import {
  FIELD_LIMITS,
  type BannerColor,
  type DumpKind,
  type StickerShape,
  type UserPrivateSettings,
  type UserProfile
} from "../types/models";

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
    const rawName = user.displayName || user.email?.split("@")[0] || "Kris Pop";
    const displayName = clampStr(rawName, FIELD_LIMITS.displayNameMax) || "Kris Pop";
    const handleBase = displayName.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 24) || "krispop";
    const payload = {
      uid,
      displayName,
      handle: `@${handleBase}`,
      bio: "Pop Street 2026 · Toujours connecté sur kris&her.",
      avatarKey: "kris-mascot",
      bannerColor: "bg-pop-pink" as BannerColor,
      moodTag: "Frais & dispo",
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
      phone: "+33 6 00 00 00 00",
      theme: "light" as const,
      sounds: true,
      dumpNotifs: true,
      readReceipts: true,
      showLoaderOnStart: true,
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
    bannerColor: BannerColor;
    moodTag: string;
    phone: string;
  }
): Promise<void> {
  const userRef = doc(db, "users", uid);
  const settingsRef = doc(db, "users", uid, "private", "settings");

  try {
    await updateDoc(userRef, {
      displayName: clampStr(updates.displayName, FIELD_LIMITS.displayNameMax) || "Kris",
      handle: clampStr(updates.handle, FIELD_LIMITS.handleMax) || "@kris",
      bio: clampStr(updates.bio, FIELD_LIMITS.bioMax),
      avatarKey: clampStr(updates.avatarKey, 64) || "kris-mascot",
      bannerColor: updates.bannerColor,
      moodTag: clampStr(updates.moodTag, FIELD_LIMITS.moodTagMax),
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

export async function updateUserSettings(
  uid: string,
  updates: Partial<Pick<UserPrivateSettings, "theme" | "sounds" | "dumpNotifs" | "readReceipts" | "showLoaderOnStart" | "phone">>
): Promise<void> {
  const settingsRef = doc(db, "users", uid, "private", "settings");
  const clean: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.theme !== undefined) clean.theme = updates.theme;
  if (updates.sounds !== undefined) clean.sounds = updates.sounds;
  if (updates.dumpNotifs !== undefined) clean.dumpNotifs = updates.dumpNotifs;
  if (updates.readReceipts !== undefined) clean.readReceipts = updates.readReceipts;
  if (updates.showLoaderOnStart !== undefined) clean.showLoaderOnStart = updates.showLoaderOnStart;
  if (updates.phone !== undefined) clean.phone = clampStr(updates.phone, FIELD_LIMITS.phoneMax);

  try {
    await updateDoc(settingsRef, clean);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}/private/settings`);
  }
}

export async function createContact(
  uid: string,
  input: { name: string; phone: string; avatarKey: string; online?: boolean; note?: string }
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, "contacts"), {
      ownerId: uid,
      name: clampStr(input.name, FIELD_LIMITS.contactNameMax) || "Ami Pop",
      phone: clampStr(input.phone, FIELD_LIMITS.phoneMax) || "+33 6 00 00 00 00",
      avatarKey: clampStr(input.avatarKey, 64) || "mochi",
      online: input.online ?? true,
      favorite: false,
      note: clampStr(input.note || "", FIELD_LIMITS.contactNoteMax),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
    return ref.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "contacts");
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
    memberNames: string[];
  }
): Promise<string> {
  try {
    const ref = await addDoc(collection(db, "salons"), {
      ownerId: uid,
      memberIds: [uid],
      name: clampStr(input.name, FIELD_LIMITS.salonNameMax) || "Nouveau Salon",
      statusText: clampStr(input.statusText, FIELD_LIMITS.salonStatusMax) || "En ligne · Pop Street",
      category: input.category,
      avatarKey: clampStr(input.avatarKey, 64) || "mochi",
      memberNames: input.memberNames.slice(0, 20),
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
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (updates.name !== undefined) payload.name = clampStr(updates.name, FIELD_LIMITS.salonNameMax) || "Salon";
  if (updates.statusText !== undefined) payload.statusText = clampStr(updates.statusText, FIELD_LIMITS.salonStatusMax);
  if (updates.pinned !== undefined) payload.pinned = updates.pinned;
  if (updates.unreadCount !== undefined) payload.unreadCount = Math.max(0, Math.min(999, Math.round(updates.unreadCount)));
  if (updates.avatarKey !== undefined) payload.avatarKey = clampStr(updates.avatarKey, 64);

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

export async function sendSalonMessage(
  uid: string,
  salonId: string,
  senderName: string,
  senderAvatarKey: string,
  input: {
    type: "text" | "sticker" | "audio";
    text: string;
    stickerTag?: string;
    stickerFrameClass?: string;
    stickerImgKey?: string;
    audioDurationSec?: number;
    readByOwner: boolean;
  }
): Promise<void> {
  const msgPath = `salons/${salonId}/messages`;
  const cleanSender = clampStr(senderName, FIELD_LIMITS.displayNameMax) || "Moi";
  const cleanText = clampStr(input.text, FIELD_LIMITS.messageTextMax);
  const summary =
    input.type === "sticker"
      ? `[Sticker] ${clampStr(input.stickerTag || "POP", 24)}`
      : input.type === "audio"
        ? `Note vocale (${input.audioDurationSec || 4}s)`
        : cleanText;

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
      audioDurationSec: Math.max(0, Math.min(300, Math.round(input.audioDurationSec || 0))),
      readByOwner: input.readByOwner,
      createdAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, msgPath);
  }

  try {
    await updateDoc(doc(db, "salons", salonId), {
      lastMessageText: clampStr(summary, 200),
      lastMessageSender: cleanSender,
      unreadCount: 0,
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `salons/${salonId}`);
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
    accentClass: string;
  }
): Promise<void> {
  try {
    await addDoc(collection(db, "dumps"), {
      ownerId: uid,
      authorName: clampStr(profile.displayName, FIELD_LIMITS.displayNameMax) || "Kris",
      authorAvatarKey: clampStr(profile.avatarKey, 64) || "kris-mascot",
      kind: input.kind,
      text: clampStr(input.text, FIELD_LIMITS.dumpTextMax),
      mediaKey: clampStr(input.mediaKey, 64),
      accentClass: clampStr(input.accentClass, 48) || "bg-pop-yellow",
      likesCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, "dumps");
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
    shape: StickerShape;
    rotation: number;
    isPublic: boolean;
  }
): Promise<void> {
  try {
    await addDoc(collection(db, "stickers"), {
      ownerId: uid,
      creatorName: clampStr(creatorName, FIELD_LIMITS.displayNameMax) || "Kris",
      tag: clampStr(input.tag.toUpperCase(), FIELD_LIMITS.stickerTagMax) || "POP",
      frameClass: clampStr(input.frameClass, 48) || "bg-pop-pink",
      imgKey: clampStr(input.imgKey, 64) || "victor",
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

export async function seedStarterPack(uid: string, profile: UserProfile): Promise<void> {
  const starterContacts = [
    { name: "Léo & Mochi", phone: "+33 6 11 22 33 44", avatarKey: "mochi", online: true, favorite: true, note: "Coloc & matcha" },
    { name: "Maya", phone: "+33 6 77 88 99 00", avatarKey: "maya", online: true, favorite: true, note: "DA & vinyles" },
    { name: "Sacha", phone: "+33 6 54 32 10 98", avatarKey: "sacha", online: false, favorite: false, note: "Skate & photo argentique" },
    { name: "Nino", phone: "+33 6 23 45 67 89", avatarKey: "nino", online: true, favorite: false, note: "Sound design" },
    { name: "Victor", phone: "+33 6 19 28 37 46", avatarKey: "victor", online: true, favorite: false, note: "Studio 2026" }
  ];

  const batch = writeBatch(db);

  for (const c of starterContacts) {
    const ref = doc(collection(db, "contacts"));
    batch.set(ref, {
      ownerId: uid,
      ...c,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });
  }

  const salon1Ref = doc(collection(db, "salons"));
  batch.set(salon1Ref, {
    ownerId: uid,
    memberIds: [uid],
    name: "Crew Atelier 2026",
    statusText: "3 membres actifs · Session Pop Street",
    category: "group",
    avatarKey: "street-crew",
    memberNames: ["Léo & Mochi", "Maya", "Sacha"],
    pinned: true,
    unreadCount: 0,
    lastMessageText: "On se capte au studio à 18h avec les nouveaux stickers ?",
    lastMessageSender: "Maya",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  const salon2Ref = doc(collection(db, "salons"));
  batch.set(salon2Ref, {
    ownerId: uid,
    memberIds: [uid],
    name: "Léo & Mochi",
    statusText: "En ligne · Paris XI",
    category: "direct",
    avatarKey: "mochi",
    memberNames: ["Léo & Mochi"],
    pinned: false,
    unreadCount: 0,
    lastMessageText: "Check le nouveau drop sur le mur Dump !",
    lastMessageSender: "Léo & Mochi",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  const dumpRef = doc(collection(db, "dumps"));
  batch.set(dumpRef, {
    ownerId: uid,
    authorName: clampStr(profile.displayName, FIELD_LIMITS.displayNameMax) || "Kris",
    authorAvatarKey: clampStr(profile.avatarKey, 64) || "kris-mascot",
    kind: "photo",
    text: "Lancement officiel du QG kris&her 2026 — balancez vos stickers et humeurs du jour !",
    mediaKey: "street-crew",
    accentClass: "bg-pop-yellow",
    likesCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  const sticker1Ref = doc(collection(db, "stickers"));
  batch.set(sticker1Ref, {
    ownerId: uid,
    creatorName: clampStr(profile.displayName, FIELD_LIMITS.displayNameMax) || "Kris",
    tag: "POP 2026",
    frameClass: "bg-pop-pink",
    imgKey: "victor",
    shape: "rounded",
    rotation: -2,
    isPublic: true,
    createdAt: serverTimestamp()
  });

  const sticker2Ref = doc(collection(db, "stickers"));
  batch.set(sticker2Ref, {
    ownerId: uid,
    creatorName: clampStr(profile.displayName, FIELD_LIMITS.displayNameMax) || "Kris",
    tag: "MOOD",
    frameClass: "bg-pop-yellow",
    imgKey: "mochi",
    shape: "badge",
    rotation: 3,
    isPublic: true,
    createdAt: serverTimestamp()
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, "starter_pack");
  }
}
