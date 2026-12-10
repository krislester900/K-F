import { MessageSquare, Music, Pause, Phone, Play, Sparkles, Video, X } from "lucide-react";
import { useEffect, useState } from "react";
import { resolveAvatarSrc, STATUS_PRESETS } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import {
  createSalon,
  updateContactThought,
  updateMyThoughtBubble
} from "../services/firestoreService";
import { FIELD_LIMITS } from "../types/models";
import { MUSIC_PRESETS, type ThoughtMusicPreset } from "../utils/musicPlayer";
import {
  extractYoutubeVideoId,
  getYoutubeThumbnailUrl,
  toCanonicalYoutubeUrl
} from "../utils/youtube";
import { YoutubeSongPicker } from "./YoutubeSongPicker";

export function ThoughtBubbleModal() {
  const {
    user,
    profile,
    salons,
    dumps,
    openStoryViewer,
    selectedBubblePerson,
    setSelectedBubblePerson,
    playingMusicId,
    togglePersonMusic,
    setActiveSalonId,
    requestCall,
    setScreen,
    showToast,
    triggerPopSound
  } = useApp();

  const [editing, setEditing] = useState(false);
  const [thoughtText, setThoughtText] = useState("");
  const [moodTag, setMoodTag] = useState("Dispo");
  const [musicPreset, setMusicPreset] = useState<ThoughtMusicPreset>("none");
  const [musicTitle, setMusicTitle] = useState("");
  const [musicUrl, setMusicUrl] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (selectedBubblePerson) {
      setThoughtText(selectedBubblePerson.thoughtText || "");
      setMoodTag(selectedBubblePerson.subtitle || "Dispo");
      setMusicPreset(selectedBubblePerson.thoughtMusicPreset || "none");
      setMusicTitle(selectedBubblePerson.thoughtMusicTitle || "");
      setMusicUrl(selectedBubblePerson.thoughtMusicUrl || "");
      setEditing(false);
    }
  }, [selectedBubblePerson]);

  if (!selectedBubblePerson) return null;

  const playKey = `modal-${selectedBubblePerson.id}`;
  const isPlaying = playingMusicId === playKey;
  const activePresetMeta = MUSIC_PRESETS.find((m) => m.id === selectedBubblePerson.thoughtMusicPreset);
  const activeVideoId =
    selectedBubblePerson.thoughtMusicPreset === "youtube" && selectedBubblePerson.thoughtMusicUrl
      ? extractYoutubeVideoId(selectedBubblePerson.thoughtMusicUrl)
      : null;

  const matchedStoryOwnerId = (() => {
    const personal = dumps.filter((d) => !d.communityId);
    if (selectedBubblePerson.userUid && personal.some((d) => d.ownerId === selectedBubblePerson.userUid)) {
      return selectedBubblePerson.userUid;
    }
    const byName = personal.find(
      (d) => d.authorName.toLowerCase() === selectedBubblePerson.name.toLowerCase()
    );
    return byName?.ownerId || null;
  })();

  const matchedStoryOwnerId = (() => {
    const personal = dumps.filter((d) => !d.communityId);
    if (selectedBubblePerson.userUid && personal.some((d) => d.ownerId === selectedBubblePerson.userUid)) {
      return selectedBubblePerson.userUid;
    }
    const byName = personal.find(
      (d) => d.authorName.toLowerCase() === selectedBubblePerson.name.toLowerCase()
    );
    return byName?.ownerId || null;
  })();

  const handleSave = async () => {
    if (!user || saving) return;
    setSaving(true);
    try {
      let finalUrl = "";
      let finalTitle = musicTitle.trim();

      if (musicPreset === "youtube") {
        const canonical = toCanonicalYoutubeUrl(musicUrl);
        if (!canonical) {
          showToast("Choisis une musique YouTube dans la recherche avant d'enregistrer.");
          setSaving(false);
          return;
        }
        finalUrl = canonical;
        finalTitle = finalTitle || "Son YouTube";
      } else if (musicPreset !== "none") {
        finalTitle =
          finalTitle || MUSIC_PRESETS.find((m) => m.id === musicPreset)?.defaultTitle || "Son Pop";
      } else {
        finalTitle = "";
      }

      if (selectedBubblePerson.isSelf) {
        await updateMyThoughtBubble(user.uid, {
          moodTag,
          thoughtText,
          thoughtMusicTitle: finalTitle,
          thoughtMusicPreset: musicPreset,
          thoughtMusicUrl: finalUrl
        });
        setSelectedBubblePerson({
          ...selectedBubblePerson,
          subtitle: moodTag,
          thoughtText,
          thoughtMusicTitle: finalTitle,
          thoughtMusicPreset: musicPreset,
          thoughtMusicUrl: finalUrl
        });
      } else if (selectedBubblePerson.contactId) {
        await updateContactThought(selectedBubblePerson.contactId, {
          thoughtText,
          thoughtMusicTitle: finalTitle,
          thoughtMusicPreset: musicPreset,
          thoughtMusicUrl: finalUrl
        });
        setSelectedBubblePerson({
          ...selectedBubblePerson,
          thoughtText,
          thoughtMusicTitle: finalTitle,
          thoughtMusicPreset: musicPreset,
          thoughtMusicUrl: finalUrl
        });
      }
      triggerPopSound("sticker");
      setEditing(false);
      showToast("Bulle de pensée mise à jour !");
    } finally {
      setSaving(false);
    }
  };

  const handleOpenChat = async () => {
    if (!user) return;
    if (selectedBubblePerson.salonId) {
      setActiveSalonId(selectedBubblePerson.salonId);
      setSelectedBubblePerson(null);
      setScreen("salon");
      return;
    }
    const existing = salons.find(
      (s) => s.category === "direct" && s.name.toLowerCase() === selectedBubblePerson.name.toLowerCase()
    );
    if (existing) {
      setActiveSalonId(existing.id);
      setSelectedBubblePerson(null);
      setScreen("salon");
      return;
    }
    const newId = await createSalon(user.uid, {
      name: selectedBubblePerson.name,
      statusText: selectedBubblePerson.subtitle || "En ligne",
      category: "direct",
      avatarKey: selectedBubblePerson.avatarKey,
      memberNames: [selectedBubblePerson.name]
    });
    setActiveSalonId(newId);
    setSelectedBubblePerson(null);
    triggerPopSound("send");
    setScreen("salon");
  };

  const handleStartDirectCall = async (mode: "audio" | "video") => {
    const person = selectedBubblePerson;
    setSelectedBubblePerson(null);
    triggerPopSound("tap");
    await requestCall(mode, {
      salonId: person.salonId,
      contactName: person.isSelf ? undefined : person.name,
      avatarKey: person.avatarKey,
      subtitle: person.subtitle
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Profil de ${selectedBubblePerson.name}`}
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => setSelectedBubblePerson(null)}
    >
      <div
        className="max-w-md w-full rounded-t-2xl sm:rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-6 pop-shadow flex flex-col gap-4 max-h-[90dvh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Profile & Close */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {matchedStoryOwnerId ? (
              <button
                type="button"
                onClick={() => {
                  setSelectedBubblePerson(null);
                  openStoryViewer(matchedStoryOwnerId);
                }}
                title="Voir sa story"
                className="p-[2.5px] rounded-full bg-gradient-to-tr from-pop-yellow via-pop-pink to-light-primary shrink-0 cursor-pointer hover:scale-105 transition-transform"
              >
                <img
                  src={resolveAvatarSrc(selectedBubblePerson.avatarKey, selectedBubblePerson.photoDataUrl)}
                  alt={selectedBubblePerson.name}
                  className="w-14 h-14 rounded-full object-cover border-2 border-light-surface-container-lowest dark:border-dark-surface-container-low"
                />
              </button>
            ) : (
              <img
                src={resolveAvatarSrc(selectedBubblePerson.avatarKey, selectedBubblePerson.photoDataUrl)}
                alt={selectedBubblePerson.name}
                className="w-14 h-14 rounded-full object-cover border-2 border-light-on-background shrink-0"
              />
            )}
            <div className="min-w-0">
              <h2 className="font-headline text-xl font-bold truncate">
                {selectedBubblePerson.name}
              </h2>
              <p className="font-label text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {selectedBubblePerson.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            aria-label="Fermer"
            onClick={() => setSelectedBubblePerson(null)}
            className="w-11 h-11 sm:w-9 sm:h-9 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Big Comic Cloud Thought Bubble Display or Editor */}
        {!editing ? (
          <div className="relative pt-2">
            {/* Thought Bubble Cloud Tail Dots */}
            <div className="flex items-center gap-1.5 ml-6 mb-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-pop-yellow border-2 border-light-on-background" />
              <span className="w-3.5 h-3.5 rounded-full bg-pop-yellow border-2 border-light-on-background" />
            </div>

            <div className="relative pt-1.5">
              {/* Comic cloud lobes on top */}
              <span
                aria-hidden="true"
                className="absolute top-0 left-6 w-8 h-8 rounded-full bg-pop-yellow border-2 border-light-on-background"
              />
              <span
                aria-hidden="true"
                className="absolute -top-1 left-16 w-10 h-10 rounded-full bg-pop-yellow border-2 border-light-on-background"
              />
              <span
                aria-hidden="true"
                className="absolute top-0 right-8 w-8 h-8 rounded-full bg-pop-yellow border-2 border-light-on-background"
              />

              <div className="relative z-10 rounded-[26px] p-4 sm:p-5 bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow flex flex-col gap-4">
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 left-5 right-6 h-3 bg-pop-yellow rounded-full pointer-events-none"
                />
                <p className="relative z-10 font-headline text-lg sm:text-2xl font-bold leading-snug text-balance break-words">
                  {selectedBubblePerson.thoughtText || "Aucune pensée partagée pour l'instant."}
                </p>

                {selectedBubblePerson.thoughtMusicPreset !== "none" && activePresetMeta && (
                  <div className="relative z-10 p-3 rounded-xl bg-light-surface-container-lowest border-2 border-light-on-background flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      {activeVideoId ? (
                        <img
                          src={getYoutubeThumbnailUrl(activeVideoId)}
                          alt={selectedBubblePerson.thoughtMusicTitle || "YouTube"}
                          className="w-11 h-9 rounded-md object-cover border-2 border-light-on-background shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-md bg-pop-pink border-2 border-light-on-background flex items-center justify-center shrink-0">
                          <Music className="w-4 h-4" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="font-title text-xs font-bold truncate">
                          {selectedBubblePerson.thoughtMusicTitle || activePresetMeta.defaultTitle}
                        </div>
                        <div className="font-label text-[10px] uppercase text-light-on-surface-variant">
                          {activePresetMeta.id === "youtube"
                            ? "YouTube Audio"
                            : `${activePresetMeta.label} · ${activePresetMeta.bpm} BPM`}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        togglePersonMusic(playKey, selectedBubblePerson.thoughtMusicPreset, {
                          url: selectedBubblePerson.thoughtMusicUrl,
                          title: selectedBubblePerson.thoughtMusicTitle,
                          personName: selectedBubblePerson.name
                        })
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isPlaying ? "Pause" : "Écouter"}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3.5 p-3.5 sm:p-4 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline">
            {selectedBubblePerson.isSelf && (
              <div className="flex flex-col gap-1.5">
                <span className="font-label text-xs uppercase">Statut</span>
                <div className="flex flex-wrap gap-1.5">
                  {STATUS_PRESETS.map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setMoodTag(st)}
                      className={`min-h-[36px] px-2.5 py-1 rounded-sm border text-xs font-label cursor-pointer ${
                        moodTag === st
                          ? "bg-pop-pink text-light-on-background border-light-on-background font-bold"
                          : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant"
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1">
              <label htmlFor="thoughtEditInput" className="font-label text-xs uppercase">
                Pensée ({thoughtText.length}/{FIELD_LIMITS.thoughtTextMax})
              </label>
              <textarea
                id="thoughtEditInput"
                rows={2}
                maxLength={FIELD_LIMITS.thoughtTextMax}
                value={thoughtText}
                onChange={(e) => setThoughtText(e.target.value)}
                placeholder="Ex: En mode café + son au studio..."
                className="w-full px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background text-sm outline-none resize-none"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="font-label text-xs uppercase">Musique dans la bulle</span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {MUSIC_PRESETS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMusicPreset(m.id);
                      if (m.id !== "none" && m.id !== "youtube" && !musicTitle.trim()) {
                        setMusicTitle(m.defaultTitle);
                      }
                    }}
                    className={`min-h-[38px] py-1.5 px-2 rounded-sm border text-xs font-label cursor-pointer truncate ${
                      musicPreset === m.id
                        ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                        : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant"
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {musicPreset === "youtube" && (
              <YoutubeSongPicker
                selectedUrl={musicUrl}
                selectedTitle={musicTitle}
                onSelectTrack={(track) => {
                  setMusicPreset("youtube");
                  setMusicUrl(track.watchUrl);
                  setMusicTitle(track.title);
                }}
                onClearTrack={() => {
                  setMusicUrl("");
                  setMusicTitle("");
                }}
              />
            )}

            {musicPreset !== "none" && musicPreset !== "youtube" && (
              <input
                type="text"
                maxLength={FIELD_LIMITS.thoughtMusicTitleMax}
                value={musicTitle}
                onChange={(e) => setMusicTitle(e.target.value)}
                placeholder="Titre affiché dans la bulle..."
                className="w-full px-3 py-2 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-light-on-background text-sm outline-none"
              />
            )}

            <div className="grid grid-cols-2 sm:flex sm:items-center sm:justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="min-h-[44px] sm:min-h-0 px-3.5 py-2 rounded-md border-2 border-light-on-background text-xs font-label uppercase cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="min-h-[44px] sm:min-h-0 px-4 py-2 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background text-xs font-label uppercase font-semibold cursor-pointer"
              >
                {saving ? "Enregistrement..." : "Enregistrer"}
              </button>
            </div>
          </div>
        )}

        {/* Footer Actions */}
        {!editing && (
          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center justify-between gap-2.5">
            {(selectedBubblePerson.isSelf || selectedBubblePerson.contactId) && (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="col-span-2 sm:flex-1 min-h-[44px] py-2.5 px-3.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-pop-pink hover:text-light-on-background transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>{selectedBubblePerson.isSelf ? "Modifier ma pensée" : "Éditer note"}</span>
              </button>
            )}

            {profile && (
              <>
                <button
                  type="button"
                  aria-label="Appel audio"
                  title="Appel audio"
                  onClick={() => void handleStartDirectCall("audio")}
                  className="min-h-[44px] py-2.5 px-3 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Phone className="w-4 h-4" />
                  <span>Audio</span>
                </button>
                <button
                  type="button"
                  aria-label="Appel vidéo"
                  title="Appel vidéo"
                  onClick={() => void handleStartDirectCall("video")}
                  className="min-h-[44px] py-2.5 px-3 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Video className="w-4 h-4" />
                  <span>Vidéo</span>
                </button>
              </>
            )}

            {matchedStoryOwnerId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBubblePerson(null);
                  openStoryViewer(matchedStoryOwnerId);
                }}
                className="min-h-[44px] py-2.5 px-3 rounded-md bg-light-secondary-container text-light-on-secondary-container border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                <span>Story</span>
              </button>
            )}

            {matchedStoryOwnerId && (
              <button
                type="button"
                onClick={() => {
                  setSelectedBubblePerson(null);
                  openStoryViewer(matchedStoryOwnerId);
                }}
                className="min-h-[44px] py-2.5 px-3 rounded-md bg-light-secondary-container text-light-on-secondary-container border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Play className="w-4 h-4" fill="currentColor" />
                <span>Story</span>
              </button>
            )}

            {!selectedBubblePerson.isSelf && profile && (
              <button
                type="button"
                onClick={() => void handleOpenChat()}
                className="col-span-2 sm:flex-1 min-h-[44px] py-2.5 px-3.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Discuter</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
