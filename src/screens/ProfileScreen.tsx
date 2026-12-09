import { Check } from "lucide-react";
import { useEffect, useState } from "react";
import { ARTWORK_CATALOG, FRAME_COLORS, getArtworkSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { updateUserProfileAndPhone } from "../services/firestoreService";
import { FIELD_LIMITS, type BannerColor } from "../types/models";

export function ProfileScreen() {
  const { user, profile, settings, salons, contacts, dumps, stickers, theme, showToast, triggerPopSound } = useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [handle, setHandle] = useState(profile?.handle || "@kris");
  const [phone, setPhone] = useState(settings?.phone || "");
  const [bio, setBio] = useState(profile?.bio || "");
  const [moodTag, setMoodTag] = useState(profile?.moodTag || "Frais & dispo");
  const [avatarKey, setAvatarKey] = useState(profile?.avatarKey || "kris-mascot");
  const [bannerColor, setBannerColor] = useState<BannerColor>(profile?.bannerColor || "bg-pop-pink");
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setHandle(profile.handle);
      setBio(profile.bio);
      setMoodTag(profile.moodTag);
      setAvatarKey(profile.avatarKey);
      setBannerColor(profile.bannerColor);
    }
  }, [profile]);

  useEffect(() => {
    if (settings) {
      setPhone(settings.phone);
    }
  }, [settings]);

  const myDumpsCount = dumps.filter((d) => d.ownerId === user?.uid).length;
  const myStickersCount = stickers.filter((s) => s.ownerId === user?.uid).length;

  const handleSave = async () => {
    if (!user || saving) return;
    setSaving(true);
    try {
      await updateUserProfileAndPhone(user.uid, {
        displayName,
        handle,
        bio,
        avatarKey,
        bannerColor,
        moodTag,
        phone
      });
      triggerPopSound("sticker");
      setSavedBanner(true);
      showToast("Profil sauvegardé dans Firestore !");
      window.setTimeout(() => setSavedBanner(false), 2600);
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="flex-1 p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Mon Profil</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Identité Pop Street · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background dark:border-dark-outline pop-shadow-sm hover:-translate-y-0.5 disabled:opacity-60 transition-all cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span className="font-label text-xs uppercase font-semibold">
            {saving ? "Sauvegarde..." : "Sauvegarder"}
          </span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Identity Card Preview */}
        <section
          aria-label="Carte d'identité"
          className="lg:col-span-5 rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow overflow-hidden flex flex-col"
        >
          <div className={`h-24 w-full ${bannerColor} border-b-2 border-light-on-background relative`}>
            {moodTag && (
              <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold">
                {moodTag}
              </span>
            )}
          </div>

          <div className="px-6 pb-6 -mt-12 flex flex-col items-center text-center gap-4">
            <div className="relative w-24 h-24 rounded-lg border-2 border-light-on-background bg-light-surface-container-lowest overflow-hidden pop-shadow-sm">
              <img
                src={getArtworkSrc(avatarKey)}
                alt={displayName || "Avatar"}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="font-headline text-2xl font-bold">{displayName || "Profil non renseigné"}</h2>
              <span className="font-label text-xs text-light-tertiary dark:text-dark-tertiary">
                {handle || "@kris"}
              </span>
              <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                {bio || "Aucune bio pour le moment."}
              </p>
            </div>

            <div className="w-full grid grid-cols-4 gap-2 pt-4 border-t-2 border-light-outline-variant/60 dark:border-dark-outline-variant">
              <div className="flex flex-col items-center">
                <span className="font-headline text-lg font-bold tabular-nums">{salons.length}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">Salons</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-headline text-lg font-bold tabular-nums">{contacts.length}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">Amis</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-headline text-lg font-bold tabular-nums">{myDumpsCount}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">Dumps</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-headline text-lg font-bold tabular-nums">{myStickersCount}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">Stickers</span>
              </div>
            </div>

            {savedBanner && (
              <div className="w-full py-2 px-3 rounded-md bg-light-secondary-container text-light-on-background border border-light-on-background font-label text-xs uppercase font-semibold">
                Profil mis à jour !
              </div>
            )}
          </div>
        </section>

        {/* Right Edit Form */}
        <section
          aria-label="Modifier le profil"
          className="lg:col-span-7 rounded-lg border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-5"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="displayNameInput" className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nom affiché
              </label>
              <input
                id="displayNameInput"
                type="text"
                maxLength={FIELD_LIMITS.displayNameMax}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ton pseudo..."
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="handleInput" className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Identifiant (@handle)
              </label>
              <input
                id="handleInput"
                type="text"
                maxLength={FIELD_LIMITS.handleMax}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@kris"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="phoneInput" className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Téléphone (découverte amis)
              </label>
              <input
                id="phoneInput"
                type="tel"
                maxLength={FIELD_LIMITS.phoneMax}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+33 6 12 34 56 78"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="moodTagInput" className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Statut court
              </label>
              <input
                id="moodTagInput"
                type="text"
                maxLength={FIELD_LIMITS.moodTagMax}
                value={moodTag}
                onChange={(e) => setMoodTag(e.target.value)}
                placeholder="Frais & dispo"
                className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm"
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="bioInput" className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Bio &amp; humeur
              </label>
              <span className="font-label text-[11px] tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {bio.length}/{FIELD_LIMITS.bioMax}
              </span>
            </div>
            <textarea
              id="bioInput"
              rows={3}
              maxLength={FIELD_LIMITS.bioMax}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ta bio ou ton humeur..."
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline-variant focus:border-light-primary outline-none text-sm resize-none"
            />
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Couleur de bannière
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {FRAME_COLORS.map((c) => (
                <button
                  key={c.className}
                  type="button"
                  aria-label={c.label}
                  onClick={() => {
                    triggerPopSound("tap");
                    setBannerColor(c.className as BannerColor);
                  }}
                  className={`w-9 h-9 rounded-md ${c.className} border-2 border-light-on-background cursor-pointer transition-transform ${
                    bannerColor === c.className ? "scale-110 ring-2 ring-light-primary" : ""
                  }`}
                />
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Choisir un personnage avatar
            </span>
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-9 gap-2">
              {ARTWORK_CATALOG.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => {
                    triggerPopSound("tap");
                    setAvatarKey(item.key);
                  }}
                  title={item.label}
                  className={`p-1 rounded-md border-2 bg-light-surface-container-lowest cursor-pointer transition-transform ${
                    avatarKey === item.key
                      ? "border-light-primary scale-105 ring-2 ring-pop-yellow"
                      : "border-light-on-background/60 hover:border-light-on-background"
                  }`}
                >
                  <img src={item.src} alt={item.label} className="w-full h-14 object-cover rounded-sm" />
                </button>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
