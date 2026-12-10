import {
  Camera,
  Film,
  Music,
  Palette,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  Zap
} from "lucide-react";
import { useState } from "react";
import { ARTWORK_CATALOG, FRAME_COLORS, resolveAvatarSrc } from "../constants/artwork";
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

const KIND_LABELS: { id: DumpKind; label: string; icon: typeof StickyNote }[] = [
  { id: "note", label: "Note", icon: StickyNote },
  { id: "photo", label: "Visuel", icon: Camera },
  { id: "video", label: "Vidéo", icon: Film },
  { id: "mood", label: "Humeur", icon: Sparkles },
  { id: "track", label: "Son", icon: Music }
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
    sendAppNotification,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  const [filter, setFilter] = useState<"all" | DumpKind>("all");
  const [text, setText] = useState("");
  const [kind, setKind] = useState<DumpKind>("note");
  const [mediaKey, setMediaKey] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [accentClass, setAccentClass] = useState("bg-pop-yellow");
  const [showStyleOptions, setShowStyleOptions] = useState(false);
  const [posting, setPosting] = useState(false);

  // Video status upload & 5 Mo quota + quality reduction state
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [videoInspect, setVideoInspect] = useState<VideoInspectResult | null>(null);
  const [preparedVideo, setPreparedVideo] = useState<VideoCompressionResult | null>(null);
  const [compressingVideo, setCompressingVideo] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState(0);

  const filteredDumps = filter === "all" ? dumps : dumps.filter((d) => d.kind === filter);

  const clearPendingMedia = () => {
    setSelectedVideoFile(null);
    setVideoInspect(null);
    setPreparedVideo(null);
    setCompressionProgress(0);
    setPhotoDataUrl("");
  };

  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setKind("photo");
      setMediaKey("");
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
    setKind("video");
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
    const canPublishVideo = kind === "video" && Boolean(videoResult?.videoDataUrl);
    if (!canPublishText && !canPublishVideo) return;

    setPosting(true);
    try {
      const finalText = text.trim() || "Statut vidéo";
      await createDump(user.uid, profile, {
        kind,
        text: finalText,
        mediaKey,
        videoDataUrl: videoResult?.videoDataUrl || "",
        posterDataUrl: photoDataUrl || videoResult?.posterDataUrl || "",
        videoMeta: videoResult?.qualityNote || "",
        accentClass
      });
      setText("");
      setMediaKey("");
      clearPendingMedia();
      setShowStyleOptions(false);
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
    (Boolean(text.trim()) || (kind === "video" && (Boolean(preparedVideo) || Boolean(selectedVideoFile))));

  return (
    <main className="flex-1 p-5 md:p-8 max-w-6xl w-full mx-auto flex flex-col gap-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div>
          <h1 className="font-headline text-2xl md:text-3xl font-bold">Dump &amp; Statuts</h1>
          <p className="font-label text-xs uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Mur éphémère · Quota vidéo {formatBytesMo(VIDEO_QUOTA_BYTES)} ·{" "}
            {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <nav aria-label="Filtres dump" className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
              filter === "all"
                ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant"
            }`}
          >
            Tout
          </button>
          {KIND_LABELS.map((k) => (
            <button
              key={k.id}
              type="button"
              onClick={() => setFilter(k.id)}
              className={`px-3 py-1.5 rounded-sm border-2 font-label text-xs uppercase cursor-pointer ${
                filter === k.id
                  ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                  : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant"
              }`}
            >
              {k.label}
            </button>
          ))}
        </nav>
      </header>

      {/* People Bubbles & Status Strip */}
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

      {/* Clean Compact Composer */}
      <section
        aria-label="Publier un dump"
        className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 pop-shadow flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {KIND_LABELS.map((k) => {
              const Icon = k.icon;
              return (
                <button
                  key={k.id}
                  type="button"
                  onClick={() => setKind(k.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border font-label text-xs uppercase cursor-pointer ${
                    kind === k.id
                      ? "bg-pop-pink text-light-on-background border-light-on-background font-semibold"
                      : "border-light-outline-variant"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{k.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border-2 border-light-on-background bg-pop-yellow text-light-on-background font-label text-xs uppercase font-semibold cursor-pointer">
              <Film className="w-3.5 h-3.5" />
              <span>Vidéo (5 Mo)</span>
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

            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border border-light-outline-variant font-label text-xs uppercase cursor-pointer">
              <Camera className="w-3.5 h-3.5" />
              <span>Photo</span>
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

            <button
              type="button"
              onClick={() => setShowStyleOptions((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm border font-label text-xs uppercase cursor-pointer ${
                showStyleOptions
                  ? "bg-pop-yellow text-light-on-background border-light-on-background font-semibold"
                  : "border-light-outline-variant"
              }`}
            >
              <Palette className="w-3.5 h-3.5" />
              <span>Style</span>
            </button>
          </div>
        </div>

        {/* Video Quota & Quality Reduction Panel */}
        {(selectedVideoFile || preparedVideo) && (
          <div className="p-3.5 rounded-lg border-2 border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-col">
                <span className="font-title text-xs font-bold">
                  {selectedVideoFile?.name || "Vidéo prête"}
                </span>
                <span className="font-label text-[11px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                  {videoInspect?.exceedsQuota
                    ? `Taille : ${formatBytesMo(videoInspect.sizeBytes)} — dépasse le quota de 5 Mo`
                    : videoInspect
                      ? `Taille : ${formatBytesMo(videoInspect.sizeBytes)} / Quota 5 Mo · ${videoInspect.durationSec}s`
                      : "Prête"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                {!preparedVideo && selectedVideoFile && (
                  <button
                    type="button"
                    disabled={compressingVideo}
                    onClick={() => void handleReduceVideoQuality()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-60 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>
                      {compressingVideo
                        ? `Réduction ${compressionProgress}%`
                        : videoInspect?.exceedsQuota
                          ? "Réduire la qualité et préparer"
                          : "Optimiser la vidéo"}
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={clearPendingMedia}
                  className="px-2.5 py-1.5 rounded-md border border-light-error text-light-error font-label text-xs uppercase cursor-pointer"
                >
                  Retirer
                </button>
              </div>
            </div>

            {compressingVideo && (
              <div className="w-full h-2.5 rounded-sm bg-light-surface-container-high border border-light-on-background overflow-hidden">
                <div
                  className="h-full bg-pop-pink transition-all duration-150"
                  style={{ width: `${compressionProgress}%` }}
                />
              </div>
            )}

            {preparedVideo && (
              <div className="flex flex-col sm:flex-row items-center gap-3">
                <video
                  src={preparedVideo.videoDataUrl}
                  poster={preparedVideo.posterDataUrl || undefined}
                  controls
                  playsInline
                  className="w-full sm:w-56 h-32 rounded-md object-cover border-2 border-light-on-background bg-black shrink-0"
                />
                <div className="flex flex-col gap-1 text-left">
                  <span className="font-label text-xs uppercase font-bold text-light-secondary dark:text-dark-secondary">
                    Qualité adaptée au statut
                  </span>
                  <span className="font-body text-xs text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {preparedVideo.qualityNote}
                  </span>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Photo upload preview */}
        {photoDataUrl && (
          <div className="flex items-center gap-3 p-2.5 rounded-md border border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container">
            <img
              src={photoDataUrl}
              alt="Aperçu statut"
              className="w-16 h-16 rounded-md object-cover border border-light-on-background"
            />
            <span className="font-body text-xs flex-1">Image prête pour le statut</span>
            <button
              type="button"
              onClick={() => setPhotoDataUrl("")}
              className="text-xs font-label uppercase text-light-error cursor-pointer"
            >
              Retirer
            </button>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            maxLength={FIELD_LIMITS.dumpTextMax}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void handlePublish();
            }}
            placeholder={
              kind === "video"
                ? "Légende de ta vidéo statut..."
                : "Partage une note, une humeur ou un son..."
            }
            className="flex-1 px-4 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
          />
          <button
            type="button"
            disabled={!canSubmit}
            onClick={() => void handlePublish()}
            className="px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background font-label text-xs uppercase font-semibold disabled:opacity-50 cursor-pointer"
          >
            {posting ? "Envoi..." : compressingVideo ? `Compression ${compressionProgress}%` : "Publier"}
          </button>
        </div>

        {showStyleOptions && (
          <div className="pt-2 border-t border-light-outline-variant/60 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              {FRAME_COLORS.slice(0, 4).map((c) => (
                <button
                  key={c.className}
                  type="button"
                  aria-label={c.label}
                  onClick={() => setAccentClass(c.className)}
                  className={`w-6 h-6 rounded-sm ${c.className} border border-light-on-background cursor-pointer ${
                    accentClass === c.className ? "ring-2 ring-light-primary scale-110" : ""
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              <button
                type="button"
                onClick={() => setMediaKey("")}
                className={`px-2 py-1 rounded-sm border text-[11px] font-label uppercase cursor-pointer ${
                  mediaKey === "" ? "bg-pop-yellow text-light-on-background border-light-on-background" : "border-light-outline-variant"
                }`}
              >
                Aucun
              </button>
              {ARTWORK_CATALOG.slice(0, 7).map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setMediaKey(item.key)}
                  className={`w-8 h-8 rounded-sm overflow-hidden border-2 shrink-0 cursor-pointer ${
                    mediaKey === item.key ? "border-light-primary ring-2 ring-pop-yellow" : "border-light-on-background/40"
                  }`}
                >
                  <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Dump Grid */}
      {filteredDumps.length === 0 ? (
        <div className="rounded-xl p-10 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background text-center">
          <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Aucun statut publié pour le moment.
          </p>
        </div>
      ) : (
        <section aria-label="Flux des dumps" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDumps.map((d) => {
            const isLiked = likedDumpIds.has(d.id);
            const dateStr = d.createdAt?.toDate
              ? d.createdAt.toDate().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
              : "À l'instant";
            return (
              <article
                key={d.id}
                className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow-sm overflow-hidden flex flex-col justify-between"
              >
                <div className={`px-4 py-2.5 ${d.accentClass} text-light-on-background border-b-2 border-light-on-background flex items-center justify-between gap-2`}>
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={resolveAvatarSrc(d.authorAvatarKey)}
                      alt={d.authorName}
                      className="w-7 h-7 rounded-sm object-cover border border-light-on-background shrink-0"
                    />
                    <span className="font-title font-bold text-xs truncate">{d.authorName}</span>
                  </div>
                  <span className="font-label text-[10px] uppercase font-semibold shrink-0 tabular-nums">
                    {d.kind} · {dateStr}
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
    </main>
  );
}
