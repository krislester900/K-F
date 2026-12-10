import { Camera, Check, Music, Pause, Play, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { ARTWORK_CATALOG, FRAME_COLORS, resolveAvatarSrc, STATUS_PRESETS } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { updateUserProfileAndPhone } from "../services/firestoreService";
import { FIELD_LIMITS, type BannerColor } from "../types/models";
import { compressImageFileToDataUrl } from "../utils/device";
import { MUSIC_PRESETS, type ThoughtMusicPreset } from "../utils/musicPlayer";

export function ProfileScreen() {
  const {
    user,
    profile,
    settings,
    salons,
    contacts,
    dumps,
    stickers,
    playingMusicId,
    togglePersonMusic,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [displayName, setDisplayName] = useState(profile?.displayName || "");
  const [handle, setHandle] = useState(profile?.handle || "");
  const [phone, setPhone] = useState(settings?.phone || "");
  const [bio, setBio] = useState(profile?.bio || "");
  const [moodTag, setMoodTag] = useState(profile?.moodTag || "Dispo");
  const [avatarKey, setAvatarKey] = useState(profile?.avatarKey || "kris-mascot");
  const [photoDataUrl, setPhotoDataUrl] = useState(profile?.photoDataUrl || "");
  const [bannerColor, setBannerColor] = useState<BannerColor>(profile?.bannerColor || "bg-pop-pink");
  const [thoughtText, setThoughtText] = useState(profile?.thoughtText || "");
  const [thoughtMusicPreset, setThoughtMusicPreset] = useState<ThoughtMusicPreset>(
    profile?.thoughtMusicPreset || "none"
  );
  const [thoughtMusicTitle, setThoughtMusicTitle] = useState(profile?.thoughtMusicTitle || "");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setHandle(profile.handle);
      setBio(profile.bio);
      setMoodTag(profile.moodTag);
      setAvatarKey(profile.avatarKey);
      setPhotoDataUrl(profile.photoDataUrl || "");
      setBannerColor(profile.bannerColor);
      setThoughtText(profile.thoughtText || "");
      setThoughtMusicPreset(profile.thoughtMusicPreset || "none");
      setThoughtMusicTitle(profile.thoughtMusicTitle || "");
    }
  }, [profile]);

  useEffect(() => {
    if (settings) {
      setPhone(settings.phone);
    }
  }, [settings]);

  const myDumpsCount = dumps.filter((d) => d.ownerId === user?.uid).length;
  const myStickersCount = stickers.filter((s) => s.ownerId === user?.uid).length;
  const previewSrc = resolveAvatarSrc(avatarKey, photoDataUrl);
  const playKey = "profile-preview";
  const isPlaying = playingMusicId === playKey;

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setPhotoDataUrl(compressed);
      triggerPopSound("sticker");
      showToast("Photo importée — pense à sauvegarder !");
    } catch {
      showToast("Format image non supporté.");
    }
  };

  const handleSave = async () => {
    if (!user || saving) return;
    setSaving(true);
    try {
      const resolvedMusicTitle =
        thoughtMusicPreset === "none"
          ? ""
          : thoughtMusicTitle.trim() ||
            MUSIC_PRESETS.find((m) => m.id === thoughtMusicPreset)?.defaultTitle ||
            "";

      await updateUserProfileAndPhone(user.uid, {
        displayName,
        handle,
        bio,
        avatarKey,
        photoDataUrl,
        bannerColor,
        moodTag,
        thoughtText,
        thoughtMusicTitle: resolvedMusicTitle,
        thoughtMusicPreset,
        phone
      });
      triggerPopSound("sticker");
      showToast("Profil sauvegardé !");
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
            Photo, Statut &amp; Bulle de pensée · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm hover:-translate-y-0.5 disabled:opacity-60 transition-all cursor-pointer"
        >
          <Check className="w-4 h-4" />
          <span className="font-label text-xs uppercase font-semibold">
            {saving ? "Sauvegarde..." : "Sauvegarder"}
          </span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Identity Card + Live Thought Bubble Preview */}
        <section
          aria-label="Aperçu du profil"
          className="lg:col-span-5 flex flex-col gap-5"
        >
          <div className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow overflow-hidden flex flex-col">
            <div className={`h-24 w-full ${bannerColor} border-b-2 border-light-on-background relative`}>
              {moodTag && (
                <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-semibold">
                  {moodTag}
                </span>
              )}
            </div>

            <div className="px-6 pb-6 -mt-12 flex flex-col items-center text-center gap-4">
              <div className="relative">
                <div className="w-24 h-24 rounded-xl border-2 border-light-on-background bg-light-surface-container-lowest overflow-hidden pop-shadow-sm">
                  <img src={previewSrc} alt={displayName || "Profil"} className="w-full h-full object-cover" />
                </div>
                <label
                  title="Importer une photo"
                  className="absolute -bottom-2 -right-2 w-8 h-8 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
                >
                  <Camera className="w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="flex flex-col gap-0.5">
                <h2 className="font-headline text-2xl font-bold">{displayName || "Mon pseudo"}</h2>
                <span className="font-label text-xs text-light-tertiary dark:text-dark-tertiary">
                  {handle || "@membre"}
                </span>
                {bio && (
                  <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1">
                    {bio}
                  </p>
                )}
              </div>

              {/* Live Big Thought Bubble Preview */}
              {(thoughtText.trim() || thoughtMusicPreset !== "none") && (
                <div className="w-full text-left">
                  <div className="flex items-center gap-1 ml-4 mb-1">
                    <span className="w-2 h-2 rounded-full bg-pop-yellow border border-light-on-background" />
                    <span className="w-3 h-3 rounded-full bg-pop-yellow border border-light-on-background" />
                  </div>
                  <div className="p-4 rounded-2xl bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm flex flex-col gap-2.5">
                    {thoughtText.trim() && (
                      <p className="font-headline text-base font-bold leading-snug">{thoughtText}</p>
                    )}
                    {thoughtMusicPreset !== "none" && (
                      <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-white border border-light-on-background">
                        <div className="flex items-center gap-2 min-w-0">
                          <Music className="w-4 h-4 shrink-0" />
                          <span className="font-title text-xs font-bold truncate">
                            {thoughtMusicTitle ||
                              MUSIC_PRESETS.find((m) => m.id === thoughtMusicPreset)?.defaultTitle}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => togglePersonMusic(playKey, thoughtMusicPreset)}
                          className="p-1.5 rounded-sm bg-light-primary text-light-on-primary border border-light-on-background cursor-pointer"
                        >
                          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="w-full grid grid-cols-4 gap-2 pt-3 border-t-2 border-light-outline-variant/60 dark:border-dark-outline-variant">
                <div className="flex flex-col items-center">
                  <span className="font-headline text-lg font-bold tabular-nums">{salons.length}</span>
                  <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Salons</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="font-headline text-lg font-bold tabular-nums">{contacts.length}</span>
                  <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Amis</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="font-headline text-lg font-bold tabular-nums">{myDumpsCount}</span>
                  <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Dumps</span>
                </div>
                <div className="flex flex-col items-center">
                  <span className="font-headline text-lg font-bold tabular-nums">{myStickersCount}</span>
                  <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Stickers</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Right Edit Sections */}
        <section
          aria-label="Modifier le profil"
          className="lg:col-span-7 flex flex-col gap-5"
        >
          {/* Card 1: Identity & Photo */}
          <div className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-headline text-lg font-bold">Identité &amp; Photo</h2>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer">
                  <Camera className="w-3.5 h-3.5" />
                  <span>Importer photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handlePhotoUpload(e.target.files?.[0])}
                  />
                </label>
                {photoDataUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoDataUrl("")}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-light-error text-light-error font-label text-xs uppercase cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Retirer</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="displayNameInput" className="font-label text-xs uppercase text-light-on-surface-variant">
                  Nom affiché
                </label>
                <input
                  id="displayNameInput"
                  type="text"
                  maxLength={FIELD_LIMITS.displayNameMax}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="handleInput" className="font-label text-xs uppercase text-light-on-surface-variant">
                  Pseudo (@)
                </label>
                <input
                  id="handleInput"
                  type="text"
                  maxLength={FIELD_LIMITS.handleMax}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex flex-col gap-1">
                <label htmlFor="phoneInput" className="font-label text-xs uppercase text-light-on-surface-variant">
                  Téléphone
                </label>
                <input
                  id="phoneInput"
                  type="tel"
                  maxLength={FIELD_LIMITS.phoneMax}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+33 6 ..."
                  className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="bioInput" className="font-label text-xs uppercase text-light-on-surface-variant">
                  Bio courte
                </label>
                <input
                  id="bioInput"
                  type="text"
                  maxLength={FIELD_LIMITS.bioMax}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Quelques mots..."
                  className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              <span className="font-label text-xs uppercase text-light-on-surface-variant">
                Bannière &amp; avatar illustré
              </span>
              <div className="flex flex-wrap items-center gap-2.5">
                {FRAME_COLORS.map((c) => (
                  <button
                    key={c.className}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setBannerColor(c.className as BannerColor)}
                    className={`w-8 h-8 rounded-md ${c.className} border-2 border-light-on-background cursor-pointer ${
                      bannerColor === c.className ? "scale-110 ring-2 ring-light-primary" : ""
                    }`}
                  />
                ))}
                <span className="h-6 w-px bg-light-outline-variant mx-1" />
                {ARTWORK_CATALOG.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setAvatarKey(item.key);
                      setPhotoDataUrl("");
                    }}
                    title={item.label}
                    className={`w-9 h-9 rounded-md overflow-hidden border-2 cursor-pointer ${
                      avatarKey === item.key && !photoDataUrl
                        ? "border-light-primary ring-2 ring-pop-yellow"
                        : "border-light-on-background/40"
                    }`}
                  >
                    <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Card 2: Status, Thought Bubble & Music */}
          <div className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6 flex flex-col gap-4">
            <h2 className="font-headline text-lg font-bold">Statut &amp; Bulle de pensée</h2>

            <div className="flex flex-wrap gap-1.5">
              {STATUS_PRESETS.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setMoodTag(st)}
                  className={`px-3 py-1 rounded-sm border text-xs font-label cursor-pointer ${
                    moodTag === st
                      ? "bg-pop-pink text-light-on-background border-light-on-background font-bold"
                      : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                maxLength={FIELD_LIMITS.moodTagMax}
                value={moodTag}
                onChange={(e) => setMoodTag(e.target.value)}
                placeholder="Statut personnalisé"
                className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
              />
              <input
                type="text"
                maxLength={FIELD_LIMITS.thoughtTextMax}
                value={thoughtText}
                onChange={(e) => setThoughtText(e.target.value)}
                placeholder="Ta pensée du moment..."
                className="sm:col-span-2 px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
              />
            </div>

            <div className="flex flex-col gap-2">
              <span className="font-label text-xs uppercase text-light-on-surface-variant">
                Musique dans ta bulle
              </span>
              <div className="flex flex-wrap gap-2">
                {MUSIC_PRESETS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setThoughtMusicPreset(m.id);
                      if (m.id !== "none" && !thoughtMusicTitle.trim()) {
                        setThoughtMusicTitle(m.defaultTitle);
                      }
                    }}
                    className={`px-3 py-1.5 rounded-md border-2 font-label text-xs cursor-pointer ${
                      thoughtMusicPreset === m.id
                        ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                        : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
              {thoughtMusicPreset !== "none" && (
                <input
                  type="text"
                  maxLength={FIELD_LIMITS.thoughtMusicTitleMax}
                  value={thoughtMusicTitle}
                  onChange={(e) => setThoughtMusicTitle(e.target.value)}
                  placeholder="Titre du morceau..."
                  className="w-full px-3.5 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                />
              )}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
