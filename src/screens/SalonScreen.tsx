import {
  ArrowLeft,
  CheckCheck,
  Mic,
  MicOff,
  Paperclip,
  Phone,
  PhoneOff,
  Search,
  Send,
  Smile,
  Sparkles,
  SquarePen,
  Star,
  Trash2,
  Video,
  VideoOff,
  Volume2,
  X
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getArtworkSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import {
  deleteSalon,
  deleteSalonMessage,
  seedStarterPack,
  sendSalonMessage,
  updateSalonMeta
} from "../services/firestoreService";
import { FIELD_LIMITS, type SalonMessage, type Sticker } from "../types/models";

export function SalonScreen() {
  const {
    user,
    profile,
    settings,
    salons,
    activeSalonId,
    setActiveSalonId,
    messages,
    stickers,
    setScreen,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [threadSearch, setThreadSearch] = useState("");
  const [threadFilter, setThreadFilter] = useState<"all" | "unread" | "pinned" | "group">("all");
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const [draft, setDraft] = useState("");
  const [showStickerDrawer, setShowStickerDrawer] = useState(false);
  const [showInChatSearch, setShowInChatSearch] = useState(false);
  const [inChatQuery, setInChatQuery] = useState("");
  const [confirmDeleteSalon, setConfirmDeleteSalon] = useState(false);

  // Voice Note Recorder State
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);

  // Interactive Call HUD State
  const [activeCall, setActiveCall] = useState<{ mode: "audio" | "video"; muted: boolean; camOff: boolean; seconds: number } | null>(null);

  const [seeding, setSeeding] = useState(false);
  const streamEndRef = useRef<HTMLDivElement | null>(null);

  const activeSalon = salons.find((s) => s.id === activeSalonId) || salons[0] || null;

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeSalon?.id]);

  useEffect(() => {
    if (!isRecordingVoice) {
      setVoiceSeconds(0);
      return;
    }
    const timer = window.setInterval(() => {
      setVoiceSeconds((s) => Math.min(300, s + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecordingVoice]);

  useEffect(() => {
    if (!activeCall) return;
    const timer = window.setInterval(() => {
      setActiveCall((prev) => (prev ? { ...prev, seconds: prev.seconds + 1 } : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [Boolean(activeCall)]);

  const filteredSalons = salons.filter((s) => {
    const q = threadSearch.trim().toLowerCase();
    const matchesSearch =
      !q ||
      s.name.toLowerCase().includes(q) ||
      s.lastMessageText.toLowerCase().includes(q);
    if (!matchesSearch) return false;
    if (threadFilter === "unread") return s.unreadCount > 0;
    if (threadFilter === "pinned") return s.pinned;
    if (threadFilter === "group") return s.category === "group";
    return true;
  });

  const visibleMessages = inChatQuery.trim()
    ? messages.filter((m) => m.text.toLowerCase().includes(inChatQuery.trim().toLowerCase()))
    : messages;

  const handleSelectSalon = (id: string) => {
    setActiveSalonId(id);
    setMobileShowChat(true);
    setConfirmDeleteSalon(false);
    triggerPopSound("tap");
  };

  const handleSendText = async () => {
    if (!user || !profile || !activeSalon || !draft.trim()) return;
    const text = draft.trim();
    setDraft("");
    await sendSalonMessage(user.uid, activeSalon.id, profile.displayName, profile.avatarKey, {
      type: "text",
      text,
      readByOwner: settings?.readReceipts ?? true
    });
    triggerPopSound("send");
  };

  const handleSendSticker = async (st: Sticker) => {
    if (!user || !profile || !activeSalon) return;
    setShowStickerDrawer(false);
    await sendSalonMessage(user.uid, activeSalon.id, profile.displayName, profile.avatarKey, {
      type: "sticker",
      text: st.tag,
      stickerTag: st.tag,
      stickerFrameClass: st.frameClass,
      stickerImgKey: st.imgKey,
      readByOwner: settings?.readReceipts ?? true
    });
    triggerPopSound("sticker");
  };

  const handleSendVoiceNote = async () => {
    if (!user || !profile || !activeSalon) return;
    const duration = Math.max(1, voiceSeconds);
    setIsRecordingVoice(false);
    await sendSalonMessage(user.uid, activeSalon.id, profile.displayName, profile.avatarKey, {
      type: "audio",
      text: `Note vocale · ${duration}s`,
      audioDurationSec: duration,
      readByOwner: settings?.readReceipts ?? true
    });
    triggerPopSound("send");
  };

  const handleTogglePin = async () => {
    if (!activeSalon) return;
    await updateSalonMeta(activeSalon.id, { pinned: !activeSalon.pinned });
    triggerPopSound("tap");
    showToast(activeSalon.pinned ? "Salon retiré des favoris." : "Salon épinglé en favori !");
  };

  const handleDeleteCurrentSalon = async () => {
    if (!activeSalon) return;
    await deleteSalon(activeSalon.id);
    setConfirmDeleteSalon(false);
    setMobileShowChat(false);
    triggerPopSound("tap");
    showToast("Salon supprimé.");
  };

  const handleSeedPack = async () => {
    if (!user || !profile || seeding) return;
    setSeeding(true);
    try {
      await seedStarterPack(user.uid, profile);
      triggerPopSound("sticker");
      showToast("Salons & équipe Pop Street chargés !");
    } finally {
      setSeeding(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  return (
    <div className="flex-1 flex min-h-[calc(100vh-4rem)] lg:h-screen overflow-hidden">
      {/* Middle Column: Salon Directory */}
      <section
        aria-label="Liste des salons"
        className={`${
          mobileShowChat ? "hidden lg:flex" : "flex"
        } w-full lg:w-80 xl:w-96 shrink-0 flex-col border-r-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low`}
      >
        {/* Directory Header */}
        <div className="p-4 border-b-2 border-light-on-background dark:border-dark-outline-variant flex items-center justify-between">
          <div>
            <h1 className="font-headline text-xl font-extrabold">kris&amp;her</h1>
            <span className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pop Street · {theme === "dark" ? "Nocturne" : "Diurne"}
            </span>
          </div>
          <button
            type="button"
            aria-label="Nouvelle discussion"
            title="Nouveau salon ou contact"
            onClick={() => setScreen("contacts")}
            className="w-10 h-10 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm flex items-center justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            <SquarePen className="w-4 h-4" />
          </button>
        </div>

        {/* Search & Filters */}
        <div className="p-3.5 border-b-2 border-light-outline-variant/60 dark:border-dark-outline-variant flex flex-col gap-3">
          <label className="flex items-center gap-2 px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline">
            <Search className="w-4 h-4 text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0" />
            <input
              type="search"
              value={threadSearch}
              onChange={(e) => setThreadSearch(e.target.value)}
              placeholder="Chercher un pote ou un salon..."
              className="w-full bg-transparent outline-none text-sm"
            />
          </label>

          <nav aria-label="Filtres de salons" className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: "all", label: "Tous" },
                { id: "unread", label: "Non lues" },
                { id: "pinned", label: "Favoris" },
                { id: "group", label: "Groupes" }
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setThreadFilter(f.id)}
                className={`py-1.5 px-1 rounded-sm border font-label text-[11px] uppercase truncate cursor-pointer ${
                  threadFilter === f.id
                    ? "bg-pop-pink text-light-on-background border-light-on-background font-bold"
                    : "bg-light-surface-container-lowest dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant"
                }`}
              >
                {f.label}
              </button>
            ))}
          </nav>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto p-2.5 flex flex-col gap-2">
          {salons.length === 0 ? (
            <div className="p-6 text-center flex flex-col items-center gap-3 my-auto">
              <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Aucune discussion pour le moment.
              </p>
              <button
                type="button"
                onClick={() => setScreen("contacts")}
                className="w-full py-2.5 px-3 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
              >
                Créer un salon
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedPack()}
                className="w-full py-2.5 px-3 rounded-md bg-light-secondary-container text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{seeding ? "Chargement..." : "Charger équipe Pop Street"}</span>
              </button>
            </div>
          ) : filteredSalons.length === 0 ? (
            <div className="p-6 text-center font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Aucun salon dans ce filtre.
            </div>
          ) : (
            filteredSalons.map((s) => {
              const selected = activeSalon?.id === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectSalon(s.id)}
                  className={`w-full p-3 rounded-md border-2 text-left flex items-center gap-3 transition-all cursor-pointer ${
                    selected
                      ? "bg-pop-yellow text-light-on-background border-light-on-background pop-shadow-sm"
                      : "bg-light-surface-container-lowest dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
                  }`}
                >
                  <img
                    src={getArtworkSrc(s.avatarKey)}
                    alt={s.name}
                    className="w-11 h-11 rounded-md object-cover border-2 border-light-on-background shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-title font-bold text-sm truncate">{s.name}</span>
                      {s.pinned && <Star className="w-3.5 h-3.5 shrink-0" fill="currentColor" />}
                    </div>
                    <p
                      className={`font-body text-xs truncate ${
                        selected
                          ? "text-light-on-background/80"
                          : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                      }`}
                    >
                      {s.lastMessageText || s.statusText || "Salon prêt"}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Main Stage: Active Conversation Canvas */}
      <main
        className={`${
          mobileShowChat ? "flex" : "hidden lg:flex"
        } flex-1 min-w-0 flex-col bg-light-background dark:bg-dark-background`}
      >
        {!activeSalon ? (
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-4">
            <div className="w-20 h-20 rounded-lg bg-pop-pink border-2 border-light-on-background pop-shadow overflow-hidden">
              <img src="/artwork/kris-mascot.jpg" alt="kris&her" className="w-full h-full object-cover" />
            </div>
            <h2 className="font-headline text-2xl font-bold">Sélectionne ou crée un salon</h2>
            <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant max-w-md">
              Invite tes amis, lance un salon de groupe ou teste l&apos;équipe Pop Street pour envoyer messages, notes vocales et stickers.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setScreen("contacts")}
                className="px-5 py-2.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold cursor-pointer"
              >
                Nouveau salon
              </button>
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedPack()}
                className="px-5 py-2.5 rounded-md bg-light-secondary-container text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
              >
                {seeding ? "Chargement..." : "Charger équipe Pop Street"}
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Stage Header */}
            <header className="px-4 py-3 border-b-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileShowChat(false)}
                  aria-label="Retour aux salons"
                  className="lg:hidden p-2 rounded-md border-2 border-light-on-background cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <img
                  src={getArtworkSrc(activeSalon.avatarKey)}
                  alt={activeSalon.name}
                  className="w-10 h-10 rounded-md object-cover border-2 border-light-on-background shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="font-headline text-base md:text-lg font-bold truncate">
                    {activeSalon.name}
                  </h2>
                  <p className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                    {activeSalon.category === "group" && activeSalon.memberNames.length > 0
                      ? `${activeSalon.memberNames.join(", ")}`
                      : activeSalon.statusText || "Salon Pop Street"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  aria-label="Rechercher dans le salon"
                  onClick={() => setShowInChatSearch((v) => !v)}
                  className={`w-10 h-10 rounded-md border-2 flex items-center justify-center cursor-pointer ${
                    showInChatSearch
                      ? "bg-pop-yellow text-light-on-background border-light-on-background"
                      : "border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
                  }`}
                >
                  <Search className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Épingler le salon"
                  onClick={() => void handleTogglePin()}
                  className={`w-10 h-10 rounded-md border-2 flex items-center justify-center cursor-pointer ${
                    activeSalon.pinned
                      ? "bg-pop-yellow text-light-on-background border-light-on-background"
                      : "border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
                  }`}
                >
                  <Star className="w-4 h-4" fill={activeSalon.pinned ? "currentColor" : "none"} />
                </button>
                <button
                  type="button"
                  aria-label="Appel vocal"
                  onClick={() => {
                    triggerPopSound("tap");
                    setActiveCall({ mode: "audio", muted: false, camOff: true, seconds: 0 });
                  }}
                  className="w-10 h-10 rounded-md border-2 border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background flex items-center justify-center cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Appel vidéo"
                  onClick={() => {
                    triggerPopSound("tap");
                    setActiveCall({ mode: "video", muted: false, camOff: false, seconds: 0 });
                  }}
                  className="w-10 h-10 rounded-md border-2 border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background flex items-center justify-center cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  aria-label="Supprimer le salon"
                  onClick={() => setConfirmDeleteSalon((v) => !v)}
                  className="w-10 h-10 rounded-md border-2 border-light-outline-variant dark:border-dark-outline-variant hover:border-light-error text-light-error flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </header>

            {/* In-chat Search Bar */}
            {showInChatSearch && (
              <div className="px-4 py-2 bg-light-surface-container-low dark:bg-dark-surface-container border-b-2 border-light-outline-variant flex items-center gap-2">
                <Search className="w-4 h-4 shrink-0" />
                <input
                  type="search"
                  value={inChatQuery}
                  onChange={(e) => setInChatQuery(e.target.value)}
                  placeholder="Rechercher un mot dans cette discussion..."
                  className="flex-1 bg-transparent outline-none text-sm"
                />
                {inChatQuery && (
                  <button type="button" onClick={() => setInChatQuery("")} className="text-xs font-label uppercase cursor-pointer">
                    Effacer
                  </button>
                )}
              </div>
            )}

            {/* Inline Delete Confirmation */}
            {confirmDeleteSalon && (
              <div className="px-4 py-2.5 bg-light-error-container text-light-on-error-container border-b-2 border-light-error flex flex-wrap items-center justify-between gap-2">
                <span className="font-body text-xs font-semibold">
                  Supprimer définitivement le salon &laquo; {activeSalon.name} &raquo; ?
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteSalon(false)}
                    className="px-3 py-1 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-xs uppercase cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteCurrentSalon()}
                    className="px-3 py-1 rounded-sm bg-light-error text-light-on-error border border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                  >
                    Confirmer
                  </button>
                </div>
              </div>
            )}

            {/* Active Call Banner HUD */}
            {activeCall && (
              <div className="px-4 py-3 bg-pop-pink text-light-on-background border-b-2 border-light-on-background flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <img
                    src={getArtworkSrc(activeSalon.avatarKey)}
                    alt={activeSalon.name}
                    className="w-9 h-9 rounded-md object-cover border-2 border-light-on-background"
                  />
                  <div>
                    <div className="font-title font-bold text-sm">
                      {activeCall.mode === "video" ? "Appel vidéo" : "Appel vocal"} · {activeSalon.name}
                    </div>
                    <div className="font-label text-xs tabular-nums">
                      En cours · {formatTimer(activeCall.seconds)}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveCall((prev) => (prev ? { ...prev, muted: !prev.muted } : null))}
                    className={`p-2 rounded-md border-2 border-light-on-background cursor-pointer ${
                      activeCall.muted ? "bg-pop-yellow" : "bg-light-surface-container-lowest"
                    }`}
                    aria-label={activeCall.muted ? "Réactiver micro" : "Couper micro"}
                  >
                    {activeCall.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                  </button>
                  {activeCall.mode === "video" && (
                    <button
                      type="button"
                      onClick={() => setActiveCall((prev) => (prev ? { ...prev, camOff: !prev.camOff } : null))}
                      className={`p-2 rounded-md border-2 border-light-on-background cursor-pointer ${
                        activeCall.camOff ? "bg-pop-yellow" : "bg-light-surface-container-lowest"
                      }`}
                      aria-label={activeCall.camOff ? "Activer caméra" : "Couper caméra"}
                    >
                      {activeCall.camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveCall(null)}
                    className="px-3 py-2 rounded-md bg-light-error text-light-on-error border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>Raccrocher</span>
                  </button>
                </div>
              </div>
            )}

            {/* Messages Canvas */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col gap-3">
              {visibleMessages.length === 0 ? (
                <div className="my-auto text-center flex flex-col items-center gap-2 py-10">
                  <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {inChatQuery
                      ? "Aucun message ne correspond à cette recherche."
                      : "Aucun message pour le moment. Envoie le premier message, une note vocale ou un sticker !"}
                  </p>
                </div>
              ) : (
                visibleMessages.map((msg: SalonMessage) => {
                  const isMine = msg.ownerId === user?.uid;
                  const timeStr = msg.createdAt?.toDate
                    ? msg.createdAt.toDate().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
                    : "À l'instant";

                  return (
                    <div
                      key={msg.id}
                      className={`flex items-end gap-2 group ${isMine ? "justify-end" : "justify-start"}`}
                    >
                      {!isMine && (
                        <img
                          src={getArtworkSrc(msg.senderAvatarKey)}
                          alt={msg.senderName}
                          className="w-8 h-8 rounded-md object-cover border border-light-on-background shrink-0"
                        />
                      )}

                      <div className={`max-w-[78%] sm:max-w-md flex flex-col ${isMine ? "items-end" : "items-start"} gap-1`}>
                        {msg.type === "sticker" ? (
                          <div
                            className={`p-3 rounded-lg ${msg.stickerFrameClass || "bg-pop-pink"} border-2 border-light-on-background pop-shadow-sm flex flex-col items-center gap-1.5`}
                          >
                            <img
                              src={getArtworkSrc(msg.stickerImgKey)}
                              alt={msg.stickerTag}
                              className="w-32 h-32 rounded-md object-cover border-2 border-light-on-background bg-light-surface-container-lowest"
                            />
                            <span className="px-2.5 py-0.5 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-xs uppercase font-bold">
                              {msg.stickerTag || "POP"}
                            </span>
                          </div>
                        ) : msg.type === "audio" ? (
                          <div
                            className={`px-4 py-3 rounded-lg border-2 border-light-on-background pop-shadow-sm flex items-center gap-3 ${
                              isMine
                                ? "bg-pop-yellow text-light-on-background"
                                : "bg-light-surface-container-lowest dark:bg-dark-surface-container"
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => triggerPopSound("send")}
                              aria-label="Écouter la note vocale"
                              className="w-8 h-8 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background flex items-center justify-center cursor-pointer"
                            >
                              <Volume2 className="w-4 h-4" />
                            </button>
                            <div className="flex items-center gap-1">
                              {[10, 18, 12, 22, 16, 20, 11, 15].map((h, i) => (
                                <span
                                  key={i}
                                  className="w-1 bg-light-on-background rounded-xs"
                                  style={{ height: `${h}px` }}
                                />
                              ))}
                            </div>
                            <span className="font-label text-xs font-semibold tabular-nums">
                              {formatTimer(msg.audioDurationSec || 4)}
                            </span>
                          </div>
                        ) : (
                          <div
                            className={`px-4 py-2.5 rounded-lg border-2 border-light-on-background pop-shadow-sm font-body text-sm break-words ${
                              isMine
                                ? "bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
                                : "bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface"
                            }`}
                          >
                            {msg.text}
                          </div>
                        )}

                        <div className="flex items-center gap-1.5 px-1">
                          <span className="font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {timeStr}
                          </span>
                          {isMine && (settings?.readReceipts ?? true) && msg.readByOwner && (
                            <CheckCheck className="w-3.5 h-3.5 text-light-tertiary dark:text-dark-tertiary" />
                          )}
                          {isMine && (
                            <button
                              type="button"
                              aria-label="Supprimer le message"
                              onClick={() => void deleteSalonMessage(activeSalon.id, msg.id)}
                              className="opacity-0 group-hover:opacity-100 focus:opacity-100 text-light-error transition-opacity cursor-pointer"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={streamEndRef} />
            </div>

            {/* Sticker Quick Picker Drawer */}
            {showStickerDrawer && (
              <div className="px-4 py-3 border-t-2 border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-label text-xs uppercase font-semibold">
                    Stickers prêts à envoyer ({stickers.length})
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setScreen("stickers")}
                      className="font-label text-xs uppercase text-light-primary dark:text-dark-primary underline cursor-pointer"
                    >
                      Ouvrir le studio
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowStickerDrawer(false)}
                      aria-label="Fermer les stickers"
                      className="p-1 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {stickers.length === 0 ? (
                  <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant py-2">
                    Aucun sticker dans le pack. Crée le tien dans le Studio de Stickers !
                  </p>
                ) : (
                  <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                    {stickers.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => void handleSendSticker(st)}
                        className={`shrink-0 w-24 p-2 rounded-md ${st.frameClass} border-2 border-light-on-background flex flex-col items-center gap-1 hover:-translate-y-0.5 transition-transform cursor-pointer`}
                      >
                        <img
                          src={getArtworkSrc(st.imgKey)}
                          alt={st.tag}
                          className="w-full h-16 object-cover rounded-sm border border-light-on-background bg-light-surface-container-lowest"
                        />
                        <span className="font-label text-[10px] uppercase font-bold text-light-on-background truncate max-w-full">
                          {st.tag}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Docked Composer */}
            <footer className="p-3 md:p-4 border-t-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
              {isRecordingVoice ? (
                <div className="flex items-center justify-between gap-3 px-4 py-2 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background">
                  <div className="flex items-center gap-2">
                    <Mic className="w-4 h-4" />
                    <span className="font-label text-xs uppercase font-bold tabular-nums">
                      Enregistrement vocal · {formatTimer(voiceSeconds)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsRecordingVoice(false)}
                      className="px-3 py-1.5 rounded-sm bg-light-surface-container-lowest border border-light-on-background font-label text-xs uppercase cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleSendVoiceNote()}
                      className="px-3.5 py-1.5 rounded-sm bg-pop-yellow border border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                    >
                      Envoyer vocal
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Joindre un sticker"
                    onClick={() => setShowStickerDrawer((v) => !v)}
                    className={`w-11 h-11 rounded-md border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                      showStickerDrawer
                        ? "bg-pop-yellow text-light-on-background border-light-on-background"
                        : "border-light-on-background dark:border-dark-outline hover:bg-light-surface-container"
                    }`}
                  >
                    <Paperclip className="w-4 h-4" />
                  </button>

                  <div className="flex-1 flex items-center gap-2 px-3.5 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline">
                    <input
                      type="text"
                      maxLength={FIELD_LIMITS.messageTextMax}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") void handleSendText();
                      }}
                      placeholder="Balance ton message..."
                      className="flex-1 bg-transparent outline-none text-sm"
                    />
                    <button
                      type="button"
                      aria-label="Stickers"
                      onClick={() => setShowStickerDrawer((v) => !v)}
                      className="p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-primary cursor-pointer"
                    >
                      <Smile className="w-5 h-5" />
                    </button>
                  </div>

                  {draft.trim() ? (
                    <button
                      type="button"
                      aria-label="Envoyer le message"
                      onClick={() => void handleSendText()}
                      className="w-11 h-11 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label="Enregistrer une note vocale"
                      onClick={() => {
                        triggerPopSound("tap");
                        setIsRecordingVoice(true);
                      }}
                      className="w-11 h-11 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                    </button>
                  )}
                </div>
              )}
            </footer>
          </>
        )}
      </main>
    </div>
  );
}
