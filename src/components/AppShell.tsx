import {
  Bell,
  BellOff,
  Maximize2,
  MessageSquare,
  Minimize2,
  Moon,
  Music,
  Palette,
  Pause,
  Play,
  Settings,
  Sparkles,
  Sun,
  User,
  UserPlus,
  X
} from "lucide-react";
import { useState, type ReactNode } from "react";
import { resolveAvatarSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import type { AppScreen } from "../types/models";
import { buildYoutubeEmbedUrl, getYoutubeThumbnailUrl } from "../utils/youtube";
import { ChrisCoFooter } from "./ChrisCoBrand";
import { StoryViewerModal } from "./StoryViewerModal";
import { ThoughtBubbleModal } from "./ThoughtBubbleModal";

const NAV_ITEMS: { id: AppScreen; label: string; shortLabel: string; icon: typeof MessageSquare }[] = [
  { id: "salon", label: "Salons", shortLabel: "Salons", icon: MessageSquare },
  { id: "contacts", label: "Contacts", shortLabel: "Contacts", icon: UserPlus },
  { id: "stickers", label: "Stickers", shortLabel: "Stickers", icon: Palette },
  { id: "dump", label: "Dump", shortLabel: "Dump", icon: Sparkles },
  { id: "profil", label: "Profil", shortLabel: "Profil", icon: User },
  { id: "parametres", label: "Réglages", shortLabel: "Réglages", icon: Settings }
];

export function AppShell({ children }: { children: ReactNode }) {
  const {
    screen,
    setScreen,
    theme,
    toggleTheme,
    focusMode,
    setFocusMode,
    profile,
    salons,
    activeYoutubeTrack,
    toggleYoutubePause,
    stopYoutubeTrack,
    toastMessage,
    triggerPopSound
  } = useApp();
  const [youtubeDockExpanded, setYoutubeDockExpanded] = useState(false);

  const totalUnread = salons.reduce((acc, s) => acc + (s.unreadCount || 0), 0);
  const avatarSrc = resolveAvatarSrc(profile?.avatarKey, profile?.photoDataUrl);

  const handleNav = (id: AppScreen) => {
    triggerPopSound("tap");
    setScreen(id);
  };

  const cycleFocus = () => {
    const next = focusMode === "off" ? "chill" : focusMode === "chill" ? "deep" : "off";
    void setFocusMode(next);
  };

  return (
    <div className="min-h-[100dvh] w-full flex flex-col lg:flex-row bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background">
      {/* Compact Mobile Top Header (h-12 = 48px + bottom nav 56px = 104px <= 15% cap) */}
      <header className="lg:hidden sticky top-0 z-30 h-12 px-3 bg-pop-pink dark:bg-dark-surface-container border-b-2 border-light-on-background dark:border-dark-outline-variant flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={() => handleNav("salon")}
          className="inline-flex items-center gap-2 min-h-[44px] pr-2 cursor-pointer"
          aria-label="Accueil kris&her Web"
        >
          <span className="w-8 h-8 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center font-headline text-base font-extrabold shrink-0">
            k
          </span>
          <span className="font-headline text-base font-extrabold tracking-tight text-light-on-background dark:text-dark-on-surface">
            kris&amp;her
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleFocus}
            aria-label="Basculer le mode Focus"
            className={`min-w-[44px] h-9 px-2 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center gap-1 font-label text-[10px] uppercase font-bold cursor-pointer ${
              focusMode !== "off"
                ? "bg-pop-yellow text-light-on-background"
                : "bg-light-surface-container-lowest text-light-on-background dark:bg-dark-surface-container-high dark:text-dark-on-surface"
            }`}
          >
            {focusMode === "deep" ? <BellOff className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
            <span>{focusMode === "off" ? "Focus" : focusMode === "chill" ? "Léger" : "Total"}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleTheme()}
            aria-label="Mode diurne ou nocturne"
            className="w-10 h-9 rounded-md bg-light-surface-container-lowest text-light-on-background dark:bg-dark-surface-container-high dark:text-dark-on-surface border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center cursor-pointer"
          >
            {theme === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Desktop Left Vibrant Rail */}
      <aside className="hidden lg:flex lg:w-20 lg:shrink-0 flex-col items-center justify-between py-5 px-2 bg-pop-pink dark:bg-dark-surface-container border-r-2 border-light-on-background dark:border-dark-outline-variant sticky top-0 h-[100dvh] z-30">
        <div className="flex flex-col items-center gap-5">
          <button
            type="button"
            onClick={() => handleNav("salon")}
            aria-label="Accueil kris&her Web"
            className="w-12 h-12 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm flex items-center justify-center font-headline text-xl font-extrabold hover:-translate-y-0.5 transition-transform cursor-pointer"
          >
            k
          </button>

          <nav aria-label="Navigation principale" className="flex flex-col items-center gap-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = screen === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-label={item.label}
                  title={item.label}
                  className={`relative w-12 h-12 rounded-md flex items-center justify-center border-2 transition-all cursor-pointer ${
                    active
                      ? "bg-light-surface-container-lowest text-light-on-background border-light-on-background pop-shadow-sm dark:bg-dark-primary dark:text-dark-on-primary"
                      : "bg-transparent text-light-on-background/85 dark:text-dark-on-surface border-transparent hover:bg-light-surface-container-lowest/40 dark:hover:bg-dark-surface-container-high hover:border-light-on-background/40"
                  }`}
                >
                  <Icon className="w-5 h-5" strokeWidth={2.2} />
                  {item.id === "salon" && totalUnread > 0 && (
                    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-sm bg-pop-yellow text-light-on-background border border-light-on-background font-label text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {totalUnread > 9 ? "9+" : totalUnread}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={cycleFocus}
            aria-label="Basculer le mode Focus"
            title={
              focusMode === "deep"
                ? "Focus Total actif"
                : focusMode === "chill"
                  ? "Focus Léger actif"
                  : "Activer le mode Focus"
            }
            className={`w-11 h-11 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center transition-colors cursor-pointer ${
              focusMode !== "off"
                ? "bg-pop-yellow text-light-on-background"
                : "bg-light-surface-container-lowest text-light-on-background dark:bg-dark-surface-container-high dark:text-dark-on-surface"
            }`}
          >
            {focusMode === "deep" ? <BellOff className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleTheme()}
            aria-label="Mode diurne ou nocturne"
            title={theme === "dark" ? "Mode diurne" : "Mode nocturne"}
            className="w-11 h-11 rounded-md bg-light-surface-container-lowest text-light-on-background dark:bg-dark-surface-container-high dark:text-dark-on-surface border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow transition-colors cursor-pointer"
          >
            {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => handleNav("profil")}
            aria-label="Mon profil"
            title={profile?.displayName || "Profil"}
            className={`w-11 h-11 rounded-md overflow-hidden border-2 border-light-on-background dark:border-dark-outline bg-pop-yellow cursor-pointer ${
              screen === "profil" ? "ring-2 ring-light-surface-container-lowest" : ""
            }`}
          >
            <img src={avatarSrc} alt={profile?.displayName || "Profil"} className="w-full h-full object-cover" />
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col pb-14 lg:pb-0">
        <div className="flex-1 flex flex-col min-h-0">{children}</div>
        <ChrisCoFooter compact />
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-14 pb-[env(safe-area-inset-bottom)] bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-md border-t-2 border-light-on-background dark:border-dark-outline-variant grid grid-cols-6 items-center px-1"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = screen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNav(item.id)}
              aria-label={item.label}
              className={`relative min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-sm transition-colors cursor-pointer ${
                active
                  ? "text-light-primary dark:text-dark-primary font-bold"
                  : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              <div className="relative">
                <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
                {item.id === "salon" && totalUnread > 0 && (
                  <span className="absolute -top-1.5 -right-2 min-w-[16px] h-[16px] px-0.5 rounded-sm bg-pop-yellow text-light-on-background border border-light-on-background font-label text-[9px] font-bold flex items-center justify-center tabular-nums">
                    {totalUnread > 9 ? "9+" : totalUnread}
                  </span>
                )}
              </div>
              <span className="font-label text-[10px] tracking-tight truncate max-w-full px-0.5">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Thought Bubble Profile Modal */}
      <ThoughtBubbleModal />

      {/* Full-Screen Timed Story Viewer */}
      <StoryViewerModal />

      {/* Docked YouTube Thought Music Mini-Player */}
      {activeYoutubeTrack && (
        <aside
          aria-label="Lecteur YouTube de la bulle de pensée"
          className={`fixed z-40 rounded-xl bg-light-surface-container-lowest dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline pop-shadow p-2.5 flex items-start gap-2.5 transition-all ${
            youtubeDockExpanded
              ? "bottom-16 left-3 right-3 sm:left-auto sm:w-[22rem] lg:bottom-5 lg:right-5"
              : "bottom-16 left-3 right-3 sm:left-auto sm:w-80 lg:bottom-5 lg:right-5"
          }`}
        >
          <div
            className={`rounded-md overflow-hidden border-2 border-light-on-background bg-black shrink-0 relative transition-all ${
              youtubeDockExpanded ? "w-36 h-24 sm:w-40 sm:h-24" : "w-16 h-12"
            }`}
          >
            <img
              src={getYoutubeThumbnailUrl(activeYoutubeTrack.videoId)}
              alt={activeYoutubeTrack.title}
              className={`w-full h-full object-cover ${activeYoutubeTrack.paused ? "opacity-70" : "opacity-85"}`}
              loading="lazy"
              decoding="async"
            />
            {!activeYoutubeTrack.paused && !youtubeDockExpanded && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <span className="w-7 h-7 rounded-full bg-pop-yellow/95 border border-light-on-background flex items-center justify-center">
                  <Play className="w-3.5 h-3.5 text-light-on-background" fill="currentColor" />
                </span>
              </div>
            )}
            {!activeYoutubeTrack.paused && (
              <iframe
                key={`${activeYoutubeTrack.playKey}-${activeYoutubeTrack.videoId}`}
                src={buildYoutubeEmbedUrl(activeYoutubeTrack.videoId)}
                title={activeYoutubeTrack.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                className={youtubeDockExpanded ? "absolute inset-0 w-full h-full border-0" : "absolute -left-[9999px] top-0 w-1 h-1 opacity-0 pointer-events-none border-0"}
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )}
          </div>

          <div className="flex-1 min-w-0 py-0.5">
            <div className="flex items-center gap-1 text-[10px] font-label uppercase text-light-primary dark:text-dark-primary font-bold">
              <Music className="w-3 h-3 shrink-0" />
              <span className="truncate">
                {activeYoutubeTrack.personName ? `Bulle de ${activeYoutubeTrack.personName}` : "YouTube"}
              </span>
            </div>
            <div className="font-title text-xs font-bold truncate">{activeYoutubeTrack.title}</div>
            <div className="font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant mt-0.5">
              {youtubeDockExpanded ? "Mini-vidéo affichée" : "Son en arrière-plan (vidéo masquée)"}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 self-center">
            <button
              type="button"
              onClick={() => setYoutubeDockExpanded((v) => !v)}
              aria-label={youtubeDockExpanded ? "Masquer la vidéo" : "Afficher la vidéo"}
              title={youtubeDockExpanded ? "Masquer la vidéo" : "Afficher la vidéo"}
              className="w-9 h-9 rounded-md bg-light-surface-container-high dark:bg-dark-surface-container-high border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center cursor-pointer"
            >
              {youtubeDockExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={toggleYoutubePause}
              aria-label={activeYoutubeTrack.paused ? "Reprendre YouTube" : "Pause YouTube"}
              className="w-9 h-9 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center cursor-pointer"
            >
              {activeYoutubeTrack.paused ? (
                <Play className="w-4 h-4" fill="currentColor" />
              ) : (
                <Pause className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={stopYoutubeTrack}
              aria-label="Fermer le lecteur YouTube"
              className="w-9 h-9 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-light-error-container cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Global Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed left-3 right-3 sm:left-auto sm:right-4 lg:right-6 z-50 px-4 py-2.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold text-center sm:text-left ${
            activeYoutubeTrack ? "bottom-36 lg:bottom-24" : "bottom-16 lg:bottom-6"
          }`}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
