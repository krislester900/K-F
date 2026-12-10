import {
  Bell,
  BellRing,
  Camera,
  Contrast,
  Focus,
  Info,
  LogOut,
  Moon,
  RotateCcw,
  Shield,
  Sun,
  Trash2,
  Volume2
} from "lucide-react";
import { useState } from "react";
import { ChrisCoLogoMark, saveStoredOrgLogo, useOrgLogo } from "../components/ChrisCoBrand";
import { useApp } from "../context/AppContext";
import { clearAllUserData, updateUserSettings } from "../services/firestoreService";
import type { FocusMode } from "../types/models";
import { playCallTone } from "../utils/audioRecorder";
import { compressImageFileToDataUrl } from "../utils/device";

const FOCUS_OPTIONS: { id: FocusMode; title: string; subtitle: string }[] = [
  { id: "off", title: "Désactivé", subtitle: "Toutes les alertes" },
  { id: "chill", title: "Focus Léger", subtitle: "Mentions @ uniquement" },
  { id: "deep", title: "Focus Total", subtitle: "Silence + écran actif" }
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

  const [confirmReset, setConfirmReset] = useState(false);
  const [clearing, setClearing] = useState(false);
  const customOrgLogo = useOrgLogo();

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
    if (key === "keepScreenAwake" && nextVal) {
      showToast("Maintien écran activé pendant le Focus.");
    } else {
      showToast("Réglage enregistré.");
    }
  };

  const handleEnableNotifs = async () => {
    const res = await enableNotifications();
    if (res === "granted") {
      showToast("Notifications appareil autorisées !");
    } else if (res === "denied") {
      showToast("Notifications système bloquées — alertes intégrées actives.");
    } else {
      showToast("Alertes intégrées dans l'appli activées !");
    }
  };

  const handleOrgLogoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      saveStoredOrgLogo(dataUrl);
      triggerPopSound("sticker");
      showToast("Logo Chris & Co mis à jour !");
    } catch {
      showToast("Format image non supporté.");
    }
  };

  const handleClearData = async () => {
    if (!user || clearing) return;
    setClearing(true);
    try {
      await clearAllUserData(user.uid);
      setConfirmReset(false);
      triggerPopSound("tap");
      showToast("Contacts, salons et données réinitialisés.");
    } finally {
      setClearing(false);
    }
  };

  const permLabel =
    notificationPerm === "granted"
      ? "Autorisées"
      : notificationPerm === "denied"
        ? "Bloquées (alertes in-app actives)"
        : notificationPerm === "unsupported"
          ? "Alertes in-app actives"
          : "En attente";

  return (
    <main className="flex-1 p-5 md:p-8 max-w-5xl w-full mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Paramètres</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Focus téléphone, Audio, Notifications &amp; À propos
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 gap-6">
        {/* Section 1: Phone Focus Mode */}
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <Focus className="w-5 h-5 text-light-primary dark:text-dark-primary" />
              <h2 className="font-headline text-lg font-bold">Mode Focus téléphone</h2>
            </div>
            <span className="font-label text-xs uppercase font-semibold text-light-tertiary dark:text-dark-tertiary">
              {settings?.keepScreenAwake
                ? wakeLockActive
                  ? "Écran maintenu actif"
                  : "Focus actif sur cet onglet"
                : `Mode : ${focusMode}`}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {FOCUS_OPTIONS.map((opt) => {
              const active = focusMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => void setFocusMode(opt.id)}
                  className={`p-3.5 rounded-lg border-2 text-left transition-all cursor-pointer ${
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

          <label className="pt-2 flex items-center justify-between gap-4 cursor-pointer">
            <div>
              <div className="font-title font-semibold text-sm">Garder l&apos;écran allumé (Focus)</div>
              <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Empêche la mise en veille pendant une session
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings?.keepScreenAwake ?? false}
              onChange={(e) => void toggleBoolSetting("keepScreenAwake", e.target.checked)}
              className="w-5 h-5 accent-light-primary cursor-pointer"
            />
          </label>
        </section>

        {/* Section 2: Device Notifications */}
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <BellRing className="w-5 h-5 text-light-secondary dark:text-dark-secondary" />
              <h2 className="font-headline text-lg font-bold">Notifications appareil</h2>
            </div>
            <span className="font-label text-xs uppercase font-semibold text-light-tertiary dark:text-dark-tertiary">
              Statut : {permLabel}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleEnableNotifs()}
              className="px-4 py-2.5 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-semibold cursor-pointer"
            >
              {notificationPerm === "granted" ? "Permission active" : "Autoriser les notifications"}
            </button>

            <button
              type="button"
              onClick={() => {
                triggerPopSound("send");
                sendAppNotification("kris&her", "Les notifications fonctionnent !", true);
                showToast("Notification de test envoyée !");
              }}
              className="px-4 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
            >
              Tester une notification
            </button>
          </div>

          <label className="pt-1 flex items-center justify-between gap-4 cursor-pointer">
            <span className="font-title font-semibold text-sm">Recevoir les notifications push</span>
            <input
              type="checkbox"
              checked={settings?.pushNotificationsEnabled ?? false}
              onChange={(e) => void toggleBoolSetting("pushNotificationsEnabled", e.target.checked)}
              className="w-5 h-5 accent-light-primary cursor-pointer"
            />
          </label>
        </section>

        {/* Section 3: Apparence */}
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Contrast className="w-5 h-5 text-light-primary dark:text-dark-primary" />
            <h2 className="font-headline text-lg font-bold">Thème</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => void setThemeMode("light")}
              className={`p-3.5 rounded-lg border-2 flex items-center justify-between cursor-pointer ${
                theme === "light"
                  ? "bg-pop-yellow text-light-on-background border-light-on-background pop-shadow-sm"
                  : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Sun className="w-5 h-5" />
                <span className="font-title font-semibold text-sm">Diurne</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => void setThemeMode("dark")}
              className={`p-3.5 rounded-lg border-2 flex items-center justify-between cursor-pointer ${
                theme === "dark"
                  ? "bg-dark-primary text-dark-on-primary border-light-on-background pop-shadow-sm"
                  : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
              }`}
            >
              <div className="flex items-center gap-2.5">
                <Moon className="w-5 h-5" />
                <span className="font-title font-semibold text-sm">Nocturne</span>
              </div>
            </button>
          </div>
        </section>

        {/* Section 4: Audio & Préférences */}
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2.5">
              <Bell className="w-5 h-5 text-light-secondary dark:text-dark-secondary" />
              <h2 className="font-headline text-lg font-bold">Audio &amp; Préférences</h2>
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
              <span>Tester l&apos;audio</span>
            </button>
          </div>

          <div className="divide-y-2 divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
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
              <span className="font-title font-semibold text-sm">Alertes de nouveaux Dumps</span>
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
              <span className="font-title font-semibold text-sm">Écran d&apos;accueil animé</span>
              <input
                type="checkbox"
                checked={settings?.showLoaderOnStart ?? true}
                onChange={(e) => void toggleBoolSetting("showLoaderOnStart", e.target.checked)}
                className="w-5 h-5 accent-light-primary cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* Section 5: À propos & Marque de fabrique kris n'dri corp */}
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Info className="w-5 h-5 text-light-tertiary dark:text-dark-tertiary" />
            <h2 className="font-headline text-lg font-bold">À propos · kris n&apos;dri corp</h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background/60 dark:border-dark-outline">
            <div className="flex items-center gap-3.5">
              <ChrisCoLogoMark size="lg" />
              <div className="flex flex-col">
                <span className="font-headline text-base font-bold">
                  Créé par kris n&apos;dri corp
                </span>
                <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Fabriqué par kris n&apos;dri · Organisation propriétaire de kris&amp;her Web
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer">
                <Camera className="w-3.5 h-3.5" />
                <span>Changer le logo</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => void handleOrgLogoUpload(e.target.files?.[0])}
                />
              </label>

              {customOrgLogo && (
                <button
                  type="button"
                  onClick={() => {
                    saveStoredOrgLogo("");
                    showToast("Logo kris n'dri corp rétabli.");
                  }}
                  className="px-3 py-2 rounded-md border-2 border-light-on-background dark:border-dark-outline font-label text-xs uppercase cursor-pointer"
                >
                  Logo officiel
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Section 6: Compte & Réinitialisation */}
        <section className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Shield className="w-5 h-5 text-light-tertiary shrink-0" />
              <div>
                <div className="font-title font-semibold text-sm">Compte connecté</div>
                <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {user?.email || "Session active"}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={replayLoader}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Rejouer chargement</span>
              </button>

              <button
                type="button"
                onClick={() => setConfirmReset((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-error text-light-error font-label text-xs uppercase font-semibold cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>Tout vider</span>
              </button>

              <button
                type="button"
                onClick={() => void logout()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-light-error text-light-on-error border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Déconnexion</span>
              </button>
            </div>
          </div>

          {confirmReset && (
            <div className="p-3.5 rounded-md bg-light-error-container text-light-on-error-container border-2 border-light-error flex flex-wrap items-center justify-between gap-3">
              <span className="font-body text-xs font-semibold">
                Supprimer tous tes contacts, salons, dumps et stickers ?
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
                  {clearing ? "Suppression..." : "Confirmer"}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
