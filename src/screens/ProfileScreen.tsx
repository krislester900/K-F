import {
  Camera,
  Check,
  Cloud,
  Music,
  Palette,
  Pause,
  Play,
  Trash2,
  User
} from "lucide-react";
import { useEffect, useState } from "react";
import { YoutubeSongPicker } from "../components/YoutubeSongPicker";
import { ARTWORK_CATALOG, FRAME_COLORS, resolveAvatarSrc, STATUS_PRESETS } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { updateUserProfileAndPhone } from "../services/firestoreService";
import { FIELD_LIMITS, type BannerColor } from "../types/models";
import { compressImageFileToDataUrl } from "../utils/device";
import { MUSIC_PRESETS, type ThoughtMusicPreset } from "../utils/musicPlayer";
import { getYoutubeThumbnailUrl, toCanonicalYoutubeUrl } from "../utils/youtube";

type ProfileTab = "identite" | "bulle" | "visuel";

const PROFILE_TABS: { id: ProfileTab; label: string; icon: typeof User }[] = [
  { id: "identite", label: "Identité", icon: User },
  { id: "bulle", label: "Bulle & Son", icon: Cloud },
  { id: "visuel", label: "Avatar & Style", icon: Palette }
];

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
    openStoryViewer,
    setScreen,
    showToast,
    triggerPopSound
  } = useApp();

  const [activeTab, setActiveTab] = useState<ProfileTab>("identite");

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
  const [thoughtMusicUrl, setThoughtMusicUrl] = useState(profile?.thoughtMusicUrl || "");
  const [customMoodOpen, setCustomMoodOpen] = useState(false);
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
      setThoughtMusicUrl(profile.thoughtMusicUrl || "");
    }
  }, [profile]);

  useEffect(() => {
    if (settings) {
      setPhone(settings.phone);
    }
  }, [settings]);

  const myStories = dumps.filter((d) => d.ownerId === user?.uid && !d.communityId);
  const myStories = dumps.filter((d) => d.ownerId === user?.uid && !d.communityId);
  const myDumpsCount = dumps.filter((d) => d.ownerId === user?.uid).length;
  const myStickersCount = stickers.filter((s) => s.ownerId === user?.uid).length;
  const previewSrc = resolveAvatarSrc(avatarKey, photoDataUrl);
  const playKey = "profile-preview";
  const isPlaying = playingMusicId === playKey;

  const handleAvatarStoryClick = () => {
    if (!user) return;
    if (myStories.length > 0) {
      triggerPopSound("tap");
      openStoryViewer(user.uid);
    } else {
      triggerPopSound("tap");
      showToast("Publie d'abord une story dans Dump & Statuts.");
      setScreen("dump");
    }
  };

  const handleAvatarStoryClick = () => {
    if (!user) return;
    if (myStories.length > 0) {
      triggerPopSound("tap");
      openStoryViewer(user.uid);
    } else {
      triggerPopSound("tap");
      showToast("Publie d'abord une story dans Dump & Statuts.");
      setScreen("dump");
    }
  };

  const handlePhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setPhotoDataUrl(compressed);
      triggerPopSound("sticker");
      showToast("Photo prête — clique sur Sauvegarder.");
    } catch {
      showToast("Format image non supporté.");
    }
  };

  const handleSave = async () => {
    if (!user || saving) return;
    setSaving(true);
    try {
      let resolvedUrl = "";
      let resolvedMusicTitle = thoughtMusicTitle.trim();

      if (thoughtMusicPreset === "youtube") {
        const canonical = toCanonicalYoutubeUrl(thoughtMusicUrl);
        if (!canonical) {
          showToast("Recherche et choisis une musique YouTube avant de sauvegarder.");
          setActiveTab("bulle");
          setSaving(false);
          return;
        }
        resolvedUrl = canonical;
        resolvedMusicTitle = resolvedMusicTitle || "Son YouTube";
      } else if (thoughtMusicPreset !== "none") {
        resolvedMusicTitle =
          resolvedMusicTitle ||
          MUSIC_PRESETS.find((m) => m.id === thoughtMusicPreset)?.defaultTitle ||
          "";
      } else {
        resolvedMusicTitle = "";
      }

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
        thoughtMusicUrl: resolvedUrl,
        phone
      });
      triggerPopSound("sticker");
      showToast("Profil sauvegardé !");
    } finally {
      setSaving(false);
    }
  };

  const canonicalPreviewUrl = thoughtMusicPreset === "youtube" ? toCanonicalYoutubeUrl(thoughtMusicUrl) : "";
  const previewVideoId = canonicalPreviewUrl ? canonicalPreviewUrl.split("v=")[1] : "";

  return (
    <main className="flex-1 p-3.5 sm:p-5 md:p-8 max-w-5xl w-full mx-auto flex flex-col gap-5">
      <header className="flex items-center justify-between gap-3 pb-3 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Profil</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {moodTag || "Dispo"} · {handle || "@membre"}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-2 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm hover:-translate-y-0.5 disabled:opacity-60 transition-all cursor-pointer shrink-0"
        >
          <Check className="w-4 h-4" />
          <span className="font-label text-xs uppercase font-bold">
            {saving ? "..." : "Sauvegarder"}
          </span>
        </button>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Compact Identity Preview Card */}
        <section
          aria-label="Aperçu"
          className="lg:col-span-5 rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow overflow-hidden flex flex-col"
        >
          <div className={`h-20 w-full ${bannerColor} border-b-2 border-light-on-background relative`}>
            {moodTag && (
              <span className="absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-[11px] uppercase font-bold">
                {moodTag}
              </span>
            )}
          </div>

          <div className="px-5 pb-5 -mt-12 flex flex-col items-center text-center gap-3">
            <div className="relative">
              <button
                type="button"
                onClick={handleAvatarStoryClick}
                aria-label={myStories.length > 0 ? "Regarder ma story en plein écran" : "Ajouter une story"}
                title={myStories.length > 0 ? "Cliquer pour regarder ta story" : "Publier une story"}
                className={`rounded-full cursor-pointer transition-transform hover:scale-105 ${
                  myStories.length > 0
                    ? "p-[3.5px] bg-gradient-to-tr from-pop-yellow via-pop-pink to-light-primary pop-shadow-sm"
                    : "p-[3px] bg-light-on-background dark:bg-dark-outline"
                }`}
              >
                <div className="w-22 h-22 rounded-full border-2 border-light-surface-container-lowest dark:border-dark-surface-container-low bg-light-surface-container-lowest overflow-hidden">
                  <img src={previewSrc} alt={displayName || "Profil"} className="w-full h-full object-cover" />
                </div>
              </button>
              <label
                title="Changer ma photo"
                onClick={(e) => e.stopPropagation()}
                className="absolute bottom-0 right-0 w-8 h-8 rounded-full bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center cursor-pointer hover:scale-105 transition-transform"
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

            {myStories.length > 0 && (
              <button
                type="button"
                onClick={handleAvatarStoryClick}
                className="px-3 py-1 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-[10px] uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer hover:-translate-y-0.5 transition-transform"
              >
                <Play className="w-3 h-3" fill="currentColor" />
                <span>Voir ma story ({myStories.length})</span>
              </button>
            )}

            <div className="flex flex-col gap-0.5 max-w-full">
              <h2 className="font-headline text-xl font-bold truncate">{displayName || "Mon pseudo"}</h2>
              <span className="font-label text-xs text-light-tertiary dark:text-dark-tertiary truncate">
                {handle || "@membre"}
              </span>
              {bio && (
                <p className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant mt-1 line-clamp-2">
                  {bio}
                </p>
              )}
            </div>

            {/* Live Comic Cloud Thought Preview */}
            {(thoughtText.trim() || thoughtMusicPreset !== "none") && (
              <div className="w-full text-left pt-1">
                <div className="flex items-center gap-1 ml-4 mb-1">
                  <span className="w-2 h-2 rounded-full bg-pop-yellow border border-light-on-background" />
                  <span className="w-3 h-3 rounded-full bg-pop-yellow border border-light-on-background" />
                </div>
                <div className="relative pt-1">
                  <span
                    aria-hidden="true"
                    className="absolute top-0 left-5 w-6 h-6 rounded-full bg-pop-yellow border-2 border-light-on-background"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute -top-0.5 right-7 w-7 h-7 rounded-full bg-pop-yellow border-2 border-light-on-background"
                  />
                  <div className="relative z-10 p-3.5 rounded-[22px] bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm flex flex-col gap-2">
                    <span
                      aria-hidden="true"
                      className="absolute -top-0.5 left-4 right-5 h-2.5 bg-pop-yellow rounded-full pointer-events-none"
                    />
                    {thoughtText.trim() && (
                      <p className="relative z-10 font-headline text-sm font-bold leading-snug break-words">
                        {thoughtText}
                      </p>
                    )}
                    {thoughtMusicPreset !== "none" && (
                      <div className="relative z-10 flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-light-on-background">
                        <div className="flex items-center gap-2 min-w-0">
                          {previewVideoId ? (
                            <img
                              src={getYoutubeThumbnailUrl(previewVideoId)}
                              alt="YouTube"
                              className="w-8 h-6 rounded-xs object-cover border border-light-on-background shrink-0"
                            />
                          ) : (
                            <Music className="w-4 h-4 shrink-0" />
                          )}
                          <span className="font-title text-xs font-bold truncate">
                            {thoughtMusicTitle ||
                              MUSIC_PRESETS.find((m) => m.id === thoughtMusicPreset)?.defaultTitle}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            togglePersonMusic(playKey, thoughtMusicPreset, {
                              url: canonicalPreviewUrl,
                              title: thoughtMusicTitle,
                              personName: displayName
                            })
                          }
                          className="p-1.5 rounded-sm bg-light-primary text-light-on-primary border border-light-on-background cursor-pointer shrink-0"
                        >
                          {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            <div className="w-full grid grid-cols-4 gap-2 pt-3 border-t border-light-outline-variant/60 dark:border-dark-outline-variant">
              <div className="flex flex-col items-center">
                <span className="font-headline text-base font-bold tabular-nums">{salons.length}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Salons</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-headline text-base font-bold tabular-nums">{contacts.length}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Amis</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-headline text-base font-bold tabular-nums">{myDumpsCount}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Dumps</span>
              </div>
              <div className="flex flex-col items-center">
                <span className="font-headline text-base font-bold tabular-nums">{myStickersCount}</span>
                <span className="font-label text-[10px] uppercase text-light-on-surface-variant">Stickers</span>
              </div>
            </div>
          </div>
        </section>

        {/* Right Interactive Tabbed Editor */}
        <section aria-label="Modifier mon profil" className="lg:col-span-7 flex flex-col gap-3.5">
          {/* Interactive Tab Bar */}
          <div role="tablist" aria-label="Options du profil" className="grid grid-cols-3 gap-2">
            {PROFILE_TABS.map((tab) => {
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
                  className={`min-h-[44px] px-2.5 py-2 rounded-lg border-2 flex items-center justify-center gap-1.5 font-label text-xs uppercase font-bold transition-all cursor-pointer ${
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

          {/* Tab 1: Identité */}
          {activeTab === "identite" && (
            <div className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="displayNameInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Nom
                  </label>
                  <input
                    id="displayNameInput"
                    type="text"
                    maxLength={FIELD_LIMITS.displayNameMax}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="handleInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Pseudo
                  </label>
                  <input
                    id="handleInput"
                    type="text"
                    maxLength={FIELD_LIMITS.handleMax}
                    value={handle}
                    onChange={(e) => setHandle(e.target.value)}
                    className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="phoneInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Téléphone
                  </label>
                  <input
                    id="phoneInput"
                    type="tel"
                    maxLength={FIELD_LIMITS.phoneMax}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+33 6 ..."
                    className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="bioInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Bio
                  </label>
                  <input
                    id="bioInput"
                    type="text"
                    maxLength={FIELD_LIMITS.bioMax}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="En deux mots..."
                    className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Bulle & Son */}
          {activeTab === "bulle" && (
            <div className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-[11px] uppercase text-light-on-surface-variant">Statut</span>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_PRESETS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setMoodTag(st);
                        setCustomMoodOpen(false);
                      }}
                      className={`min-h-[36px] px-2.5 py-1 rounded-sm border text-xs font-label cursor-pointer ${
                        moodTag === st && !customMoodOpen
                          ? "bg-pop-pink text-light-on-background border-light-on-background font-bold"
                          : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setCustomMoodOpen((v) => !v)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-sm border text-xs font-label cursor-pointer ${
                      customMoodOpen || !(STATUS_PRESETS as readonly string[]).includes(moodTag)
                        ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                        : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                    }`}
                  >
                    + Perso
                  </button>
                </div>

                {(customMoodOpen || !(STATUS_PRESETS as readonly string[]).includes(moodTag)) && (
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.moodTagMax}
                    value={moodTag}
                    onChange={(e) => setMoodTag(e.target.value)}
                    placeholder="Ton statut perso..."
                    className="mt-1 px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                )}
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="thoughtTextInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                  Pensée dans le nuage
                </label>
                <input
                  id="thoughtTextInput"
                  type="text"
                  maxLength={FIELD_LIMITS.thoughtTextMax}
                  value={thoughtText}
                  onChange={(e) => setThoughtText(e.target.value)}
                  placeholder="Ex: En mode café + son au studio..."
                  className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                />
              </div>

              <div className="flex flex-col gap-2 pt-1 border-t border-light-outline-variant/50">
                <span className="font-label text-[11px] uppercase text-light-on-surface-variant">
                  Musique de ta bulle
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {MUSIC_PRESETS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setThoughtMusicPreset(m.id);
                        if (m.id !== "none" && m.id !== "youtube" && !thoughtMusicTitle.trim()) {
                          setThoughtMusicTitle(m.defaultTitle);
                        }
                      }}
                      className={`min-h-[38px] px-2.5 py-1.5 rounded-md border-2 font-label text-xs truncate cursor-pointer ${
                        thoughtMusicPreset === m.id
                          ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                          : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {thoughtMusicPreset === "youtube" && (
                  <YoutubeSongPicker
                    selectedUrl={thoughtMusicUrl}
                    selectedTitle={thoughtMusicTitle}
                    onSelectTrack={(track) => {
                      setThoughtMusicPreset("youtube");
                      setThoughtMusicUrl(track.watchUrl);
                      setThoughtMusicTitle(track.title);
                    }}
                    onClearTrack={() => {
                      setThoughtMusicUrl("");
                      setThoughtMusicTitle("");
                    }}
                  />
                )}

                {thoughtMusicPreset !== "none" && thoughtMusicPreset !== "youtube" && (
                  <input
                    type="text"
                    maxLength={FIELD_LIMITS.thoughtMusicTitleMax}
                    value={thoughtMusicTitle}
                    onChange={(e) => setThoughtMusicTitle(e.target.value)}
                    placeholder="Titre affiché..."
                    className="w-full px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Avatar & Bannière */}
          {activeTab === "visuel" && (
            <div className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-5 pop-shadow-sm flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-label text-[11px] uppercase text-light-on-surface-variant">Photo perso</span>
                <div className="flex items-center gap-2">
                  <label className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer">
                    <Camera className="w-3.5 h-3.5" />
                    <span>Importer</span>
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
                      className="min-h-[40px] inline-flex items-center gap-1 px-3 py-1.5 rounded-md border-2 border-light-error text-light-error font-label text-xs uppercase cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Retirer</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant/50">
                <span className="font-label text-[11px] uppercase text-light-on-surface-variant">Couleur bannière</span>
                <div className="flex flex-wrap items-center gap-2.5">
                  {FRAME_COLORS.map((c) => (
                    <button
                      key={c.className}
                      type="button"
                      aria-label={c.label}
                      onClick={() => setBannerColor(c.className as BannerColor)}
                      className={`w-10 h-10 rounded-md ${c.className} border-2 border-light-on-background cursor-pointer transition-transform ${
                        bannerColor === c.className ? "scale-110 ring-2 ring-light-primary" : ""
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant/50">
                <span className="font-label text-[11px] uppercase text-light-on-surface-variant">Avatars</span>
                <div className="grid grid-cols-5 sm:grid-cols-9 gap-2">
                  {ARTWORK_CATALOG.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setAvatarKey(item.key);
                        setPhotoDataUrl("");
                      }}
                      title={item.label}
                      className={`aspect-square rounded-md overflow-hidden border-2 cursor-pointer ${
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
          )}
        </section>
      </div>
    </main>
  );
}
