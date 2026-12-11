import { onAuthStateChanged, type User } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  where
} from "firebase/firestore";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { auth, db, handleFirestoreError, OperationType, signInWithGoogle, signOutUser } from "../firebase";
import {
  createSalon,
  ensureUserDocuments,
  purgeLegacyMockData,
  touchPresence,
  updateUserSettings
} from "../services/firestoreService";
import {
  PRESENCE_ONLINE_THRESHOLD_MS,
  type AppScreen,
  type Community,
  type Contact,
  type Dump,
  type FocusMode,
  type PersonBubbleProfile,
  type PresenceInfo,
  type Salon,
  type SalonMessage,
  type Sticker,
  type UserPresence,
  type UserPrivateSettings,
  type UserProfile
} from "../types/models";
import {
  dispatchWebNotification,
  getNotificationPermission,
  requestNotificationPermission,
  setScreenFocusWakeLock,
  type NotificationPermissionState
} from "../utils/device";
import {
  stopThoughtMusic,
  subscribeMusicPlayer,
  toggleThoughtMusic,
  type ThoughtMusicPreset
} from "../utils/musicPlayer";
import { formatPresenceLabel } from "../utils/presence";
import { playPopSound } from "../utils/sound";
import { extractYoutubeVideoId } from "../utils/youtube";

export interface ActiveYoutubeTrack {
  playKey: string;
  videoId: string;
  title: string;
  personName: string;
  paused: boolean;
}

interface AppContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  settings: UserPrivateSettings | null;
  theme: "light" | "dark";
  toggleTheme: () => Promise<void>;
  setThemeMode: (mode: "light" | "dark") => Promise<void>;
  focusMode: FocusMode;
  setFocusMode: (mode: FocusMode) => Promise<void>;
  wakeLockActive: boolean;
  notificationPerm: NotificationPermissionState;
  enableNotifications: () => Promise<NotificationPermissionState>;
  sendAppNotification: (title: string, body: string, isImportant?: boolean) => void;
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  activeSalonId: string | null;
  setActiveSalonId: (id: string | null) => void;
  pendingCall: { mode: "audio" | "video"; label?: string } | null;
  requestCall: (
    mode: "audio" | "video",
    opts?: { salonId?: string; contactName?: string; avatarKey?: string; subtitle?: string; userUid?: string }
  ) => Promise<void>;
  consumePendingCall: () => void;
  contacts: Contact[];
  presenceByUid: Record<string, PresenceInfo> | null;
  isUserOnline: (uid?: string) => boolean | undefined;
  salons: Salon[];
  messages: SalonMessage[];
  dumps: Dump[];
  communities: Community[];
  joinedCommunityIds: Set<string>;
  setJoinedCommunityIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  storyViewerTarget: { ownerId: string; startDumpId?: string } | null;
  openStoryViewer: (ownerId: string, startDumpId?: string) => void;
  closeStoryViewer: () => void;
  likedDumpIds: Set<string>;
  setLikedDumpIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  stickers: Sticker[];
  communityUsers: UserProfile[];
  peopleBubbles: PersonBubbleProfile[];
  selectedBubblePerson: PersonBubbleProfile | null;
  setSelectedBubblePerson: (person: PersonBubbleProfile | null) => void;
  playingMusicId: string | null;
  activeYoutubeTrack: ActiveYoutubeTrack | null;
  toggleYoutubePause: () => void;
  stopYoutubeTrack: () => void;
  togglePersonMusic: (
    playKey: string,
    preset: ThoughtMusicPreset,
    opts?: { url?: string; title?: string; personName?: string }
  ) => void;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  triggerPopSound: (variant?: "send" | "sticker" | "like" | "tap") => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  authError: string | null;
  isLoggingIn: boolean;
  replayLoader: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserPrivateSettings | null>(null);
  const [localTheme, setLocalTheme] = useState<"light" | "dark">(() => {
    if (typeof window !== "undefined" && window.localStorage.getItem("kris-her-theme") === "dark") {
      return "dark";
    }
    return "light";
  });

  const [notificationPerm, setNotificationPerm] = useState<NotificationPermissionState>(() =>
    getNotificationPermission()
  );

  const [screen, setScreen] = useState<AppScreen>("chargement");
  const [activeSalonId, setActiveSalonId] = useState<string | null>(null);
  const [pendingCall, setPendingCall] = useState<{ mode: "audio" | "video"; label?: string } | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [messages, setMessages] = useState<SalonMessage[]>([]);
  const [dumps, setDumps] = useState<Dump[]>([]);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [joinedCommunityIds, setJoinedCommunityIds] = useState<Set<string>>(new Set());
  const [storyViewerTarget, setStoryViewerTarget] = useState<{
    ownerId: string;
    startDumpId?: string;
  } | null>(null);
  const [likedDumpIds, setLikedDumpIds] = useState<Set<string>>(new Set());
  const [myStickers, setMyStickers] = useState<Sticker[]>([]);
  const [publicStickers, setPublicStickers] = useState<Sticker[]>([]);
  const [communityUsers, setCommunityUsers] = useState<UserProfile[]>([]);
  const [rawPresence, setRawPresence] = useState<Record<string, UserPresence> | null>(null);
  const [presenceNow, setPresenceNow] = useState<number>(() => Date.now());
  const [selectedBubblePerson, setSelectedBubblePerson] = useState<PersonBubbleProfile | null>(null);
  const [synthPlayingId, setSynthPlayingId] = useState<string | null>(null);
  const [activeYoutubeTrack, setActiveYoutubeTrack] = useState<ActiveYoutubeTrack | null>(null);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const initialRouteDoneRef = useRef(false);

  const theme = settings?.theme ?? localTheme;
  const focusMode: FocusMode = settings?.focusMode ?? "off";
  const playingMusicId =
    activeYoutubeTrack && !activeYoutubeTrack.paused ? activeYoutubeTrack.playKey : synthPlayingId;

  useEffect(() => {
    const unsub = subscribeMusicPlayer((id) => setSynthPlayingId(id));
    return unsub;
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    try {
      window.localStorage.setItem("kris-her-theme", theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    let active = true;
    void setScreenFocusWakeLock(Boolean(settings?.keepScreenAwake)).then((ok) => {
      if (active) setWakeLockActive(ok);
    });
    return () => {
      active = false;
    };
  }, [settings?.keepScreenAwake]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  }, []);

  const triggerPopSound = useCallback(
    (variant: "send" | "sticker" | "like" | "tap" = "tap") => {
      if (focusMode === "deep") return;
      const enabled = settings?.sounds ?? true;
      playPopSound(enabled, variant);
    },
    [settings?.sounds, focusMode]
  );

  const sendAppNotification = useCallback(
    (title: string, body: string, isImportant = false) => {
      if (focusMode === "deep") return;
      if (focusMode === "chill" && !isImportant) return;
      if (settings?.pushNotificationsEnabled === false) return;
      const sentOs = dispatchWebNotification(title, body, focusMode, isImportant);
      if (!sentOs) {
        showToast(`${title} : ${body}`);
      }
    },
    [settings?.pushNotificationsEnabled, focusMode, showToast]
  );

  const enableNotifications = useCallback(async () => {
    const res = await requestNotificationPermission();
    setNotificationPerm(res);
    if (user?.uid) {
      await updateUserSettings(user.uid, { pushNotificationsEnabled: true });
    }
    if (res === "granted") {
      dispatchWebNotification("kris&her", "Notifications activées sur cet appareil.", "off", true);
    }
    return res;
  }, [user?.uid]);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);

      if (!fbUser) {
        setProfile(null);
        setSettings(null);
        setContacts([]);
        setSalons([]);
        setMessages([]);
        setDumps([]);
        setCommunities([]);
        setJoinedCommunityIds(new Set());
        setStoryViewerTarget(null);
        setMyStickers([]);
        setPublicStickers([]);
        setCommunityUsers([]);
        setActiveSalonId(null);
        if (initialRouteDoneRef.current) {
          setScreen("connexion");
        }
        return;
      }

      try {
        const cleanKey = `kris-her-cleaned-v3-${fbUser.uid}`;
        if (!window.localStorage.getItem(cleanKey)) {
          await purgeLegacyMockData(fbUser.uid);
          window.localStorage.setItem(cleanKey, "1");
        }
      } catch {
        // ignore storage errors
      }

      const docs = await ensureUserDocuments(fbUser);
      setProfile(docs.profile);
      setSettings(docs.settings);
      setLocalTheme(docs.settings.theme);

      if (initialRouteDoneRef.current) {
        setScreen((prev) => (prev === "connexion" || prev === "chargement" ? "salon" : prev));
      }
    });

    return () => unsub();
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid) return;
    const unsubProfile = onSnapshot(
      doc(db, "users", uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)
    );

    const unsubSettings = onSnapshot(
      doc(db, "users", uid, "private", "settings"),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as UserPrivateSettings;
          setSettings(data);
          setLocalTheme(data.theme);
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${uid}/private/settings`)
    );

    return () => {
      unsubProfile();
      unsubSettings();
    };
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid) return;

    const contactsQuery = query(
      collection(db, "contacts"),
      where("ownerId", "==", uid),
      limit(50)
    );
    const unsubContacts = onSnapshot(
      contactsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Contact, "id">) }));
        list.sort((a, b) => Number(b.favorite) - Number(a.favorite) || a.name.localeCompare(b.name));
        setContacts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "contacts")
    );

    const salonsQuery = query(
      collection(db, "salons"),
      where("memberIds", "array-contains", uid),
      limit(50)
    );
    const unsubSalons = onSnapshot(
      salonsQuery,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Salon, "id">) }));
        list.sort((a, b) => {
          if (a.pinned !== b.pinned) return Number(b.pinned) - Number(a.pinned);
          const aTime = a.updatedAt?.toMillis?.() ?? 0;
          const bTime = b.updatedAt?.toMillis?.() ?? 0;
          return bTime - aTime;
        });
        setSalons(list);
        setActiveSalonId((current) => {
          if (current && list.some((s) => s.id === current)) return current;
          return list.length > 0 ? list[0].id : null;
        });
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "salons")
    );

    const dumpsQuery = query(
      collection(db, "dumps"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsubDumps = onSnapshot(
      dumpsQuery,
      (snap) => {
        setDumps(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Dump, "id">) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "dumps")
    );

    const communitiesQuery = query(
      collection(db, "communities"),
      orderBy("createdAt", "desc"),
      limit(50)
    );
    const unsubCommunities = onSnapshot(
      communitiesQuery,
      (snap) => {
        setCommunities(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Community, "id">) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "communities")
    );

    const myStickersQuery = query(
      collection(db, "stickers"),
      where("ownerId", "==", uid),
      limit(50)
    );
    const unsubMyStickers = onSnapshot(
      myStickersQuery,
      (snap) => {
        setMyStickers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sticker, "id">) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "stickers")
    );

    const publicStickersQuery = query(
      collection(db, "stickers"),
      where("isPublic", "==", true),
      limit(30)
    );
    const unsubPublicStickers = onSnapshot(
      publicStickersQuery,
      (snap) => {
        setPublicStickers(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Sticker, "id">) })));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "stickers")
    );

    const usersQuery = query(collection(db, "users"), limit(30));
    const unsubUsers = onSnapshot(
      usersQuery,
      (snap) => {
        setCommunityUsers(snap.docs.map((d) => d.data() as UserProfile));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "users")
    );

    return () => {
      unsubContacts();
      unsubSalons();
      unsubDumps();
      unsubCommunities();
      unsubMyStickers();
      unsubPublicStickers();
      unsubUsers();
    };
  }, [authReady, uid]);

  const communityIdsKey = useMemo(() => communities.map((c) => c.id).join(","), [communities]);
  useEffect(() => {
    if (!authReady || !uid || communities.length === 0) {
      setJoinedCommunityIds(new Set());
      return;
    }
    let cancelled = false;
    const checkMemberships = async () => {
      const next = new Set<string>();
      await Promise.all(
        communities.slice(0, 30).map(async (c) => {
          try {
            const snap = await getDoc(doc(db, "communities", c.id, "members", uid));
            if (snap.exists()) next.add(c.id);
          } catch (error) {
            handleFirestoreError(error, OperationType.GET, `communities/${c.id}/members/${uid}`);
          }
        })
      );
      if (!cancelled) {
        setJoinedCommunityIds(next);
      }
    };
    void checkMemberships();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, communityIdsKey]);

  const dumpIdsKey = useMemo(() => dumps.map((d) => d.id).join(","), [dumps]);
  useEffect(() => {
    if (!authReady || !uid || dumps.length === 0) {
      setLikedDumpIds(new Set());
      return;
    }
    let cancelled = false;
    const checkLikes = async () => {
      const next = new Set<string>();
      await Promise.all(
        dumps.slice(0, 30).map(async (d) => {
          try {
            const snap = await getDoc(doc(db, "dumps", d.id, "likes", uid));
            if (snap.exists()) next.add(d.id);
          } catch (error) {
            handleFirestoreError(error, OperationType.GET, `dumps/${d.id}/likes/${uid}`);
          }
        })
      );
      if (!cancelled) {
        setLikedDumpIds(next);
      }
    };
    void checkLikes();
    return () => {
      cancelled = true;
    };
  }, [authReady, uid, dumpIdsKey]);

  useEffect(() => {
    if (!authReady || !uid || !activeSalonId) {
      setMessages([]);
      return;
    }
    // Clear previous salon's messages so they never flash in the new conversation.
    setMessages([]);
    const msgPath = `salons/${activeSalonId}/messages`;
    // Load the most recent 100 messages (desc), then present them chronologically.
    const q = query(collection(db, msgPath), orderBy("createdAt", "desc"), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<SalonMessage, "id">) }))
            .reverse()
        );
      },
      (err) => {
        // Do not throw from a listener callback: just log so the subscription
        // error stays visible without crashing the realtime stream handling.
        console.error("Messages listener error:", err.message);
      }
    );
    return () => unsub();
  }, [authReady, uid, activeSalonId]);

  // --- Online presence: my heartbeat + everyone's presence docs ---
  useEffect(() => {
    if (!authReady || !uid) return;
    void touchPresence(uid, "online");
    const interval = window.setInterval(() => {
      if (!document.hidden) void touchPresence(uid, "online");
    }, 20_000);
    const onVisible = () => {
      if (!document.hidden) void touchPresence(uid, "online");
    };
    document.addEventListener("visibilitychange", onVisible);
    const onPageHide = () => {
      void touchPresence(uid, "offline");
    };
    window.addEventListener("pagehide", onPageHide);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("pagehide", onPageHide);
      void touchPresence(uid, "offline");
    };
  }, [authReady, uid]);

  useEffect(() => {
    if (!authReady || !uid) {
      setRawPresence(null);
      return;
    }
    const q = query(collection(db, "presence"), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const map: Record<string, UserPresence> = {};
        for (const d of snap.docs) {
          const data = d.data() as UserPresence;
          const presUid = data.uid || d.id;
          map[presUid] = { ...data, uid: presUid };
        }
        setRawPresence(map);
      },
      (err) => {
        console.warn("Presence listener unavailable:", err.message);
      }
    );
    return () => unsub();
  }, [authReady, uid]);

  useEffect(() => {
    if (!uid) return;
    const interval = window.setInterval(() => setPresenceNow(Date.now()), 15_000);
    return () => window.clearInterval(interval);
  }, [uid]);

  const presenceByUid = useMemo<Record<string, PresenceInfo> | null>(() => {
    if (!rawPresence) return null;
    const out: Record<string, PresenceInfo> = {};
    for (const [presUid, p] of Object.entries(rawPresence)) {
      const lastSeenAtMs = p.lastSeenAt?.toMillis?.() ?? 0;
      out[presUid] = {
        online: p.state === "online" && lastSeenAtMs > 0 && presenceNow - lastSeenAtMs < PRESENCE_ONLINE_THRESHOLD_MS,
        lastSeenAtMs
      };
    }
    return out;
  }, [rawPresence, presenceNow]);

  const isUserOnline = useCallback(
    (presUid?: string): boolean | undefined => {
      if (!presenceByUid || !presUid) return undefined;
      return presenceByUid[presUid]?.online;
    },
    [presenceByUid]
  );

  const stickers = useMemo(() => {
    const map = new Map<string, Sticker>();
    for (const s of myStickers) map.set(s.id, s);
    for (const s of publicStickers) {
      if (!map.has(s.id)) map.set(s.id, s);
    }
    return Array.from(map.values()).sort((a, b) => {
      const at = a.createdAt?.toMillis?.() ?? 0;
      const bt = b.createdAt?.toMillis?.() ?? 0;
      return bt - at;
    });
  }, [myStickers, publicStickers]);

  // Unified list of people bubbles (self + active chats + contacts not yet chatted with)
  const peopleBubbles = useMemo<PersonBubbleProfile[]>(() => {
    const list: PersonBubbleProfile[] = [];
    if (profile) {
      list.push({
        id: `self-${profile.uid}`,
        name: profile.displayName,
        subtitle: profile.moodTag || "Dispo",
        avatarKey: profile.avatarKey,
        photoDataUrl: profile.photoDataUrl,
        online: true,
        hasChat: true,
        thoughtText: profile.thoughtText || "",
        thoughtMusicTitle: profile.thoughtMusicTitle || "",
        thoughtMusicPreset: profile.thoughtMusicPreset || "none",
        thoughtMusicUrl: profile.thoughtMusicUrl || "",
        isSelf: true,
        userUid: profile.uid
      });
    }

    const findSalonByPerson = (name: string) =>
      salons.find(
        (s) =>
          s.name.toLowerCase() === name.toLowerCase() ||
          s.memberNames.some((m) => m.toLowerCase() === name.toLowerCase())
      );

    for (const c of contacts) {
      const matchedSalon = findSalonByPerson(c.name);
      const matchedUser =
        (c.userUid && communityUsers.find((u) => u.uid === c.userUid)) ||
        communityUsers.find(
          (u) =>
            u.displayName.toLowerCase() === c.name.toLowerCase() ||
            (!!c.phone &&
              (u.handle || "").replace(/^@/, "").toLowerCase() === c.phone.replace(/^@/, "").toLowerCase())
        );
      const resolvedPresenceUid = c.userUid || matchedUser?.uid;
      const contactOnline =
        presenceByUid && resolvedPresenceUid
          ? (presenceByUid[resolvedPresenceUid]?.online ?? false)
          : c.online;
      const contactPresenceLabel = resolvedPresenceUid
        ? formatPresenceLabel(presenceByUid?.[resolvedPresenceUid])
        : null;
      list.push({
        id: `contact-${c.id}`,
        name: c.name,
        subtitle: contactPresenceLabel || c.note || (contactOnline ? "En ligne" : "Hors ligne"),
        avatarKey: c.avatarKey,
        photoDataUrl: c.photoDataUrl,
        online: contactOnline,
        hasChat: Boolean(matchedSalon),
        thoughtText: c.thoughtText || "",
        thoughtMusicTitle: c.thoughtMusicTitle || "",
        thoughtMusicPreset: c.thoughtMusicPreset || "none",
        thoughtMusicUrl: c.thoughtMusicUrl || "",
        userUid: c.userUid || matchedUser?.uid,
        contactId: c.id,
        salonId: matchedSalon?.id
      });
    }

    for (const u of communityUsers) {
      if (u.uid === uid) continue;
      if (list.some((p) => p.name.toLowerCase() === u.displayName.toLowerCase())) continue;
      const matchedSalon = findSalonByPerson(u.displayName);
      list.push({
        id: `user-${u.uid}`,
        name: u.displayName,
        subtitle: formatPresenceLabel(presenceByUid?.[u.uid]) || u.moodTag || "Membre",
        avatarKey: u.avatarKey,
        photoDataUrl: u.photoDataUrl,
        online: presenceByUid ? (presenceByUid[u.uid]?.online ?? false) : true,
        hasChat: Boolean(matchedSalon),
        thoughtText: u.thoughtText || "",
        thoughtMusicTitle: u.thoughtMusicTitle || "",
        thoughtMusicPreset: u.thoughtMusicPreset || "none",
        thoughtMusicUrl: u.thoughtMusicUrl || "",
        userUid: u.uid,
        salonId: matchedSalon?.id
      });
    }

    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile, contacts, communityUsers, salons, uid, presenceByUid]);

  const setThemeMode = useCallback(
    async (mode: "light" | "dark") => {
      setLocalTheme(mode);
      triggerPopSound("tap");
      if (uid) {
        await updateUserSettings(uid, { theme: mode });
      }
    },
    [uid, triggerPopSound]
  );

  const toggleTheme = useCallback(async () => {
    const next = theme === "dark" ? "light" : "dark";
    await setThemeMode(next);
  }, [theme, setThemeMode]);

  const setFocusMode = useCallback(
    async (mode: FocusMode) => {
      if (!uid) return;
      await updateUserSettings(uid, {
        focusMode: mode,
        keepScreenAwake: mode === "deep"
      });
      if (mode === "deep") {
        showToast("Focus total activé — alertes coupées.");
      } else if (mode === "chill") {
        showToast("Focus léger — mentions prioritaires uniquement.");
      } else {
        showToast("Mode Focus désactivé.");
      }
    },
    [uid, showToast]
  );

  const toggleYoutubePause = useCallback(() => {
    setActiveYoutubeTrack((prev) => (prev ? { ...prev, paused: !prev.paused } : null));
  }, []);

  const stopYoutubeTrack = useCallback(() => {
    setActiveYoutubeTrack(null);
  }, []);

  const togglePersonMusic = useCallback(
    (
      playKey: string,
      preset: ThoughtMusicPreset,
      opts?: { url?: string; title?: string; personName?: string }
    ) => {
      if (preset === "youtube" || opts?.url) {
        stopThoughtMusic();
        const videoId = extractYoutubeVideoId(opts?.url || "");
        if (!videoId) {
          showToast("Aucun lien YouTube valide dans cette bulle.");
          return;
        }
        setActiveYoutubeTrack((prev) => {
          if (prev && prev.playKey === playKey) {
            return { ...prev, paused: !prev.paused };
          }
          return {
            playKey,
            videoId,
            title: opts?.title?.trim() || "Son YouTube",
            personName: opts?.personName || "",
            paused: false
          };
        });
        return;
      }

      setActiveYoutubeTrack(null);
      toggleThoughtMusic(playKey, preset);
    },
    [showToast]
  );

  const loginWithGoogle = useCallback(async () => {
    setAuthError(null);
    setIsLoggingIn(true);
    try {
      await signInWithGoogle();
      triggerPopSound("sticker");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Connexion Google annulée ou bloquée.";
      setAuthError(msg);
    } finally {
      setIsLoggingIn(false);
    }
  }, [triggerPopSound]);

  const logout = useCallback(async () => {
    await signOutUser();
    setScreen("connexion");
    showToast("Session fermée.");
  }, [showToast]);

  const replayLoader = useCallback(() => {
    initialRouteDoneRef.current = false;
    setScreen("chargement");
  }, []);

  const handleSetScreen = useCallback((next: AppScreen) => {
    initialRouteDoneRef.current = true;
    setScreen(next);
  }, []);

  const requestCall = useCallback(
    async (
      mode: "audio" | "video",
      opts?: { salonId?: string; contactName?: string; avatarKey?: string; subtitle?: string; userUid?: string }
    ) => {
      if (opts?.salonId) {
        setActiveSalonId(opts.salonId);
      } else if (opts?.contactName && uid) {
        const contactName = opts.contactName;
        const resolvedUid =
          opts.userUid || communityUsers.find((u) => u.displayName.toLowerCase() === contactName.toLowerCase())?.uid;
        const sharedExisting =
          resolvedUid &&
          salons
            .filter(
              (s) =>
                s.category === "direct" &&
                s.memberIds.includes(uid) &&
                s.memberIds.includes(resolvedUid)
            )
            .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0))[0];
        const existing =
          sharedExisting ||
          salons.find((s) => s.category === "direct" && s.name.toLowerCase() === contactName.toLowerCase());
        if (existing) {
          setActiveSalonId(existing.id);
        } else {
          const newId = await createSalon(uid, {
            name: contactName,
            statusText: opts.subtitle || "En ligne",
            category: "direct",
            avatarKey: opts.avatarKey || "kris-mascot",
            memberNames: [contactName],
            memberIds: resolvedUid ? [resolvedUid] : undefined
          });
          setActiveSalonId(newId);
        }
      }
      setPendingCall({ mode, label: opts?.contactName });
      initialRouteDoneRef.current = true;
      setScreen("salon");
    },
    [uid, salons, communityUsers]
  );

  const openStoryViewer = useCallback((ownerId: string, startDumpId?: string) => {
    setStoryViewerTarget({ ownerId, startDumpId });
  }, []);

  const closeStoryViewer = useCallback(() => {
    setStoryViewerTarget(null);
  }, []);

  const consumePendingCall = useCallback(() => {
    setPendingCall(null);
  }, []);

  const value: AppContextValue = {
    authReady,
    user,
    profile,
    settings,
    theme,
    toggleTheme,
    setThemeMode,
    focusMode,
    setFocusMode,
    wakeLockActive,
    notificationPerm,
    enableNotifications,
    sendAppNotification,
    screen,
    setScreen: handleSetScreen,
    activeSalonId,
    setActiveSalonId,
    pendingCall,
    requestCall,
    consumePendingCall,
    contacts,
    presenceByUid,
    isUserOnline,
    salons,
    messages,
    dumps,
    communities,
    joinedCommunityIds,
    setJoinedCommunityIds,
    storyViewerTarget,
    openStoryViewer,
    closeStoryViewer,
    likedDumpIds,
    setLikedDumpIds,
    stickers,
    communityUsers,
    peopleBubbles,
    selectedBubblePerson,
    setSelectedBubblePerson,
    playingMusicId,
    activeYoutubeTrack,
    toggleYoutubePause,
    stopYoutubeTrack,
    togglePersonMusic,
    toastMessage,
    showToast,
    triggerPopSound,
    loginWithGoogle,
    logout,
    authError,
    isLoggingIn,
    replayLoader
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
