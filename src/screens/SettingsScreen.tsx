import {
  Bell,
  BellRing,
  Contrast,
  Focus,
  Info,
  LogOut,
  Moon,
  RotateCcw,
  Shield,
  Sliders,
  Sun,
  Trash2,
  Volume2
} from "lucide-react";
import { useState } from "react";
import { ChrisCoLogoMark } from "../components/ChrisCoBrand";
import { useApp } from "../context/AppContext";
import { clearAllUserData, updateUserSettings } from "../services/firestoreService";
import type { FocusMode } from "../types/models";
import { playCallTone } from "../utils/audioRecorder";

type SettingsTab = "focus" | "apparence" | "compte" | "apropos";

const FOCUS_OPTIONS: { id: FocusMode; title: string; subtitle: string }[] = [
  { id: "off", title: "Désactivé", subtitle: "Toutes les alertes" },
  { id: "chill", title: "Léger", subtitle: "Mentions @" },
  { id: "deep", title: "Total", subtitle: "Silence + écran" }
];

const SETTINGS_TABS: { id: SettingsTab; label: string; icon: typeof Focus }[] = [
  { id: "focus", label: "Focus & Notifs", icon: Focus },
  { id: "apparence", label: "Style & Audio", icon: Sliders },
  { id: "compte", label: "Compte", icon: Shield },
  { id: "apropos", label: "À propos", icon: Info }
];

export function SettingsScreen() {
  const {
    user,
    settings,
    theme,
    setThemeMode,
    focusMode,
    setFocusMode,
    wakeLockActive,
    notificationPerm,
    enableNotifications,
    sendAppNotification,
    showToast,
    triggerPopSound,
    logout,
    replayLoader
  } = useApp();

  const [activeTab, setActiveTab] = useState<SettingsTab>("focus");
  const [confirmReset, setConfirmReset] = useState(false);
  const [clearing, setClearing] = useState(false);

  const toggleBoolSetting = async (
    key:
      | "sounds"
      | "dumpNotifs"
      | "readReceipts"
      | "showLoaderOnStart"
      | "keepScreenAwake"
      | "pushNotificationsEnabled",
    nextVal: boolean
  ) => {
    if (!user) return;
    triggerPopSound("tap");
    await updateUserSettings(user.uid, { [key]: nextVal });
    showToast(key === "keepScreenAwake" && nextVal ? "Écran maintenu actif." : "Réglage enregistré.");
  };

  const handleEnableNotifs = async () => {
    const res = await enableNotifications();
    if (res === "granted") {
      showToast("Notifications autorisées !");
    } else {
      showToast("Alertes intégrées actives.");
    }
  };

  const handleClearData = async () => {
    if (!user || clearing) return;
    setClearing(true);
    try {
      await clearAllUserData(user.uid);
      setConfirmReset(false);
      triggerPopSound("tap");
      showToast("Données réinitialisées.");
    } finally {
      setClearing(false);
    }
  };

  const permBadge =
    notificationPerm === "granted"
      ? "Actives"
      : notificationPerm === "denied"
        ? "In-app"
        : "Prêt";

  return (
    <main className="flex-1 p-3.5 sm:p-5 md:p-8 max-w-4xl w-full mx-auto flex flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Réglages</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {focusMode !== "off" ? `Focus ${focusMode}` : theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>
      </header>

      {/* Interactive Tabs */}
      <div
        role="tablist"
        aria-label="Catégories de réglages"
        className="grid grid-cols-2 sm:grid-cols-4 gap-2"
      >
        {SETTINGS_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                triggerPopSound("tap");
                setActiveTab(tab.id);
              }}
              className={`min-h-[44px] px-3 py-2 rounded-lg border-2 flex items-center justify-center gap-2 font-label text-xs uppercase font-bold transition-all cursor-pointer ${
                active
                  ? "bg-pop-yellow text-light-on-background border-light-on-background pop-shadow-sm"
                  : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Panel: Focus & Notifications */}
      {activeTab === "focus" && (
        <div className="flex flex-col gap-4">
          <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Focus className="w-5 h-5 text-light-primary dark:text-dark-primary" />
                <h2 className="font-headline text-base sm:text-lg font-bold">Mode Focus</h2>
              </div>
              {wakeLockActive && (
                <span className="px-2 py-0.5 rounded-sm bg-pop-yellow text-light-on-background border border-light-on-background font-label text-[10px] uppercase font-bold">
                  Écran actif
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {FOCUS_OPTIONS.map((opt) => {
                const active = focusMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => void setFocusMode(opt.id)}
                    className={`p-3 rounded-lg border-2 text-left transition-all cursor-pointer ${
                      active
                        ? "bg-pop-yellow text-light-on-background border-light-on-background pop-shadow-sm"
                        : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
                    }`}
                  >
                    <div className="font-title font-bold text-sm">{opt.title}</div>
                    <div className="font-body text-xs opacity-80">{opt.subtitle}</div>
                  </button>
                );
              })}
            </div>

            <label className="pt-2 border-t border-light-outline-variant/50 flex items-center justify-between gap-4 cursor-pointer">
              <span className="font-title font-semibold text-sm">Garder l&apos;écran allumé</span>
              <input
                type="checkbox"
                checked={settings?.keepScreenAwake ?? false}
                onChange={(e) => void toggleBoolSetting("keepScreenAwake", e.target.checked)}
                className="w-5 h-5 accent-light-primary cursor-pointer"
              />
            </label>
          </section>

          <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BellRing className="w-5 h-5 text-light-secondary dark:text-dark-secondary" />
                <h2 className="font-headline text-base sm:text-lg font-bold">Notifications</h2>
              </div>
              <span className="font-label text-[11px] uppercase font-bold text-light-tertiary dark:text-dark-tertiary">
                {permBadge}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => void handleEnableNotifs()}
                className="min-h-[44px] px-4 py-2 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold cursor-pointer"
              >
                {notificationPerm === "granted" ? "Permission active" : "Autoriser"}
              </button>

              <button
                type="button"
                onClick={() => {
                  triggerPopSound("send");
                  sendAppNotification("kris&her", "Les notifications fonctionnent !", true);
                  showToast("Notification de test envoyée !");
                }}
                className="min-h-[44px] px-4 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
              >
                Tester
              </button>
            </div>

            <label className="pt-2 border-t border-light-outline-variant/50 flex items-center justify-between gap-4 cursor-pointer">
              <span className="font-title font-semibold text-sm">Alertes push</span>
              <input
                type="checkbox"
                checked={settings?.pushNotificationsEnabled ?? false}
                onChange={(e) => void toggleBoolSetting("pushNotificationsEnabled", e.target.checked)}
                className="w-5 h-5 accent-light-primary cursor-pointer"
              />
            </label>
          </section>
        </div>
      )}

      {/* Tab Panel: Style & Audio */}
      {activeTab === "apparence" && (
        <div className="flex flex-col gap-4">
          <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Contrast className="w-5 h-5 text-light-primary dark:text-dark-primary" />
              <h2 className="font-headline text-base sm:text-lg font-bold">Thème</h2>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => void setThemeMode("light")}
                className={`p-3.5 rounded-lg border-2 flex items-center gap-2.5 cursor-pointer ${
                  theme === "light"
                    ? "bg-pop-yellow text-light-on-background border-light-on-background pop-shadow-sm"
                    : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                }`}
              >
                <Sun className="w-5 h-5" />
                <span className="font-title font-semibold text-sm">Diurne</span>
              </button>

              <button
                type="button"
                onClick={() => void setThemeMode("dark")}
                className={`p-3.5 rounded-lg border-2 flex items-center gap-2.5 cursor-pointer ${
                  theme === "dark"
                    ? "bg-dark-primary text-dark-on-primary border-light-on-background pop-shadow-sm"
                    : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                }`}
              >
                <Moon className="w-5 h-5" />
                <span className="font-title font-semibold text-sm">Nocturne</span>
              </button>
            </div>
          </section>

          <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 pb-1">
              <div className="flex items-center gap-2">
                <Bell className="w-5 h-5 text-light-secondary dark:text-dark-secondary" />
                <h2 className="font-headline text-base sm:text-lg font-bold">Audio &amp; Options</h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  playCallTone("test");
                  showToast("Son audio émis !");
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Tester</span>
              </button>
            </div>

            <div className="divide-y divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <span className="font-title font-semibold text-sm">Sons d&apos;interface</span>
                <input
                  type="checkbox"
                  checked={settings?.sounds ?? true}
                  onChange={(e) => void toggleBoolSetting("sounds", e.target.checked)}
                  className="w-5 h-5 accent-light-primary cursor-pointer"
                />
              </label>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <span className="font-title font-semibold text-sm">Alertes Dumps</span>
                <input
                  type="checkbox"
                  checked={settings?.dumpNotifs ?? true}
                  onChange={(e) => void toggleBoolSetting("dumpNotifs", e.target.checked)}
                  className="w-5 h-5 accent-light-primary cursor-pointer"
                />
              </label>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <span className="font-title font-semibold text-sm">Confirmations de lecture</span>
                <input
                  type="checkbox"
                  checked={settings?.readReceipts ?? true}
                  onChange={(e) => void toggleBoolSetting("readReceipts", e.target.checked)}
                  className="w-5 h-5 accent-light-primary cursor-pointer"
                />
              </label>

              <label className="py-3 flex items-center justify-between gap-4 cursor-pointer">
                <span className="font-title font-semibold text-sm">Intro animée au démarrage</span>
                <input
                  type="checkbox"
                  checked={settings?.showLoaderOnStart ?? true}
                  onChange={(e) => void toggleBoolSetting("showLoaderOnStart", e.target.checked)}
                  className="w-5 h-5 accent-light-primary cursor-pointer"
                />
              </label>
            </div>
          </section>
        </div>
      )}

      {/* Tab Panel: Compte */}
      {activeTab === "compte" && (
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Shield className="w-5 h-5 text-light-tertiary shrink-0" />
            <div className="min-w-0">
              <div className="font-title font-bold text-sm">Compte Google connecté</div>
              <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {user?.email || "Session active"}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={replayLoader}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Intro</span>
            </button>

            <button
              type="button"
              onClick={() => setConfirmReset((v) => !v)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-error text-light-error font-label text-xs uppercase font-semibold cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>Tout vider</span>
            </button>

            <button
              type="button"
              onClick={() => void logout()}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-light-error text-light-on-error border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Déconnexion</span>
            </button>
          </div>

          {confirmReset && (
            <div className="p-3.5 rounded-md bg-light-error-container text-light-on-error-container border-2 border-light-error flex flex-wrap items-center justify-between gap-3">
              <span className="font-body text-xs font-semibold">
                Effacer contacts, salons, dumps et stickers ?
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-3 py-1 rounded-sm bg-white text-light-on-background border border-light-on-background font-label text-xs uppercase cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => void handleClearData()}
                  className="px-3 py-1 rounded-sm bg-light-error text-white border border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                >
                  {clearing ? "..." : "Confirmer"}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Tab Panel: À propos (Immutable Brand Identity) */}
      {activeTab === "apropos" && (
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5 pop-shadow-sm flex items-center gap-4">
          <ChrisCoLogoMark size="lg" />
          <div className="flex flex-col gap-0.5">
            <h2 className="font-headline text-lg font-bold">kris&amp;her Web</h2>
            <span className="font-title text-xs font-semibold text-light-primary dark:text-dark-primary">
              Créé par kris n&apos;dri corp
            </span>
            <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Fabriqué par kris n&apos;dri
            </span>
          </div>
        </section>
      )}
    </main>
  );
}
