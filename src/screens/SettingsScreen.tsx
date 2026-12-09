import { Bell, Contrast, LogOut, Moon, RotateCcw, Shield, Sparkles, Sun, Volume2 } from "lucide-react";
import { useState } from "react";
import { useApp } from "../context/AppContext";
import { seedStarterPack, updateUserSettings } from "../services/firestoreService";

export function SettingsScreen() {
  const {
    user,
    profile,
    settings,
    theme,
    setThemeMode,
    showToast,
    triggerPopSound,
    logout,
    replayLoader
  } = useApp();

  const [seeding, setSeeding] = useState(false);

  const toggleBoolSetting = async (
    key: "sounds" | "dumpNotifs" | "readReceipts" | "showLoaderOnStart",
    nextVal: boolean
  ) => {
    if (!user) return;
    triggerPopSound("tap");
    await updateUserSettings(user.uid, { [key]: nextVal });
    showToast("Préférence enregistrée.");
  };

  const handleSeedPack = async () => {
    if (!user || !profile || seeding) return;
    setSeeding(true);
    try {
      await seedStarterPack(user.uid, profile);
      triggerPopSound("sticker");
      showToast("Équipe Pop Street & pack de départ ajoutés !");
    } finally {
      setSeeding(false);
    }
  };

  return (
    <main className="flex-1 p-5 md:p-8 max-w-5xl w-full mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Paramètres</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Préférences &amp; Ambiance · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>
        <span className="px-3 py-1 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold">
          v2026 Web
        </span>
      </header>

      <div className="grid grid-cols-1 gap-6">
        {/* Section 1: Apparence Diurne / Nocturne */}
        <section className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Contrast className="w-5 h-5 text-light-primary dark:text-dark-primary" />
            <h2 className="font-headline text-lg font-bold">Apparence &amp; Thème</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => void setThemeMode("light")}
              className={`p-4 rounded-md border-2 flex items-center justify-between transition-all cursor-pointer ${
                theme === "light"
                  ? "bg-pop-yellow text-light-on-background border-light-on-background pop-shadow-sm"
                  : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
              }`}
            >
              <div className="flex items-center gap-3">
                <Sun className="w-5 h-5" />
                <span className="font-title font-semibold text-sm">Mode Diurne</span>
              </div>
              <span className="font-label text-xs uppercase">Frais</span>
            </button>

            <button
              type="button"
              onClick={() => void setThemeMode("dark")}
              className={`p-4 rounded-md border-2 flex items-center justify-between transition-all cursor-pointer ${
                theme === "dark"
                  ? "bg-dark-primary text-dark-on-primary border-light-on-background pop-shadow-sm"
                  : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant dark:border-dark-outline-variant hover:border-light-on-background"
              }`}
            >
              <div className="flex items-center gap-3">
                <Moon className="w-5 h-5" />
                <span className="font-title font-semibold text-sm">Mode Nocturne</span>
              </div>
              <span className="font-label text-xs uppercase">Électrique</span>
            </button>
          </div>
        </section>

        {/* Section 2: Notifications & Sons */}
        <section className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-light-secondary dark:text-dark-secondary" />
            <h2 className="font-headline text-lg font-bold">Alertes &amp; Effets Pop</h2>
          </div>

          <div className="divide-y-2 divide-light-outline-variant/50 dark:divide-dark-outline-variant/50">
            <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
              <div className="flex items-start gap-3">
                <Volume2 className="w-4 h-4 mt-1 shrink-0 text-light-primary dark:text-dark-primary" />
                <div>
                  <div className="font-title font-semibold text-sm">Sons de bulle &amp; stickers</div>
                  <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Bruitages synthétiques discrets lors des réactions et envois
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings?.sounds ?? true}
                onChange={(e) => void toggleBoolSetting("sounds", e.target.checked)}
                className="w-5 h-5 accent-light-primary cursor-pointer"
              />
            </label>

            <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-title font-semibold text-sm">Notifications de Dump</div>
                <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Afficher un retour visuel quand un nouveau visuel ou statut est publié
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings?.dumpNotifs ?? true}
                onChange={(e) => void toggleBoolSetting("dumpNotifs", e.target.checked)}
                className="w-5 h-5 accent-light-primary cursor-pointer"
              />
            </label>

            <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-title font-semibold text-sm">Confirmation de lecture</div>
                <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Afficher la double coche bleue dans les salons de discussion
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings?.readReceipts ?? true}
                onChange={(e) => void toggleBoolSetting("readReceipts", e.target.checked)}
                className="w-5 h-5 accent-light-primary cursor-pointer"
              />
            </label>

            <label className="py-3.5 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <div className="font-title font-semibold text-sm">Animation de chargement au démarrage</div>
                <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Afficher l&apos;écran Pop Street de synchronisation à l&apos;ouverture
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings?.showLoaderOnStart ?? true}
                onChange={(e) => void toggleBoolSetting("showLoaderOnStart", e.target.checked)}
                className="w-5 h-5 accent-light-primary cursor-pointer"
              />
            </label>
          </div>
        </section>

        {/* Section 3: Compte, Outils & Session */}
        <section className="rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
          <div className="flex items-center gap-2.5">
            <Shield className="w-5 h-5 text-light-tertiary dark:text-dark-tertiary" />
            <h2 className="font-headline text-lg font-bold">Confidentialité &amp; Session</h2>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <div>
              <div className="font-title font-semibold text-sm">Connexion Google directe</div>
              <div className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {user?.email || "Connecté"} · Accès fluide sans code PIN
              </div>
            </div>
            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-light-error text-light-on-error border-2 border-light-on-background font-label text-xs uppercase font-semibold hover:opacity-90 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Se déconnecter</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={replayLoader}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-light-surface-container dark:bg-dark-surface-container-high border-2 border-light-on-background dark:border-dark-outline font-label text-xs uppercase font-semibold hover:bg-pop-yellow hover:text-light-on-background transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Rejouer le chargement</span>
            </button>

            <button
              type="button"
              disabled={seeding}
              onClick={() => void handleSeedPack()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-light-secondary-container text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              <span>{seeding ? "Ajout en cours..." : "Ajouter l'équipe & pack Pop Street"}</span>
            </button>
          </div>
        </section>
      </div>
    </main>
  );
}
