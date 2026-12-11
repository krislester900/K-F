import {
  ChevronLeft,
  ChevronRight,
  Music,
  Pause,
  Play,
  Trash2,
  Volume2,
  VolumeX,
  X,
  Zap
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { resolveAvatarSrc, resolveSafeImageDataUrl, resolveSafeVideoDataUrl } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import { deleteDump, toggleDumpLike } from "../services/firestoreService";
import type { Dump } from "../types/models";
import { extractYoutubeVideoId, getYoutubeThumbnailUrl } from "../utils/youtube";

const STORY_DURATION_MS = 6000;

interface StoryGroup {
  ownerId: string;
  authorName: string;
  authorAvatarKey: string;
  photoDataUrl?: string;
  isSelf: boolean;
  stories: Dump[];
}

export function StoryViewerModal() {
  const {
    user,
    profile,
    communityUsers,
    dumps,
    likedDumpIds,
    setLikedDumpIds,
    storyViewerTarget,
    closeStoryViewer,
    playingMusicId,
    togglePersonMusic,
    showToast,
    triggerPopSound
  } = useApp();

  const [activeOwnerId, setActiveOwnerId] = useState<string>("");
  const [storyIndex, setStoryIndex] = useState<number>(0);
  const [progress, setProgress] = useState<number>(0);
  const [paused, setPaused] = useState<boolean>(false);
  // Start muted: browsers block autoplay with sound, so unmuted autoplay
  // leaves the video frozen on its poster. User can unmute via the button.
  const [muted, setMuted] = useState<boolean>(true);
  const [failedVideoId, setFailedVideoId] = useState<string>("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const progressRef = useRef<number>(0);

  const storyGroups = useMemo<StoryGroup[]>(() => {
    const personalStories = dumps.filter((d) => !d.communityId);
    const map = new Map<string, Dump[]>();
    for (const d of personalStories) {
      const arr = map.get(d.ownerId) || [];
      arr.push(d);
      map.set(d.ownerId, arr);
    }

    const groups: StoryGroup[] = [];
    for (const [ownerId, list] of map.entries()) {
      const sorted = [...list].sort(
        (a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0)
      );
      const isSelf = ownerId === user?.uid;
      const matchedProfile = isSelf
        ? profile
        : communityUsers.find((u) => u.uid === ownerId);
      const latest = sorted[sorted.length - 1];
      groups.push({
        ownerId,
        authorName: matchedProfile?.displayName || latest.authorName,
        authorAvatarKey: matchedProfile?.avatarKey || latest.authorAvatarKey,
        photoDataUrl: matchedProfile?.photoDataUrl,
        isSelf,
        stories: sorted
      });
    }

    groups.sort((a, b) => {
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      const aLatest = a.stories[a.stories.length - 1]?.createdAt?.toMillis?.() ?? 0;
      const bLatest = b.stories[b.stories.length - 1]?.createdAt?.toMillis?.() ?? 0;
      return bLatest - aLatest;
    });

    return groups;
  }, [dumps, user?.uid, profile, communityUsers]);

  const lastInitTargetRef = useRef<string>("");

  useEffect(() => {
    if (!storyViewerTarget) {
      lastInitTargetRef.current = "";
      return;
    }
    const targetKey = `${storyViewerTarget.ownerId}:${storyViewerTarget.startDumpId || ""}`;
    if (lastInitTargetRef.current === targetKey && activeOwnerId) {
      return;
    }

    const grp = storyGroups.find((g) => g.ownerId === storyViewerTarget.ownerId);
    if (!grp || grp.stories.length === 0) {
      closeStoryViewer();
      return;
    }
    const idx = storyViewerTarget.startDumpId
      ? Math.max(0, grp.stories.findIndex((s) => s.id === storyViewerTarget.startDumpId))
      : 0;
    lastInitTargetRef.current = targetKey;
    setActiveOwnerId(grp.ownerId);
    setStoryIndex(idx);
    progressRef.current = 0;
    setProgress(0);
    setPaused(false);
  }, [storyViewerTarget, storyGroups, closeStoryViewer, activeOwnerId]);

  const currentGroupIndex = storyGroups.findIndex((g) => g.ownerId === activeOwnerId);
  const currentGroup = currentGroupIndex >= 0 ? storyGroups[currentGroupIndex] : null;
  const currentStory = currentGroup?.stories[storyIndex] || null;

  const safeStoryVideoSrc = resolveSafeVideoDataUrl(currentStory?.videoDataUrl);
  const safeStoryPosterSrc = resolveSafeImageDataUrl(currentStory?.posterDataUrl);
  const showStoryVideo = Boolean(safeStoryVideoSrc) && failedVideoId !== currentStory?.id;

  const goNext = useCallback(() => {
    if (!currentGroup) {
      closeStoryViewer();
      return;
    }
    if (storyIndex + 1 < currentGroup.stories.length) {
      setStoryIndex((i) => i + 1);
      progressRef.current = 0;
      setProgress(0);
      return;
    }
    if (currentGroupIndex + 1 < storyGroups.length) {
      const nextGroup = storyGroups[currentGroupIndex + 1];
      setActiveOwnerId(nextGroup.ownerId);
      setStoryIndex(0);
      progressRef.current = 0;
      setProgress(0);
      return;
    }
    closeStoryViewer();
  }, [currentGroup, currentGroupIndex, storyGroups, storyIndex, closeStoryViewer]);

  const goPrev = useCallback(() => {
    if (!currentGroup) return;
    if (storyIndex > 0) {
      setStoryIndex((i) => i - 1);
      progressRef.current = 0;
      setProgress(0);
      return;
    }
    if (currentGroupIndex > 0) {
      const prevGroup = storyGroups[currentGroupIndex - 1];
      setActiveOwnerId(prevGroup.ownerId);
      setStoryIndex(Math.max(0, prevGroup.stories.length - 1));
      progressRef.current = 0;
      setProgress(0);
      return;
    }
    progressRef.current = 0;
    setProgress(0);
  }, [currentGroup, currentGroupIndex, storyGroups, storyIndex]);

  // Auto-advance timer for non-video stories — and as fallback when the
  // video cannot be played (rejected format / decode error), so the viewer
  // never freezes forever on a poster.
  useEffect(() => {
    if (!storyViewerTarget || !currentStory || paused || showStoryVideo) return;
    let raf = 0;
    const startedAt = performance.now() - (progressRef.current / 100) * STORY_DURATION_MS;
    const tick = (now: number) => {
      const elapsed = now - startedAt;
      const pct = Math.min(100, (elapsed / STORY_DURATION_MS) * 100);
      progressRef.current = pct;
      setProgress(pct);
      if (pct >= 100) {
        goNext();
        return;
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => window.cancelAnimationFrame(raf);
  }, [storyViewerTarget, currentStory?.id, showStoryVideo, paused, goNext]);

  // Sync video playback with pause/mute. If the browser rejects play()
  // (autoplay policy), fall back to muted playback and retry.
  useEffect(() => {
    const v = videoRef.current;
    if (!v || !showStoryVideo) return;
    v.muted = muted;
    if (paused) {
      v.pause();
      return;
    }
    void v.play().catch(() => {
      if (!v.muted) {
        v.muted = true;
        setMuted(true);
        void v.play().catch(() => {});
      }
    });
  }, [paused, muted, currentStory?.id, showStoryVideo, safeStoryVideoSrc]);

  // Preload next story media for smoother transitions
  useEffect(() => {
    if (!currentGroup) return;
    const candidates = [
      currentGroup.stories[storyIndex + 1],
      storyGroups[currentGroupIndex + 1]?.stories?.[0]
    ].filter((s): s is Dump => Boolean(s));

    for (const s of candidates) {
      const safeVideo = resolveSafeVideoDataUrl(s.videoDataUrl);
      const safePoster = resolveSafeImageDataUrl(s.posterDataUrl);
      if (safeVideo) {
        const vid = document.createElement("video");
        vid.muted = true;
        vid.playsInline = true;
        vid.preload = "auto";
        vid.src = safeVideo;
      } else if (safePoster) {
        const img = new Image();
        img.decoding = "async";
        img.src = safePoster;
      } else if (s.kind === "track" && s.mediaKey.startsWith("yt:")) {
        const id = extractYoutubeVideoId(s.mediaKey.slice(3));
        if (id) {
          const img = new Image();
          img.decoding = "async";
          img.src = getYoutubeThumbnailUrl(id);
        }
      } else if (s.mediaKey) {
        const img = new Image();
        img.decoding = "async";
        img.src = resolveAvatarSrc(s.mediaKey);
      }
    }
  }, [currentGroup, storyIndex, currentGroupIndex, storyGroups]);

  if (!storyViewerTarget || !currentGroup || !currentStory) return null;

  const isLiked = likedDumpIds.has(currentStory.id);
  const ytVideoId =
    currentStory.kind === "track" && currentStory.mediaKey.startsWith("yt:")
      ? extractYoutubeVideoId(currentStory.mediaKey.slice(3))
      : null;
  const playKey = `story-viewer-${currentStory.id}`;
  const isTrackPlaying = playingMusicId === playKey;

  const timeLabel = currentStory.createdAt?.toDate
    ? currentStory.createdAt.toDate().toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit"
      })
    : "À l'instant";

  const handleToggleLike = async () => {
    if (!user) return;
    const currentlyLiked = likedDumpIds.has(currentStory.id);
    setLikedDumpIds((prev) => {
      const next = new Set(prev);
      if (currentlyLiked) next.delete(currentStory.id);
      else next.add(currentStory.id);
      return next;
    });
    triggerPopSound("like");
    try {
      await toggleDumpLike(user.uid, currentStory.id, currentlyLiked);
    } catch (err) {
      setLikedDumpIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(currentStory.id);
        else next.delete(currentStory.id);
        return next;
      });
      showToast(err instanceof Error ? err.message : "Action impossible pour le moment.");
    }
  };

  const handleDeleteCurrent = async () => {
    const idToDelete = currentStory.id;
    const remaining = currentGroup.stories.filter((s) => s.id !== idToDelete);
    try {
      await deleteDump(idToDelete);
      triggerPopSound("tap");
      showToast("Story supprimée.");
      if (remaining.length === 0) {
        closeStoryViewer();
      } else {
        setStoryIndex((i) => Math.max(0, Math.min(i, remaining.length - 1)));
        progressRef.current = 0;
        setProgress(0);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Suppression impossible.");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Story de ${currentGroup.authorName}`}
      className="fixed inset-0 z-50 bg-[#120b09] text-white flex flex-col justify-between select-none persona-backdrop-in"
    >
      {/* Top Timed Progress Bars + Author Header */}
      <div className="relative z-20 p-3 sm:p-5 max-w-2xl w-full mx-auto flex flex-col gap-3 bg-gradient-to-b from-black/75 via-black/40 to-transparent">
        {/* Segmented Timed Progress Bar */}
        <div
          aria-label="Progression de la story"
          className="flex items-center gap-1.5 w-full"
        >
          {currentGroup.stories.map((st, idx) => {
            const widthPct =
              idx < storyIndex ? 100 : idx === storyIndex ? Math.min(100, progress) : 0;
            return (
              <div
                key={st.id}
                className="flex-1 h-1.5 rounded-full bg-white/25 overflow-hidden"
              >
                <div
                  className="h-full bg-pop-yellow will-change-[width]"
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            );
          })}
        </div>

        {/* Author Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-[2.5px] rounded-full bg-gradient-to-tr from-pop-yellow via-pop-pink to-light-primary shrink-0">
              <img
                src={resolveAvatarSrc(currentGroup.authorAvatarKey, currentGroup.photoDataUrl)}
                alt={currentGroup.authorName}
                loading="eager"
                decoding="async"
                className="w-10 h-10 rounded-full object-cover border-2 border-[#120b09] bg-white"
              />
            </div>
            <div className="min-w-0">
              <p className="font-headline text-sm sm:text-base font-bold truncate">
                {currentGroup.isSelf ? "Ma story" : currentGroup.authorName}
              </p>
              <p className="font-label text-[10px] uppercase text-white/75 tabular-nums">
                {currentStory.kind === "track" ? "Musique" : currentStory.kind} · {timeLabel} ·{" "}
                {storyIndex + 1}/{currentGroup.stories.length}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {showStoryVideo && (
              <button
                type="button"
                aria-label={muted ? "Activer le son" : "Couper le son"}
                onClick={() => setMuted((m) => !m)}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}

            <button
              type="button"
              aria-label={paused ? "Reprendre la story" : "Mettre en pause"}
              onClick={() => setPaused((p) => !p)}
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
            </button>

            {currentStory.ownerId === user?.uid && (
              <button
                type="button"
                aria-label="Supprimer cette story"
                onClick={() => void handleDeleteCurrent()}
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-red-500/80 flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              aria-label="Fermer la story"
              onClick={closeStoryViewer}
              className="w-10 h-10 rounded-full bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Full-Screen Story Canvas with Left / Right Tap Navigation */}
      <div className="relative flex-1 min-h-0 max-w-2xl w-full mx-auto flex items-center justify-center px-3 py-2 motion-safe:animate-none">
        {/* Tap Left Zone */}
        <button
          type="button"
          aria-label="Story précédente"
          onClick={goPrev}
          className="absolute inset-y-0 left-0 w-1/4 z-10 cursor-pointer flex items-center justify-start pl-2 opacity-0 hover:opacity-100 transition-opacity"
        >
          <span className="w-9 h-9 rounded-full bg-black/50 flex items-center justify-center">
            <ChevronLeft className="w-5 h-5" />
          </span>
        </button>

        {/* Tap Right Zone */}
        <button
          type="button"
          aria-label="Story suivante"
          onClick={goNext}
          className="absolute inset-y-0 right-0 w-1/4 z-10 cursor-pointer flex items-center justify-end pr-2 opacity-0 hover:opacity-100 transition-opacity"
        >
          <span className="w-9 h-9 rounded-full bg-black/50 flex items-center justify-center">
            <ChevronRight className="w-5 h-5" />
          </span>
        </button>

        {/* Visual / Media Content */}
        {showStoryVideo ? (
          <div className="relative w-full h-full max-h-[70dvh] rounded-2xl overflow-hidden border-2 border-white/20 bg-black flex flex-col items-center justify-center">
            <video
              ref={videoRef}
              key={currentStory.id}
              src={safeStoryVideoSrc}
              poster={safeStoryPosterSrc || undefined}
              autoPlay
              playsInline
              preload="auto"
              muted={muted}
              onError={() => setFailedVideoId(currentStory.id)}
              onCanPlay={(e) => {
                if (!paused && e.currentTarget.paused) {
                  void e.currentTarget.play().catch(() => {});
                }
              }}
              onClick={(e) => {
                const el = e.currentTarget;
                if (el.paused) {
                  setPaused(false);
                  void el.play().catch(() => {
                    if (!el.muted) {
                      el.muted = true;
                      setMuted(true);
                      void el.play().catch(() => {});
                    }
                  });
                } else {
                  setPaused(true);
                  el.pause();
                }
              }}
              className="w-full h-full object-contain cursor-pointer"
              onTimeUpdate={(e) => {
                const el = e.currentTarget;
                if (el.duration && Number.isFinite(el.duration)) {
                  const pct = Math.min(100, (el.currentTime / el.duration) * 100);
                  progressRef.current = pct;
                  setProgress(pct);
                }
              }}
              onEnded={goNext}
            />
            {currentStory.text && (
              <div className="absolute bottom-3 left-3 right-3 p-3 rounded-xl bg-black/70 backdrop-blur-xs border border-white/20 text-center">
                <p className="font-body text-sm">{currentStory.text}</p>
              </div>
            )}
          </div>
        ) : safeStoryPosterSrc || (currentStory.mediaKey && !ytVideoId) ? (
          <div className="relative w-full h-full max-h-[70dvh] rounded-2xl overflow-hidden border-2 border-white/25 bg-black flex flex-col items-center justify-center">
            <img
              src={safeStoryPosterSrc || resolveAvatarSrc(currentStory.mediaKey)}
              alt={currentStory.text}
              loading="eager"
              decoding="async"
              className="w-full h-full object-contain"
            />
            {currentStory.text && (
              <div className="absolute bottom-3 left-3 right-3 p-3.5 rounded-xl bg-black/75 backdrop-blur-xs border border-white/20 text-center">
                <p className="font-headline text-base sm:text-lg font-bold">{currentStory.text}</p>
              </div>
            )}
          </div>
        ) : ytVideoId ? (
          <div
            className={`w-full max-w-md rounded-2xl p-6 ${currentStory.accentClass} text-light-on-background border-2 border-light-on-background pop-shadow flex flex-col items-center text-center gap-4 z-20`}
          >
            <img
              src={getYoutubeThumbnailUrl(ytVideoId)}
              alt={currentStory.text}
              loading="lazy"
              decoding="async"
              className="w-full h-44 rounded-xl object-cover border-2 border-light-on-background"
            />
            <div className="flex flex-col gap-1">
              <span className="font-label text-[11px] uppercase font-bold inline-flex items-center justify-center gap-1">
                <Music className="w-3.5 h-3.5" />
                Son partagé
              </span>
              <p className="font-headline text-xl font-bold leading-snug">{currentStory.text}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPaused(true);
                togglePersonMusic(playKey, "youtube", {
                  url: `https://www.youtube.com/watch?v=${ytVideoId}`,
                  title: currentStory.text,
                  personName: currentGroup.authorName
                });
              }}
              className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              {isTrackPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isTrackPlaying ? "Mettre en pause" : "Écouter ce son"}</span>
            </button>
          </div>
        ) : (
          <div
            className={`w-full max-w-md min-h-[260px] rounded-2xl p-6 sm:p-8 ${currentStory.accentClass} text-light-on-background border-2 border-light-on-background pop-shadow flex flex-col items-center justify-center text-center gap-3`}
          >
            <span className="px-2.5 py-0.5 rounded-sm bg-white border border-light-on-background font-label text-[10px] uppercase font-bold">
              {currentStory.kind === "mood" ? "Humeur" : "Note"}
            </span>
            <p className="font-headline text-2xl sm:text-3xl font-extrabold leading-snug break-words">
              {currentStory.text}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Other Profiles Switcher & Zap Reaction */}
      <div className="relative z-20 p-3 sm:p-5 max-w-2xl w-full mx-auto flex items-center justify-between gap-3 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
        <div className="flex items-center gap-2 overflow-x-auto py-1">
          {storyGroups.map((grp) => {
            const active = grp.ownerId === currentGroup.ownerId;
            return (
              <button
                key={grp.ownerId}
                type="button"
                onClick={() => {
                  setActiveOwnerId(grp.ownerId);
                  setStoryIndex(0);
                  setProgress(0);
                }}
                className={`shrink-0 flex items-center gap-1.5 pr-2.5 pl-1 py-1 rounded-full border transition-all cursor-pointer ${
                  active
                    ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                    : "bg-white/10 text-white border-white/20 hover:bg-white/20"
                }`}
              >
                <img
                  src={resolveAvatarSrc(grp.authorAvatarKey, grp.photoDataUrl)}
                  alt={grp.authorName}
                  className="w-6 h-6 rounded-full object-cover"
                />
                <span className="font-label text-[11px] truncate max-w-[75px]">
                  {grp.isSelf ? "Moi" : grp.authorName.split(/\s+/)[0]}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void handleToggleLike()}
          className={`min-h-[44px] px-4 py-2 rounded-full border-2 font-label text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer ${
            isLiked
              ? "bg-pop-yellow text-light-on-background border-light-on-background"
              : "bg-white/15 text-white border-white/40 hover:bg-white/25"
          }`}
        >
          <Zap className="w-4 h-4" fill={isLiked ? "currentColor" : "none"} />
          <span>{currentStory.likesCount}</span>
        </button>
      </div>
    </div>
  );
}
