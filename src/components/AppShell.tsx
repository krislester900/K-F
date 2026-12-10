import {
  Bell,
  BellOff,
  MessageSquare,
  Moon,
  Palette,
  Settings,
  Sparkles,
  Sun,
  User,
  UserPlus
} from "lucide-react";
import type { ReactNode } from "react";
import { resolveAvatarSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import type { AppScreen } from "../types/models";
import { ChrisCoFooter } from "./ChrisCoBrand";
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
    toastMessage,
    triggerPopSound
  } = useApp();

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
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-light-background dark:bg-dark-background text-light-on-background dark:text-dark-on-background">
      {/* Desktop Left Vibrant Rail */}
      <aside className="hidden lg:flex lg:w-20 lg:shrink-0 flex-col items-center justify-between py-5 px-2 bg-pop-pink dark:bg-dark-surface-container border-r-2 border-light-on-background dark:border-dark-outline-variant sticky top-0 h-screen z-30">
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
      <div className="flex-1 min-w-0 flex flex-col pb-16 lg:pb-0">
        <div className="flex-1 flex flex-col min-h-0">{children}</div>
        <ChrisCoFooter compact />
      </div>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Navigation mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-light-surface-container-lowest/95 dark:bg-dark-surface-container/95 backdrop-blur-md border-t-2 border-light-on-background dark:border-dark-outline-variant grid grid-cols-6 items-center px-1"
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
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-sm transition-colors cursor-pointer ${
                active
                  ? "text-light-primary dark:text-dark-primary font-bold"
                  : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
              }`}
            >
              <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
              <span className="font-label text-[10px] tracking-tight truncate max-w-full px-0.5">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </nav>

      {/* Thought Bubble Profile Modal */}
      <ThoughtBubbleModal />

      {/* Global Feedback Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-2.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
