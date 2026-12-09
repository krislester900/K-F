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
  ensureUserDocuments,
  updateUserSettings
} from "../services/firestoreService";
import type {
  AppScreen,
  Contact,
  Dump,
  Salon,
  SalonMessage,
  Sticker,
  UserPrivateSettings,
  UserProfile
} from "../types/models";
import { playPopSound } from "../utils/sound";

interface AppContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  settings: UserPrivateSettings | null;
  theme: "light" | "dark";
  toggleTheme: () => Promise<void>;
  setThemeMode: (mode: "light" | "dark") => Promise<void>;
  screen: AppScreen;
  setScreen: (screen: AppScreen) => void;
  activeSalonId: string | null;
  setActiveSalonId: (id: string | null) => void;
  contacts: Contact[];
  salons: Salon[];
  messages: SalonMessage[];
  dumps: Dump[];
  likedDumpIds: Set<string>;
  setLikedDumpIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  stickers: Sticker[];
  communityUsers: UserProfile[];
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

  const [screen, setScreen] = useState<AppScreen>("chargement");
  const [activeSalonId, setActiveSalonId] = useState<string | null>(null);

  const [contacts, setContacts] = useState<Contact[]>([]);
  const [salons, setSalons] = useState<Salon[]>([]);
  const [messages, setMessages] = useState<SalonMessage[]>([]);
  const [dumps, setDumps] = useState<Dump[]>([]);
  const [likedDumpIds, setLikedDumpIds] = useState<Set<string>>(new Set());
  const [myStickers, setMyStickers] = useState<Sticker[]>([]);
  const [publicStickers, setPublicStickers] = useState<Sticker[]>([]);
  const [communityUsers, setCommunityUsers] = useState<UserProfile[]>([]);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const initialRouteDoneRef = useRef(false);

  const theme = settings?.theme ?? localTheme;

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
      const enabled = settings?.sounds ?? true;
      playPopSound(enabled, variant);
    },
    [settings?.sounds]
  );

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
        setMyStickers([]);
        setPublicStickers([]);
        setCommunityUsers([]);
        setActiveSalonId(null);
        if (initialRouteDoneRef.current) {
          setScreen("connexion");
        }
        return;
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

  // Live profile & private settings listeners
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

  // Contacts, Salons, Dumps, Stickers, Community Users listeners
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
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Dump, "id">) }));
        setDumps(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, "dumps")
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
      unsubMyStickers();
      unsubPublicStickers();
      unsubUsers();
    };
  }, [authReady, uid]);

  // Check liked status once for loaded dumps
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

  // Active salon messages listener
  useEffect(() => {
    if (!authReady || !uid || !activeSalonId) {
      setMessages([]);
      return;
    }
    const msgPath = `salons/${activeSalonId}/messages`;
    const q = query(collection(db, msgPath), orderBy("createdAt", "asc"), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<SalonMessage, "id">) }));
        setMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, msgPath)
    );
    return () => unsub();
  }, [authReady, uid, activeSalonId]);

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
    showToast("Session fermée proprement.");
  }, [showToast]);

  const replayLoader = useCallback(() => {
    initialRouteDoneRef.current = false;
    setScreen("chargement");
  }, []);

  const handleSetScreen = useCallback((next: AppScreen) => {
    initialRouteDoneRef.current = true;
    setScreen(next);
  }, []);

  const value: AppContextValue = {
    authReady,
    user,
    profile,
    settings,
    theme,
    toggleTheme,
    setThemeMode,
    screen,
    setScreen: handleSetScreen,
    activeSalonId,
    setActiveSalonId,
    contacts,
    salons,
    messages,
    dumps,
    likedDumpIds,
    setLikedDumpIds,
    stickers,
    communityUsers,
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
