import {
  ArrowLeft,
  Camera,
  Film,
  Music,
  Pause,
  Play,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  X,
  Zap
} from "lucide-react";
import { useState } from "react";
import { YoutubeSongPicker } from "../components/YoutubeSongPicker";
import { FRAME_COLORS, resolveAvatarSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { createDump, deleteDump, toggleDumpLike } from "../services/firestoreService";
import { FIELD_LIMITS, type DumpKind } from "../types/models";
import { compressImageFileToDataUrl } from "../utils/device";
import {
  formatBytesMo,
  inspectVideoFile,
  prepareVideoForStatus,
  VIDEO_QUOTA_BYTES,
  type VideoCompressionResult,
  type VideoInspectResult
} from "../utils/videoCompressor";
import { extractYoutubeVideoId, getYoutubeThumbnailUrl } from "../utils/youtube";

const PERSONA_STATUS_OPTIONS: {
  id: DumpKind;
  menuLabel: string;
  hint: string;
  accentClass: string;
  offsetClass: string;
  icon: typeof StickyNote;
}[] = [
  {
    id: "note",
    menuLabel: "NOTE",
    hint: "Poster un texte ou une idée rapide",
    accentClass: "bg-pop-yellow",
    offsetClass: "ml-0",
    icon: StickyNote
  },
  {
    id: "photo",
    menuLabel: "PHOTO",
    hint: "Partager une image avec légende",
    accentClass: "bg-pop-pink",
    offsetClass: "ml-4 sm:ml-6",
    icon: Camera
  },
  {
    id: "video",
    menuLabel: "VIDÉO",
    hint: "Clip court (qualité auto-adaptée sous 5 Mo)",
    accentClass: "bg-pop-yellow",
    offsetClass: "ml-8 sm:ml-12",
    icon: Film
  },
  {
    id: "mood",
    menuLabel: "HUMEUR",
    hint: "Partager ta vibe du moment",
    accentClass: "bg-pop-pink",
    offsetClass: "ml-5 sm:ml-8",
    icon: Sparkles
  },
  {
    id: "track",
    menuLabel: "MUSIQUE",
    hint: "Chercher un son YouTube par nom de chanson",
    accentClass: "bg-pop-yellow",
    offsetClass: "ml-10 sm:ml-14",
    icon: Music
  }
];

export function DumpScreen() {
  const {
    user,
    profile,
    settings,
    dumps,
    likedDumpIds,
    setLikedDumpIds,
    peopleBubbles,
    setSelectedBubblePerson,
    playingMusicId,
    togglePersonMusic,
    sendAppNotification,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  // Persona animated status launcher states
  const [launcherStep, setLauncherStep] = useState<"closed" | "menu" | "compose">("closed");
  const [hoveredOption, setHoveredOption] = useState<DumpKind>("note");
  const [kind, setKind] = useState<DumpKind>("note");

  // Composer fields (focused on active `kind`)
  const [text, setText] = useState("");
  const [mediaKey, setMediaKey] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [accentClass, setAccentClass] = useState("bg-pop-yellow");
  const [selectedSongUrl, setSelectedSongUrl] = useState("");
  const [selectedSongTitle, setSelectedSongTitle] = useState("");
  const [posting, setPosting] = useState(false);

  // Video status upload & 5 Mo quota + quality reduction state
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [videoInspect, setVideoInspect] = useState<VideoInspectResult | null>(null);
  const [preparedVideo, setPreparedVideo] = useState<VideoCompressionResult | null>(null);
  const [compressingVideo, setCompressingVideo] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState(0);

  const activePersonaHint =
    PERSONA_STATUS_OPTIONS.find((opt) => opt.id === hoveredOption)?.hint ||
    "Choisis un type de statut";

  const resetComposer = () => {
    setText("");
    setMediaKey("");
    setPhotoDataUrl("");
    setSelectedSongUrl("");
    setSelectedSongTitle("");
    setSelectedVideoFile(null);
    setVideoInspect(null);
    setPreparedVideo(null);
    setCompressionProgress(0);
  };

  const openPersonaMenu = () => {
    triggerPopSound("tap");
    setHoveredOption("note");
    setLauncherStep("menu");
  };

  const closeLauncher = () => {
    setLauncherStep("closed");
    resetComposer();
  };

  const selectPersonaKind = (chosen: DumpKind) => {
    triggerPopSound("sticker");
    resetComposer();
    setKind(chosen);
    setAccentClass(chosen === "photo" || chosen === "mood" ? "bg-pop-pink" : "bg-pop-yellow");
    setLauncherStep("compose");
  };

  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      triggerPopSound("sticker");
      showToast("Photo prête pour ton statut !");
    } catch {
      showToast("Image non reconnue ou trop lourde.");
    }
  };

  const handleReduceVideoQuality = async (fileToCompress?: File) => {
    const file = fileToCompress || selectedVideoFile;
    if (!file || compressingVideo) return;
    setCompressingVideo(true);
    setCompressionProgress(5);
    try {
      const result = await prepareVideoForStatus(file, (pct) => setCompressionProgress(pct));
      setPreparedVideo(result);
      triggerPopSound("sticker");
      showToast(`Vidéo optimisée : ${result.qualityNote}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Impossible de compresser cette vidéo.";
      showToast(msg);
    } finally {
      setCompressingVideo(false);
    }
  };

  const handleVideoSelect = async (file: File | undefined) => {
    if (!file) return;
    setPreparedVideo(null);
    setSelectedVideoFile(file);
    try {
      const info = await inspectVideoFile(file);
      setVideoInspect(info);
      if (info.exceedsQuota) {
        showToast(
          `Vidéo de ${formatBytesMo(file.size)} (> quota 5 Mo) — clique pour réduire la qualité.`
        );
      } else if (!info.needsCompressionForCloud) {
        await handleReduceVideoQuality(file);
      } else {
        showToast("Vidéo prête à être optimisée pour le statut.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Format vidéo non pris en charge.";
      showToast(msg);
      setSelectedVideoFile(null);
      setVideoInspect(null);
    }
  };

  const handlePublish = async () => {
    if (!user || !profile || posting) return;

    let videoResult = preparedVideo;
    if (kind === "video" && selectedVideoFile && !videoResult) {
      if (compressingVideo) return;
      setCompressingVideo(true);
      setCompressionProgress(5);
      try {
        videoResult = await prepareVideoForStatus(selectedVideoFile, (pct) =>
          setCompressionProgress(pct)
        );
        setPreparedVideo(videoResult);
      } catch (err) {
        const msg = err instanceof Error ? err.message : "Réduction qualité impossible.";
        showToast(msg);
        setCompressingVideo(false);
        return;
      } finally {
        setCompressingVideo(false);
      }
    }

    const canPublishText = Boolean(text.trim());
    const canPublishPhoto = kind === "photo" && Boolean(photoDataUrl);
    const canPublishVideo = kind === "video" && Boolean(videoResult?.videoDataUrl);
    const canPublishTrack = kind === "track" && Boolean(mediaKey);
    if (!canPublishText && !canPublishPhoto && !canPublishVideo && !canPublishTrack) return;

    setPosting(true);
    try {
      const finalText =
        text.trim() ||
        (kind === "track"
          ? selectedSongTitle || "Son YouTube"
          : kind === "video"
            ? "Statut vidéo"
            : kind === "photo"
              ? "Statut photo"
              : "Statut");

      await createDump(user.uid, profile, {
        kind,
        text: finalText,
        mediaKey,
        videoDataUrl: videoResult?.videoDataUrl || "",
        posterDataUrl: photoDataUrl || videoResult?.posterDataUrl || "",
        videoMeta: videoResult?.qualityNote || "",
        accentClass
      });

      closeLauncher();
      triggerPopSound("send");
      if (settings?.dumpNotifs ?? true) {
        showToast("Statut publié !");
        sendAppNotification(`${profile.displayName} · Dump`, finalText, false);
      }
    } finally {
      setPosting(false);
    }
  };

  const handleToggleLike = async (dumpId: string) => {
    if (!user) return;
    const currentlyLiked = likedDumpIds.has(dumpId);
    setLikedDumpIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(dumpId);
      else next.add(dumpId);
      return next;
    });
    triggerPopSound("like");
    await toggleDumpLike(user.uid, dumpId, currentlyLiked);
  };

  const handleDelete = async (dumpId: string) => {
    await deleteDump(dumpId);
    triggerPopSound("tap");
    showToast("Statut supprimé.");
  };

  const canSubmit =
    !posting &&
    !compressingVideo &&
    (Boolean(text.trim()) ||
      (kind === "photo" && Boolean(photoDataUrl)) ||
      (kind === "video" && (Boolean(preparedVideo) || Boolean(selectedVideoFile))) ||
      (kind === "track" && Boolean(mediaKey)));

  const activeKindMeta = PERSONA_STATUS_OPTIONS.find((o) => o.id === kind) || PERSONA_STATUS_OPTIONS[0];

  return (
    <main className="flex-1 p-3.5 sm:p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-4 sm:gap-5">
      {/* Clean Header + Single Primary CTA */}
      <header className="flex items-center justify-between gap-3 pb-3 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div className="min-w-0">
          <h1 className="font-headline text-2xl md:text-3xl font-bold truncate">Dump &amp; Statuts</h1>
          <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
            Quota vidéo {formatBytesMo(VIDEO_QUOTA_BYTES)} · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <button
          type="button"
          onClick={openPersonaMenu}
          className="min-h-[44px] px-4 sm:px-5 py-2 -skew-x-6 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm hover:-translate-y-0.5 active:translate-y-0 transition-transform inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 skew-x-6 shrink-0 stroke-[2.75]" />
          <span className="skew-x-6 font-label text-xs uppercase font-bold whitespace-nowrap">
            Ajouter statut
          </span>
        </button>
      </header>

      {/* People Bubbles Strip */}
      {peopleBubbles.length > 0 && (
        <section
          aria-label="Statuts et bulles actives"
          className="flex items-center gap-3.5 overflow-x-auto pb-1"
        >
          {peopleBubbles.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => setSelectedBubblePerson(person)}
              className="shrink-0 flex flex-col items-center gap-1 cursor-pointer group"
            >
              <div
                className={`w-14 h-14 rounded-xl border-2 overflow-hidden transition-transform group-hover:-translate-y-0.5 ${
                  person.isSelf
                    ? "border-light-primary ring-2 ring-pop-pink"
                    : "border-light-on-background dark:border-dark-outline"
                }`}
              >
                <img
                  src={resolveAvatarSrc(person.avatarKey, person.photoDataUrl)}
                  alt={person.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <span className="font-label text-[11px] truncate max-w-[70px]">
                {person.isSelf ? "Moi" : person.name.split(/\s+/)[0]}
              </span>
            </button>
          ))}
        </section>
      )}

      {/* Feed Grid (Directly Visible Above the Fold) */}
      {dumps.length === 0 ? (
        <div className="rounded-xl p-8 sm:p-10 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-3.5">
          <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Aucun statut publié pour le moment.
          </p>
          <button
            type="button"
            onClick={openPersonaMenu}
            className="min-h-[44px] px-5 py-2 -skew-x-6 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold cursor-pointer"
          >
            <span className="inline-block skew-x-6">Publier un premier statut</span>
          </button>
        </div>
      ) : (
        <section aria-label="Flux des statuts" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {dumps.map((d) => {
            const isLiked = likedDumpIds.has(d.id);
            const dateStr = d.createdAt?.toDate
              ? d.createdAt.toDate().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
              : "À l'instant";
            const ytVideoId =
              d.kind === "track" && d.mediaKey.startsWith("yt:")
                ? extractYoutubeVideoId(d.mediaKey.slice(3))
                : null;
            const dumpPlayKey = `dump-${d.id}`;
            const isTrackPlaying = playingMusicId === dumpPlayKey;

            return (
              <article
                key={d.id}
                className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div
                  className={`px-4 py-2.5 ${d.accentClass} text-light-on-background border-b-2 border-light-on-background flex items-center justify-between gap-2`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={resolveAvatarSrc(d.authorAvatarKey)}
                      alt={d.authorName}
                      className="w-7 h-7 rounded-sm object-cover border border-light-on-background shrink-0"
                    />
                    <span className="font-title font-bold text-xs truncate">{d.authorName}</span>
                  </div>
                  <span className="font-label text-[10px] uppercase font-semibold shrink-0 tabular-nums">
                    {d.kind === "track" ? "musique" : d.kind} · {dateStr}
                  </span>
                </div>

                {d.videoDataUrl ? (
                  <div className="w-full border-b-2 border-light-on-background bg-black">
                    <video
                      src={d.videoDataUrl}
                      poster={d.posterDataUrl || undefined}
                      controls
                      playsInline
                      className="w-full h-48 object-cover"
                    />
                    {d.videoMeta && (
                      <div className="px-3 py-1 bg-light-surface-container-low dark:bg-dark-surface-container text-[10px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                        {d.videoMeta}
                      </div>
                    )}
                  </div>
                ) : d.posterDataUrl ? (
                  <div className="w-full h-44 border-b-2 border-light-on-background overflow-hidden">
                    <img
                      src={d.posterDataUrl}
                      alt={d.text}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : ytVideoId ? (
                  <div className="p-3 bg-light-surface-container-low dark:bg-dark-surface-container border-b-2 border-light-on-background flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={getYoutubeThumbnailUrl(ytVideoId)}
                        alt={d.text}
                        className="w-14 h-11 rounded-md object-cover border-2 border-light-on-background shrink-0"
                      />
                      <div className="min-w-0">
                        <span className="font-label text-[10px] uppercase text-light-primary dark:text-dark-primary font-bold">
                          YouTube Audio
                        </span>
                        <p className="font-title text-xs font-bold truncate">{d.text}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        togglePersonMusic(dumpPlayKey, "youtube", {
                          url: `https://www.youtube.com/watch?v=${ytVideoId}`,
                          title: d.text,
                          personName: d.authorName
                        })
                      }
                      className="min-h-[40px] px-3 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      {isTrackPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      <span>{isTrackPlaying ? "Pause" : "Écouter"}</span>
                    </button>
                  </div>
                ) : d.mediaKey ? (
                  <div className="w-full h-44 border-b-2 border-light-on-background overflow-hidden">
                    <img
                      src={resolveAvatarSrc(d.mediaKey)}
                      alt={d.text}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : null}

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <p className="font-body text-sm leading-relaxed break-words">{d.text}</p>

                  <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant/50">
                    <button
                      type="button"
                      onClick={() => void handleToggleLike(d.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-sm border-2 font-label text-xs font-semibold tabular-nums cursor-pointer ${
                        isLiked
                          ? "bg-pop-yellow text-light-on-background border-light-on-background"
                          : "border-light-outline-variant"
                      }`}
                    >
                      <Zap className="w-3.5 h-3.5" fill={isLiked ? "currentColor" : "none"} />
                      <span>{d.likesCount}</span>
                    </button>

                    {d.ownerId === user?.uid && (
                      <button
                        type="button"
                        aria-label="Supprimer"
                        onClick={() => void handleDelete(d.id)}
                        className="p-1.5 rounded-sm text-light-error hover:bg-light-error-container cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </section>
      )}

      {/* Persona-Style Animated Status Selector & Focused Composer */}
      {launcherStep !== "closed" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ajouter un statut"
          onClick={closeLauncher}
          className="fixed inset-0 z-50 bg-gradient-to-br from-[#1b0f0c]/92 via-[#2b1521]/90 to-[#120b16]/95 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-8 persona-backdrop-in overflow-y-auto"
        >
          {launcherStep === "menu" ? (
            <div
              className="flex-1 flex flex-col justify-between max-w-2xl w-full mx-auto py-4"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Top close */}
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-2 -skew-x-12 px-3 py-1 bg-white text-light-on-background border-2 border-light-on-background">
                  <span className="skew-x-12 font-label text-[11px] uppercase font-bold">
                    Nouveau statut
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Fermer le menu"
                  onClick={closeLauncher}
                  className="min-w-[44px] min-h-[44px] -skew-x-6 rounded-sm bg-light-surface-container-lowest text-light-on-background border-2 border-light-on-background flex items-center justify-center hover:bg-pop-yellow cursor-pointer"
                >
                  <X className="w-5 h-5 skew-x-6" />
                </button>
              </div>

              {/* Staggered Persona Slanted Option Stack */}
              <div className="my-auto py-6 flex flex-col items-start gap-2.5 sm:gap-3 pl-2 sm:pl-10">
                {PERSONA_STATUS_OPTIONS.map((opt, idx) => {
                  const Icon = opt.icon;
                  const isFocused = hoveredOption === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onMouseEnter={() => setHoveredOption(opt.id)}
                      onFocus={() => setHoveredOption(opt.id)}
                      onClick={() => selectPersonaKind(opt.id)}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className={`persona-item-in group relative flex items-center gap-3 px-5 sm:px-7 py-2.5 sm:py-3 transition-transform duration-150 cursor-pointer ${
                        opt.offsetClass
                      } ${
                        isFocused
                          ? `${opt.accentClass} text-light-on-background border-2 border-light-on-background pop-shadow scale-105 translate-x-2`
                          : "text-white/90 hover:text-white border-2 border-transparent hover:scale-105"
                      }`}
                    >
                      <Icon className="w-5 h-5 sm:w-6 sm:h-6 shrink-0 stroke-[2.5]" />
                      <span className="font-headline text-2xl sm:text-4xl font-extrabold tracking-tight leading-none uppercase">
                        {opt.menuLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Persona Command Hint Bar */}
              <div className="flex items-end justify-between gap-4 border-t border-white/25 pt-3 text-white">
                <div className="min-w-0">
                  <p className="font-headline text-sm sm:text-base font-bold text-pop-yellow truncate">
                    {activePersonaHint}
                  </p>
                  <p className="font-label text-[10px] uppercase text-white/70">
                    Touche une option pour créer
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeLauncher}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-sm border border-white/50 font-label text-xs uppercase text-white hover:bg-white hover:text-light-on-background transition-colors shrink-0 cursor-pointer"
                >
                  Fermer
                </button>
              </div>
            </div>
          ) : (
            /* Focused Step 2 Composer for ONLY the chosen option */
            <div
              onClick={(e) => e.stopPropagation()}
              className="persona-composer-in m-auto max-w-lg w-full rounded-xl border-2 border-light-on-background bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-background dark:text-dark-on-background p-4 sm:p-6 pop-shadow flex flex-col gap-4"
            >
              {/* Focused Header */}
              <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-light-on-background dark:border-dark-outline-variant">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="Retour aux options"
                    onClick={() => {
                      resetComposer();
                      setLauncherStep("menu");
                    }}
                    className="min-w-[40px] min-h-[40px] rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <span
                    className={`px-3 py-1 -skew-x-6 rounded-sm ${activeKindMeta.accentClass} text-light-on-background border-2 border-light-on-background font-headline text-sm font-extrabold uppercase`}
                  >
                    <span className="inline-block skew-x-6">{activeKindMeta.menuLabel}</span>
                  </span>
                </div>

                <button
                  type="button"
                  aria-label="Fermer"
                  onClick={closeLauncher}
                  className="min-w-[40px] min-h-[40px] rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* PHOTO MODE */}
              {kind === "photo" && (
                <div className="flex flex-col gap-3">
                  {photoDataUrl ? (
                    <div className="relative rounded-lg overflow-hidden border-2 border-light-on-background">
                      <img
                        src={photoDataUrl}
                        alt="Aperçu"
                        className="w-full max-h-56 object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setPhotoDataUrl("")}
                        className="absolute top-2 right-2 px-2.5 py-1 rounded-sm bg-light-surface-container-lowest text-light-error border-2 border-light-on-background font-label text-[11px] uppercase font-bold cursor-pointer"
                      >
                        Changer
                      </button>
                    </div>
                  ) : (
                    <label className="min-h-[120px] rounded-lg border-2 border-dashed border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col items-center justify-center gap-2 p-4 cursor-pointer hover:bg-pop-yellow/25 transition-colors">
                      <Camera className="w-7 h-7 text-light-primary dark:text-dark-primary" />
                      <span className="font-label text-xs uppercase font-bold">
                        Choisir une photo
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handlePhotoSelect(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  )}
                </div>
              )}

              {/* VIDEO MODE */}
              {kind === "video" && (
                <div className="flex flex-col gap-3">
                  {!selectedVideoFile && !preparedVideo ? (
                    <label className="min-h-[120px] rounded-lg border-2 border-dashed border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col items-center justify-center gap-2 p-4 text-center cursor-pointer hover:bg-pop-yellow/25 transition-colors">
                      <Film className="w-7 h-7 text-light-primary dark:text-dark-primary" />
                      <span className="font-label text-xs uppercase font-bold">
                        Importer une vidéo (5 Mo max)
                      </span>
                      <span className="font-body text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        Qualité ajustée automatiquement si le fichier dépasse 5 Mo
                      </span>
                      <input
                        type="file"
                        accept="video/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleVideoSelect(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  ) : (
                    <div className="p-3 rounded-lg border-2 border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-title text-xs font-bold truncate">
                            {selectedVideoFile?.name || "Vidéo prête"}
                          </div>
                          <div className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                            {videoInspect?.exceedsQuota
                              ? `${formatBytesMo(videoInspect.sizeBytes)} (> 5 Mo)`
                              : videoInspect
                                ? `${formatBytesMo(videoInspect.sizeBytes)} · ${videoInspect.durationSec}s`
                                : "Prête"}
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={resetComposer}
                          className="px-2.5 py-1 rounded-sm border border-light-error text-light-error font-label text-[11px] uppercase cursor-pointer shrink-0"
                        >
                          Retirer
                        </button>
                      </div>

                      {!preparedVideo && selectedVideoFile && (
                        <button
                          type="button"
                          disabled={compressingVideo}
                          onClick={() => void handleReduceVideoQuality()}
                          className="min-h-[42px] w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-60 cursor-pointer"
                        >
                          <Upload className="w-4 h-4" />
                          <span>
                            {compressingVideo
                              ? `Réduction ${compressionProgress}%`
                              : videoInspect?.exceedsQuota
                                ? "Réduire la qualité et préparer"
                                : "Optimiser la vidéo"}
                          </span>
                        </button>
                      )}

                      {compressingVideo && (
                        <div className="w-full h-2.5 rounded-sm bg-light-surface-container-high border border-light-on-background overflow-hidden">
                          <div
                            className="h-full bg-pop-pink transition-all duration-150"
                            style={{ width: `${compressionProgress}%` }}
                          />
                        </div>
                      )}

                      {preparedVideo && (
                        <div className="flex flex-col gap-2">
                          <video
                            src={preparedVideo.videoDataUrl}
                            poster={preparedVideo.posterDataUrl || undefined}
                            controls
                            playsInline
                            className="w-full h-44 rounded-md object-cover border-2 border-light-on-background bg-black"
                          />
                          <span className="font-label text-[11px] font-bold text-light-secondary dark:text-dark-secondary">
                            {preparedVideo.qualityNote}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* MUSIC MODE (Type song name directly!) */}
              {kind === "track" && (
                <YoutubeSongPicker
                  selectedUrl={selectedSongUrl}
                  selectedTitle={selectedSongTitle}
                  onSelectTrack={(track) => {
                    setSelectedSongUrl(track.watchUrl);
                    setSelectedSongTitle(track.title);
                    setMediaKey(`yt:${track.videoId}`);
                    if (!text.trim()) {
                      setText(track.title);
                    }
                  }}
                  onClearTrack={() => {
                    setSelectedSongUrl("");
                    setSelectedSongTitle("");
                    setMediaKey("");
                  }}
                />
              )}

              {/* Caption / Note Input */}
              <div className="flex flex-col gap-1.5">
                <label htmlFor="dumpComposerText" className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {kind === "track"
                    ? "Mot sur ce son (optionnel)"
                    : kind === "photo" || kind === "video"
                      ? "Légende (optionnel)"
                      : "Ton message"}
                </label>
                <textarea
                  id="dumpComposerText"
                  rows={kind === "note" || kind === "mood" ? 3 : 2}
                  maxLength={FIELD_LIMITS.dumpTextMax}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={
                    kind === "mood"
                      ? "Ex: Ambiance studio tard le soir..."
                      : kind === "track"
                        ? "Ex: Le refrain tourne en boucle..."
                        : "Écris quelque chose..."
                  }
                  className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none resize-none"
                />
              </div>

              {/* Compact Accent Picker */}
              <div className="flex items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  <span className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Couleur
                  </span>
                  {FRAME_COLORS.slice(0, 4).map((c) => (
                    <button
                      key={c.className}
                      type="button"
                      aria-label={c.label}
                      onClick={() => setAccentClass(c.className)}
                      className={`w-7 h-7 rounded-sm ${c.className} border-2 border-light-on-background cursor-pointer transition-transform ${
                        accentClass === c.className ? "ring-2 ring-light-primary scale-110" : ""
                      }`}
                    />
                  ))}
                </div>

                <button
                  type="button"
                  disabled={!canSubmit}
                  onClick={() => void handlePublish()}
                  className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold disabled:opacity-50 cursor-pointer"
                >
                  {posting ? "Envoi..." : compressingVideo ? `${compressionProgress}%` : "Publier"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
