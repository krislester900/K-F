import {
  ArrowLeft,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Music,
  Pause,
  Play,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  Users,
  X,
  Zap
} from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type TouchEvent as ReactTouchEvent
} from "react";
import { YoutubeSongPicker } from "../components/YoutubeSongPicker";
import {
  ARTWORK_CATALOG,
  FRAME_COLORS,
  resolveAvatarSrc,
  resolveSafeImageDataUrl,
  resolveSafeVideoDataUrl
} from "../constants/artwork";
import { useApp } from "../context/AppContext";
import {
  createCommunity,
  createDump,
  deleteCommunity,
  deleteDump,
  toggleCommunityMembership,
  toggleDumpLike
} from "../services/firestoreService";
import { FIELD_LIMITS, type Community, type Dump, type DumpKind } from "../types/models";
import { compressImageFileToDataUrl } from "../utils/device";
import { playPersonaSlideTick } from "../utils/musicPlayer";
import {
  formatBytesMo,
  inspectVideoFile,
  prepareVideoForStatus,
  VIDEO_QUOTA_BYTES,
  type VideoCompressionResult,
  type VideoInspectResult
} from "../utils/videoCompressor";
import { extractYoutubeVideoId, getYoutubeThumbnailUrl } from "../utils/youtube";

type PersonaOptionId = DumpKind | "community";

const PERSONA_OPTIONS: {
  id: PersonaOptionId;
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
    offsetClass: "ml-2 sm:ml-4",
    icon: Camera
  },
  {
    id: "video",
    menuLabel: "VIDÉO",
    hint: "Clip court (qualité auto-adaptée sous 5 Mo)",
    accentClass: "bg-pop-yellow",
    offsetClass: "ml-4 sm:ml-6",
    icon: Film
  },
  {
    id: "mood",
    menuLabel: "HUMEUR",
    hint: "Partager ta vibe du moment",
    accentClass: "bg-pop-pink",
    offsetClass: "ml-2.5 sm:ml-5",
    icon: Sparkles
  },
  {
    id: "track",
    menuLabel: "MUSIQUE",
    hint: "Chercher un son YouTube par nom de chanson",
    accentClass: "bg-pop-yellow",
    offsetClass: "ml-5 sm:ml-7",
    icon: Music
  },
  {
    id: "community",
    menuLabel: "COMMUNAUTÉ",
    hint: "Créer une communauté (Dums) avec ton thème",
    accentClass: "bg-pop-pink",
    offsetClass: "ml-1.5 sm:ml-3",
    icon: Users
  }
];

interface StoryAuthorSummary {
  ownerId: string;
  authorName: string;
  authorAvatarKey: string;
  photoDataUrl?: string;
  isSelf: boolean;
  latestTimeLabel: string;
  stories: Dump[];
}

export function DumpScreen() {
  const {
    user,
    profile,
    settings,
    communityUsers,
    dumps,
    communities,
    joinedCommunityIds,
    setJoinedCommunityIds,
    likedDumpIds,
    setLikedDumpIds,
    openStoryViewer,
    playingMusicId,
    togglePersonMusic,
    sendAppNotification,
    theme,
    showToast,
    triggerPopSound
  } = useApp();

  // Two distinct spaces: Stories (timed circular viewer + scrolling feed) vs Dums (Communautés)
  const [section, setSection] = useState<"stories" | "communautes">("stories");
  const [selectedCommunityId, setSelectedCommunityId] = useState<string | null>(null);

  // Persona 3 Reload animated menu states
  const [launcherStep, setLauncherStep] = useState<"closed" | "menu" | "compose">("closed");
  const [hoveredOption, setHoveredOption] = useState<PersonaOptionId>("note");
  const [activeOption, setActiveOption] = useState<PersonaOptionId>("note");
  const [composeDir, setComposeDir] = useState<"open" | "next" | "prev">("open");
  const dumpStackRef = useRef<HTMLDivElement | null>(null);
  const dumpTabStripRef = useRef<HTMLDivElement | null>(null);
  const dumpDragRef = useRef<{ active: boolean; startX: number; startY: number; moved: boolean; switched: boolean }>({
    active: false,
    startX: 0,
    startY: 0,
    moved: false,
    switched: false
  });
  const dumpTabDragRef = useRef<{ active: boolean }>({ active: false });
  const dumpSwipeRef = useRef<{ x: number; y: number } | null>(null);
  const dumpSuppressClickRef = useRef<number>(0);

  // Story/Dum composer fields
  const [text, setText] = useState("");
  const [mediaKey, setMediaKey] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [accentClass, setAccentClass] = useState("bg-pop-yellow");
  const [selectedSongUrl, setSelectedSongUrl] = useState("");
  const [selectedSongTitle, setSelectedSongTitle] = useState("");
  const [targetCommunityId, setTargetCommunityId] = useState<string>("");
  const [posting, setPosting] = useState(false);

  // Community composer fields (when activeOption === "community")
  const [communityName, setCommunityName] = useState("");
  const [communityTopic, setCommunityTopic] = useState("");
  const [communityDesc, setCommunityDesc] = useState("");
  const [communityAvatarKey, setCommunityAvatarKey] = useState("studio-duo");
  const [communityPhotoDataUrl, setCommunityPhotoDataUrl] = useState("");
  const [communityAccent, setCommunityAccent] = useState("bg-pop-yellow");

  // Video status upload & 5 Mo quota + quality reduction state
  const [selectedVideoFile, setSelectedVideoFile] = useState<File | null>(null);
  const [videoInspect, setVideoInspect] = useState<VideoInspectResult | null>(null);
  const [preparedVideo, setPreparedVideo] = useState<VideoCompressionResult | null>(null);
  const [compressingVideo, setCompressingVideo] = useState(false);
  const [compressionProgress, setCompressionProgress] = useState(0);

  const selectedCommunity: Community | null = useMemo(
    () => communities.find((c) => c.id === selectedCommunityId) || null,
    [communities, selectedCommunityId]
  );

  // Separate personal Stories from Community Dums
  const personalStories = useMemo(
    () => dumps.filter((d) => !d.communityId),
    [dumps]
  );

  const communityDums = useMemo(
    () => (selectedCommunity ? dumps.filter((d) => d.communityId === selectedCommunity.id) : []),
    [dumps, selectedCommunity]
  );

  // Group stories by author for aligned circled-avatar profile cards
  const storyAuthors = useMemo<StoryAuthorSummary[]>(() => {
    const grouped = new Map<string, Dump[]>();
    for (const d of personalStories) {
      const arr = grouped.get(d.ownerId) || [];
      arr.push(d);
      grouped.set(d.ownerId, arr);
    }

    const result: StoryAuthorSummary[] = [];
    for (const [ownerId, list] of grouped.entries()) {
      const sortedDesc = [...list].sort(
        (a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0)
      );
      const latest = sortedDesc[0];
      const isSelf = ownerId === user?.uid;
      const matchedUser = isSelf
        ? profile
        : communityUsers.find((u) => u.uid === ownerId);
      const timeLabel = latest.createdAt?.toDate
        ? latest.createdAt.toDate().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
        : "À l'instant";

      result.push({
        ownerId,
        authorName: matchedUser?.displayName || latest.authorName,
        authorAvatarKey: matchedUser?.avatarKey || latest.authorAvatarKey,
        photoDataUrl: matchedUser?.photoDataUrl,
        isSelf,
        latestTimeLabel: timeLabel,
        stories: sortedDesc
      });
    }

    result.sort((a, b) => {
      if (a.isSelf !== b.isSelf) return a.isSelf ? -1 : 1;
      const aMs = a.stories[0]?.createdAt?.toMillis?.() ?? 0;
      const bMs = b.stories[0]?.createdAt?.toMillis?.() ?? 0;
      return bMs - aMs;
    });

    return result;
  }, [personalStories, user?.uid, profile, communityUsers]);

  // Menu options (hide "COMMUNAUTÉ" when posting a Dum inside an open community)
  const visibleMenuOptions = useMemo(() => {
    if (section === "communautes" && selectedCommunity) {
      return PERSONA_OPTIONS.filter((o) => o.id !== "community");
    }
    return PERSONA_OPTIONS;
  }, [section, selectedCommunity]);

  const activePersonaHint =
    visibleMenuOptions.find((opt) => opt.id === hoveredOption)?.hint ||
    "Choisis une option";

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
    setCommunityName("");
    setCommunityTopic("");
    setCommunityDesc("");
    setCommunityAvatarKey("studio-duo");
    setCommunityPhotoDataUrl("");
    setCommunityAccent("bg-pop-yellow");
  };

  const openPersonaMenu = (presetOption?: PersonaOptionId) => {
    triggerPopSound("tap");
    setTargetCommunityId(section === "communautes" && selectedCommunity ? selectedCommunity.id : "");
    setComposeDir("open");
    if (presetOption) {
      resetComposer();
      setActiveOption(presetOption);
      setHoveredOption(presetOption);
      setLauncherStep("compose");
      return;
    }
    setHoveredOption("note");
    setLauncherStep("menu");
  };

  const closeLauncher = () => {
    setLauncherStep("closed");
    resetComposer();
  };

  const selectPersonaOption = (chosen: PersonaOptionId) => {
    triggerPopSound("sticker");
    resetComposer();
    setComposeDir("open");
    setActiveOption(chosen);
    setAccentClass(chosen === "photo" || chosen === "mood" ? "bg-pop-pink" : "bg-pop-yellow");
    setLauncherStep("compose");
  };

  const switchComposeOption = (chosen: PersonaOptionId) => {
    if (chosen === activeOption) return;
    const oldIdx = visibleMenuOptions.findIndex((o) => o.id === activeOption);
    const newIdx = visibleMenuOptions.findIndex((o) => o.id === chosen);
    setComposeDir(oldIdx !== -1 && newIdx !== -1 && newIdx > oldIdx ? "next" : "prev");
    playPersonaSlideTick();
    setActiveOption(chosen);
    setHoveredOption(chosen);
    setAccentClass(chosen === "photo" || chosen === "mood" ? "bg-pop-pink" : "bg-pop-yellow");
  };

  const findDumpMenuOptAtPoint = (clientX: number, clientY: number): PersonaOptionId | null => {
    const el = document.elementFromPoint(clientX, clientY)?.closest("[data-dump-opt]");
    const direct = el?.getAttribute("data-dump-opt") as PersonaOptionId | null;
    if (direct) return direct;
    const stack = dumpStackRef.current;
    if (!stack) return null;
    const items = stack.querySelectorAll<HTMLElement>("[data-dump-opt]");
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      if (clientY >= rect.top - 6 && clientY <= rect.bottom + 6) {
        return item.getAttribute("data-dump-opt") as PersonaOptionId | null;
      }
    }
    return null;
  };

  const handleDumpMenuPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const hitId = findDumpMenuOptAtPoint(e.clientX, e.clientY);
    dumpDragRef.current = { active: true, startX: e.clientX, startY: e.clientY, moved: false, switched: false };
    if (hitId && hitId !== hoveredOption) {
      setHoveredOption(hitId);
      playPersonaSlideTick();
    }
  };

  const handleDumpMenuPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dumpDragRef.current.active) return;
    if (Math.hypot(e.clientX - dumpDragRef.current.startX, e.clientY - dumpDragRef.current.startY) > 10) {
      dumpDragRef.current.moved = true;
    }
    const hitId = findDumpMenuOptAtPoint(e.clientX, e.clientY);
    if (hitId && hitId !== hoveredOption) {
      dumpDragRef.current.switched = true;
      setHoveredOption(hitId);
      playPersonaSlideTick();
    }
  };

  const handleDumpMenuPointerEnd = () => {
    if (dumpDragRef.current.moved || dumpDragRef.current.switched) {
      dumpSuppressClickRef.current = Date.now() + 260;
    }
    dumpDragRef.current.active = false;
  };

  const findDumpTabAtPoint = (clientX: number, clientY: number): PersonaOptionId | null => {
    const el = document.elementFromPoint(clientX, clientY)?.closest("[data-dump-tab]");
    const direct = el?.getAttribute("data-dump-tab") as PersonaOptionId | null;
    if (direct) return direct;
    const strip = dumpTabStripRef.current;
    if (!strip) return null;
    const items = strip.querySelectorAll<HTMLElement>("[data-dump-tab]");
    for (const item of items) {
      const rect = item.getBoundingClientRect();
      if (clientX >= rect.left - 4 && clientX <= rect.right + 4) {
        return item.getAttribute("data-dump-tab") as PersonaOptionId | null;
      }
    }
    return null;
  };

  const handleDumpTabPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dumpTabDragRef.current.active = true;
    const hit = findDumpTabAtPoint(e.clientX, e.clientY);
    if (hit) switchComposeOption(hit);
  };

  const handleDumpTabPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dumpTabDragRef.current.active) return;
    const hit = findDumpTabAtPoint(e.clientX, e.clientY);
    if (hit) switchComposeOption(hit);
  };

  const handleDumpTabPointerEnd = () => {
    dumpTabDragRef.current.active = false;
  };

  const handleComposeTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      dumpSwipeRef.current = null;
      return;
    }
    const t = e.touches[0];
    if (t) dumpSwipeRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleComposeTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (!dumpSwipeRef.current || visibleMenuOptions.length <= 1) return;
    const t = e.changedTouches[0];
    if (!t) return;
    const dx = t.clientX - dumpSwipeRef.current.x;
    const dy = t.clientY - dumpSwipeRef.current.y;
    dumpSwipeRef.current = null;
    const curIdx = visibleMenuOptions.findIndex((o) => o.id === activeOption);
    if (curIdx === -1) return;
    if (Math.abs(dx) >= 60 && Math.abs(dy) < 40) {
      const nextIdx =
        dx < 0
          ? (curIdx + 1) % visibleMenuOptions.length
          : (curIdx - 1 + visibleMenuOptions.length) % visibleMenuOptions.length;
      switchComposeOption(visibleMenuOptions[nextIdx].id);
    }
  };

  const handlePhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      triggerPopSound("sticker");
      showToast("Photo prête !");
    } catch {
      showToast("Image non reconnue ou trop lourde.");
    }
  };

  const handleCommunityPhotoSelect = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setCommunityPhotoDataUrl(dataUrl);
      triggerPopSound("sticker");
      showToast("Photo de communauté prête !");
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
        showToast("Vidéo prête à être optimisée.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Format vidéo non pris en charge.";
      showToast(msg);
      setSelectedVideoFile(null);
      setVideoInspect(null);
    }
  };

  const handleCreateCommunity = async () => {
    if (!user || !profile || posting) return;
    if (!communityName.trim()) {
      showToast("Donne un nom à ta communauté.");
      return;
    }
    setPosting(true);
    try {
      const newId = await createCommunity(user.uid, profile, {
        name: communityName,
        description: communityDesc,
        topic: communityTopic || "Général",
        avatarKey: communityAvatarKey,
        photoDataUrl: communityPhotoDataUrl,
        accentClass: communityAccent
      });
      setJoinedCommunityIds((prev) => new Set(prev).add(newId));
      setSection("communautes");
      setSelectedCommunityId(newId);
      closeLauncher();
      triggerPopSound("send");
      showToast("Communauté créée !");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Impossible de créer la communauté.");
    } finally {
      setPosting(false);
    }
  };

  const handlePublishDumpOrStory = async () => {
    if (!user || !profile || posting || activeOption === "community") return;
    const kind = activeOption;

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

      const targetCom = communities.find((c) => c.id === targetCommunityId);

      await createDump(user.uid, profile, {
        kind,
        text: finalText,
        mediaKey,
        videoDataUrl: videoResult?.videoDataUrl || "",
        posterDataUrl: photoDataUrl || videoResult?.posterDataUrl || "",
        videoMeta: videoResult?.qualityNote || "",
        communityId: targetCom?.id || "",
        communityName: targetCom?.name || "",
        accentClass
      });

      closeLauncher();
      triggerPopSound("send");
      if (settings?.dumpNotifs ?? true) {
        showToast(targetCom ? `Dum publié dans ${targetCom.name} !` : "Story publiée !");
        sendAppNotification(
          `${profile.displayName} · ${targetCom ? targetCom.name : "Story"}`,
          finalText,
          false
        );
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Publication impossible pour le moment.");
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
    try {
      await toggleDumpLike(user.uid, dumpId, currentlyLiked);
    } catch (err) {
      setLikedDumpIds((prev) => {
        const next = new Set(prev);
        if (currentlyLiked) next.add(dumpId);
        else next.delete(dumpId);
        return next;
      });
      showToast(err instanceof Error ? err.message : "Action impossible pour le moment.");
    }
  };

  const handleDeleteDump = async (dumpId: string) => {
    try {
      await deleteDump(dumpId);
      triggerPopSound("tap");
      showToast("Publication supprimée.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Suppression impossible.");
    }
  };

  const handleToggleJoin = async (community: Community) => {
    if (!user || !profile) return;
    const isMember = joinedCommunityIds.has(community.id);
    setJoinedCommunityIds((prev) => {
      const next = new Set(prev);
      if (isMember) next.delete(community.id);
      else next.add(community.id);
      return next;
    });
    triggerPopSound("like");
    try {
      await toggleCommunityMembership(user.uid, community.id, profile.displayName, isMember);
      showToast(isMember ? `Tu as quitté ${community.name}.` : `Bienvenue dans ${community.name} !`);
    } catch (err) {
      setJoinedCommunityIds((prev) => {
        const next = new Set(prev);
        if (isMember) next.add(community.id);
        else next.delete(community.id);
        return next;
      });
      showToast(err instanceof Error ? err.message : "Impossible de modifier l'adhésion.");
    }
  };

  const handleDeleteCommunity = async (community: Community) => {
    try {
      await deleteCommunity(community.id);
      if (selectedCommunityId === community.id) {
        setSelectedCommunityId(null);
      }
      triggerPopSound("tap");
      showToast("Communauté supprimée.");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Suppression impossible.");
    }
  };

  const canSubmit =
    !posting &&
    !compressingVideo &&
    (activeOption === "community"
      ? Boolean(communityName.trim())
      : Boolean(text.trim()) ||
        (activeOption === "photo" && Boolean(photoDataUrl)) ||
        (activeOption === "video" && (Boolean(preparedVideo) || Boolean(selectedVideoFile))) ||
        (activeOption === "track" && Boolean(mediaKey)));

  const activeKindMeta =
    PERSONA_OPTIONS.find((o) => o.id === activeOption) || PERSONA_OPTIONS[0];

  const renderPostCard = (d: Dump, allowFullscreenStory: boolean) => {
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
    const matchedAuthor =
      d.ownerId === user?.uid ? profile : communityUsers.find((u) => u.uid === d.ownerId);
    const safeVideoSrc = resolveSafeVideoDataUrl(d.videoDataUrl);
    const safePosterSrc = resolveSafeImageDataUrl(d.posterDataUrl);

    return (
      <article
        key={d.id}
        className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow-sm overflow-hidden flex flex-col justify-between"
      >
        <div
          className={`px-4 py-2.5 ${d.accentClass} text-light-on-background border-b-2 border-light-on-background flex items-center justify-between gap-2`}
        >
          <button
            type="button"
            onClick={() => {
              if (allowFullscreenStory) {
                openStoryViewer(d.ownerId, d.id);
              }
            }}
            className={`flex items-center gap-2.5 min-w-0 ${allowFullscreenStory ? "cursor-pointer" : ""}`}
          >
            <div
              className={
                allowFullscreenStory
                  ? "p-[2px] rounded-full bg-gradient-to-tr from-light-primary via-pop-pink to-white shrink-0"
                  : "shrink-0"
              }
            >
              <img
                src={resolveAvatarSrc(matchedAuthor?.avatarKey || d.authorAvatarKey, matchedAuthor?.photoDataUrl)}
                alt={d.authorName}
                className="w-8 h-8 rounded-full object-cover border border-light-on-background bg-white"
              />
            </div>
            <div className="min-w-0 text-left">
              <span className="font-title font-bold text-xs truncate block">{d.authorName}</span>
              <span className="font-label text-[10px] uppercase font-semibold opacity-80 tabular-nums">
                {d.kind === "track" ? "Musique" : d.kind} · {dateStr}
              </span>
            </div>
          </button>

          {allowFullscreenStory && (
            <button
              type="button"
              onClick={() => openStoryViewer(d.ownerId, d.id)}
              className="px-2.5 py-1 rounded-sm bg-light-surface-container-lowest text-light-on-background border border-light-on-background font-label text-[10px] uppercase font-bold inline-flex items-center gap-1 cursor-pointer hover:bg-pop-yellow shrink-0"
            >
              <Play className="w-3 h-3" fill="currentColor" />
              <span>Story</span>
            </button>
          )}
        </div>

        {safeVideoSrc ? (
          <div className="w-full border-b-2 border-light-on-background bg-black">
            <video
              src={safeVideoSrc}
              poster={safePosterSrc || undefined}
              controls
              playsInline
              className="w-full max-h-80 object-cover"
            />
            {d.videoMeta && (
              <div className="px-3 py-1 bg-light-surface-container-low dark:bg-dark-surface-container text-[10px] font-label text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                {d.videoMeta}
              </div>
            )}
          </div>
        ) : safePosterSrc ? (
          <div
            onClick={() => allowFullscreenStory && openStoryViewer(d.ownerId, d.id)}
            className={`w-full max-h-80 border-b-2 border-light-on-background overflow-hidden ${
              allowFullscreenStory ? "cursor-pointer" : ""
            }`}
          >
            <img src={safePosterSrc} alt={d.text} className="w-full h-full max-h-80 object-cover" />
          </div>
        ) : ytVideoId ? (
          <div className="p-3.5 bg-light-surface-container-low dark:bg-dark-surface-container border-b-2 border-light-on-background flex items-center justify-between gap-3">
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
          <div className="w-full max-h-64 border-b-2 border-light-on-background overflow-hidden">
            <img
              src={resolveAvatarSrc(d.mediaKey)}
              alt={d.text}
              className="w-full h-full max-h-64 object-cover"
            />
          </div>
        ) : null}

        <div className="p-4 flex flex-col gap-3">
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
                onClick={() => void handleDeleteDump(d.id)}
                className="p-1.5 rounded-sm text-light-error hover:bg-light-error-container cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <main className="flex-1 p-3.5 sm:p-5 md:p-8 max-w-5xl w-full mx-auto flex flex-col gap-4 sm:gap-5">
      {/* Clean Header + Primary Persona CTA */}
      <header className="flex items-center justify-between gap-3 pb-3 border-b-2 border-light-on-background dark:border-dark-outline-variant">
        <div className="min-w-0">
          <h1 className="font-headline text-2xl md:text-3xl font-bold truncate">
            Stories &amp; Dums
          </h1>
          <p className="font-label text-[11px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
            Quota vidéo {formatBytesMo(VIDEO_QUOTA_BYTES)} · {theme === "dark" ? "Nocturne" : "Diurne"}
          </p>
        </div>

        <button
          type="button"
          onClick={() => openPersonaMenu()}
          className="min-h-[44px] px-4 sm:px-5 py-2 -skew-x-6 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm hover:-translate-y-0.5 active:translate-y-0 transition-transform inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 skew-x-6 shrink-0 stroke-[2.75]" />
          <span className="skew-x-6 font-label text-xs uppercase font-bold whitespace-nowrap">
            Ajouter statut
          </span>
        </button>
      </header>

      {/* Two Main Tabs: Stories (personnes + défilement) & Communautés (Dums) */}
      <div className="grid grid-cols-2 gap-2.5 max-w-md">
        <button
          type="button"
          onClick={() => {
            triggerPopSound("tap");
            setSection("stories");
          }}
          className={`min-h-[44px] px-4 py-2 -skew-x-3 rounded-md border-2 font-label text-xs uppercase font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            section === "stories"
              ? "bg-pop-pink text-light-on-background border-light-on-background pop-shadow-sm"
              : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant"
          }`}
        >
          <Sparkles className="w-4 h-4 skew-x-3" />
          <span className="skew-x-3">Stories ({personalStories.length})</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerPopSound("tap");
            setSection("communautes");
          }}
          className={`min-h-[44px] px-4 py-2 -skew-x-3 rounded-md border-2 font-label text-xs uppercase font-bold transition-all cursor-pointer flex items-center justify-center gap-2 ${
            section === "communautes"
              ? "bg-pop-yellow text-light-on-background border-light-on-background pop-shadow-sm"
              : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant dark:border-dark-outline-variant"
          }`}
        >
          <Users className="w-4 h-4 skew-x-3" />
          <span className="skew-x-3">Communautés ({communities.length})</span>
        </button>
      </div>

      {/* SECTION 1: STORIES */}
      {section === "stories" ? (
        <div className="flex flex-col gap-5">
          {/* Aligned Circled Profiles With Active Story Rings */}
          {storyAuthors.length > 0 && (
            <section aria-label="Profils avec stories actives" className="flex flex-col gap-2.5">
              <span className="font-label text-[11px] uppercase font-bold text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Profils en story · Touche un cercle pour regarder
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                {storyAuthors.map((author) => (
                  <button
                    key={author.ownerId}
                    type="button"
                    onClick={() => {
                      triggerPopSound("tap");
                      openStoryViewer(author.ownerId);
                    }}
                    className="p-2.5 rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow-sm hover:-translate-y-0.5 transition-transform flex items-center gap-3 text-left cursor-pointer"
                  >
                    <div className="p-[3px] rounded-full bg-gradient-to-tr from-pop-yellow via-pop-pink to-light-primary shrink-0">
                      <img
                        src={resolveAvatarSrc(author.authorAvatarKey, author.photoDataUrl)}
                        alt={author.authorName}
                        className="w-12 h-12 rounded-full object-cover border-2 border-light-surface-container-lowest dark:border-dark-surface-container-low bg-white"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-title text-xs font-bold truncate">
                        {author.isSelf ? "Ma story" : author.authorName}
                      </p>
                      <p className="font-label text-[10px] uppercase text-light-primary dark:text-dark-primary font-bold">
                        {author.stories.length} story · {author.latestTimeLabel}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </section>
          )}

          {/* Vertical Scrolling Stories Page */}
          {personalStories.length === 0 ? (
            <div className="rounded-xl p-8 sm:p-10 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-3.5">
              <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Aucune story publiée pour le moment.
              </p>
              <button
                type="button"
                onClick={() => openPersonaMenu()}
                className="min-h-[44px] px-5 py-2 -skew-x-6 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold cursor-pointer"
              >
                <span className="inline-block skew-x-6">Publier un premier statut</span>
              </button>
            </div>
          ) : (
            <section aria-label="Défilement des stories" className="flex flex-col gap-4 max-w-2xl w-full mx-auto">
              {personalStories.map((d) => <div key={d.id} className="cv-auto">{renderPostCard(d, true)}</div>)}
            </section>
          )}
        </div>
      ) : (
        /* SECTION 2: COMMUNAUTÉS (DUMS) */
        <div className="flex flex-col gap-4">
          {!selectedCommunity ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="font-body text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Les Dums rassemblent les communautés par centres d&apos;intérêt (séparées des groupes de Salons).
                </p>
                <button
                  type="button"
                  onClick={() => openPersonaMenu("community")}
                  className="min-h-[40px] px-4 py-1.5 -skew-x-6 rounded-sm bg-pop-pink text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4 skew-x-6" />
                  <span className="skew-x-6">Créer une communauté</span>
                </button>
              </div>

              {communities.length === 0 ? (
                <div className="rounded-xl p-8 sm:p-10 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-3.5">
                  <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Aucune communauté (Dum) créée pour l&apos;instant.
                  </p>
                  <button
                    type="button"
                    onClick={() => openPersonaMenu("community")}
                    className="min-h-[44px] px-5 py-2 -skew-x-6 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold cursor-pointer"
                  >
                    <span className="inline-block skew-x-6">Créer la première communauté</span>
                  </button>
                </div>
              ) : (
                <section aria-label="Liste des communautés" className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {communities.map((com) => {
                    const isMember = joinedCommunityIds.has(com.id);
                    return (
                      <article
                        key={com.id}
                        className="rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow-sm overflow-hidden flex flex-col justify-between"
                      >
                        <div className={`px-4 py-3 ${com.accentClass} text-light-on-background border-b-2 border-light-on-background flex items-center justify-between gap-2`}>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={resolveAvatarSrc(com.avatarKey, com.photoDataUrl)}
                              alt={com.name}
                              className="w-10 h-10 rounded-full object-cover border-2 border-light-on-background bg-white shrink-0"
                            />
                            <div className="min-w-0">
                              <h2 className="font-headline text-base font-bold truncate">{com.name}</h2>
                              <span className="font-label text-[10px] uppercase font-bold opacity-85">
                                {com.topic} · {com.membersCount} membre{com.membersCount > 1 ? "s" : ""}
                              </span>
                            </div>
                          </div>

                          {com.ownerId === user?.uid && (
                            <button
                              type="button"
                              aria-label="Supprimer communauté"
                              onClick={() => void handleDeleteCommunity(com)}
                              className="p-1.5 rounded-sm bg-white/60 hover:bg-light-error-container text-light-error cursor-pointer shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>

                        <div className="p-4 flex-1 flex flex-col justify-between gap-3.5">
                          <p className="font-body text-xs sm:text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant line-clamp-2">
                            {com.description || `Communauté animée par ${com.creatorName}.`}
                          </p>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => void handleToggleJoin(com)}
                              className={`min-h-[40px] px-3 py-1.5 rounded-md border-2 font-label text-[11px] uppercase font-bold inline-flex items-center gap-1 cursor-pointer ${
                                isMember
                                  ? "bg-light-secondary-container text-light-on-secondary-container border-light-on-background"
                                  : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-on-background"
                              }`}
                            >
                              {isMember && <Check className="w-3.5 h-3.5" />}
                              <span>{isMember ? "Membre" : "Rejoindre"}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                triggerPopSound("tap");
                                setSelectedCommunityId(com.id);
                              }}
                              className="flex-1 min-h-[40px] px-3 py-1.5 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background font-label text-[11px] uppercase font-bold cursor-pointer"
                            >
                              Ouvrir le Dum
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </section>
              )}
            </>
          ) : (
            /* Open Community Feed */
            <div className="flex flex-col gap-4">
              <div className={`rounded-xl p-4 sm:p-5 ${selectedCommunity.accentClass} text-light-on-background border-2 border-light-on-background pop-shadow-sm flex flex-wrap items-center justify-between gap-3`}>
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    aria-label="Retour aux communautés"
                    onClick={() => setSelectedCommunityId(null)}
                    className="min-w-[40px] min-h-[40px] rounded-md bg-white border-2 border-light-on-background flex items-center justify-center hover:bg-pop-yellow cursor-pointer shrink-0"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <img
                    src={resolveAvatarSrc(selectedCommunity.avatarKey, selectedCommunity.photoDataUrl)}
                    alt={selectedCommunity.name}
                    className="w-12 h-12 rounded-full object-cover border-2 border-light-on-background bg-white shrink-0"
                  />
                  <div className="min-w-0">
                    <h2 className="font-headline text-xl font-bold truncate">{selectedCommunity.name}</h2>
                    <p className="font-label text-[11px] uppercase font-semibold">
                      {selectedCommunity.topic} · {selectedCommunity.membersCount} membre{selectedCommunity.membersCount > 1 ? "s" : ""}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleToggleJoin(selectedCommunity)}
                    className="min-h-[40px] px-3 py-1.5 rounded-md bg-white text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                  >
                    {joinedCommunityIds.has(selectedCommunity.id) ? "Membre" : "Rejoindre"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openPersonaMenu()}
                    className="min-h-[40px] px-3.5 py-1.5 -skew-x-6 rounded-sm bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4 skew-x-6" />
                    <span className="skew-x-6">Poster un Dum</span>
                  </button>
                </div>
              </div>

              {communityDums.length === 0 ? (
                <div className="rounded-xl p-8 bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-2 border-dashed border-light-on-background dark:border-dark-outline-variant text-center flex flex-col items-center gap-3">
                  <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Aucun Dum dans {selectedCommunity.name} pour le moment.
                  </p>
                  <button
                    type="button"
                    onClick={() => openPersonaMenu()}
                    className="min-h-[44px] px-5 py-2 -skew-x-6 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold cursor-pointer"
                  >
                    <span className="inline-block skew-x-6">Lancer la communauté</span>
                  </button>
                </div>
              ) : (
                <section aria-label={`Dums de ${selectedCommunity.name}`} className="flex flex-col gap-4 max-w-2xl w-full mx-auto">
                  {communityDums.map((d) => <div key={d.id} className="cv-auto">{renderPostCard(d, false)}</div>)}
                </section>
              )}
            </div>
          )}
        </div>
      )}

      {/* Persona 3 Reload Animated Launcher & Composer */}
      {launcherStep !== "closed" && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Créer une story ou communauté"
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
                    {selectedCommunity && section === "communautes"
                      ? `Dum · ${selectedCommunity.name}`
                      : "Menu Création"}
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

              {/* Staggered Persona Slanted Option Stack (Tap or Hold & Slide) */}
              <div
                ref={dumpStackRef}
                onPointerDown={handleDumpMenuPointerDown}
                onPointerMove={handleDumpMenuPointerMove}
                onPointerUp={handleDumpMenuPointerEnd}
                onPointerCancel={handleDumpMenuPointerEnd}
                className="my-auto py-4 flex flex-col items-start gap-2 sm:gap-2.5 pl-0 sm:pl-4 w-full touch-none select-none"
              >
                {visibleMenuOptions.map((opt, idx) => {
                  const Icon = opt.icon;
                  const isFocused = hoveredOption === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      data-dump-opt={opt.id}
                      onMouseEnter={() => setHoveredOption(opt.id)}
                      onFocus={() => setHoveredOption(opt.id)}
                      onClick={() => {
                        if (Date.now() < dumpSuppressClickRef.current) return;
                        selectPersonaOption(opt.id);
                      }}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className={`persona-item-in group relative flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2 transition-all duration-150 cursor-pointer max-w-[calc(100%-0.5rem)] text-left ${
                        opt.offsetClass
                      } ${
                        isFocused
                          ? `${opt.accentClass} text-light-on-background border-2 border-light-on-background pop-shadow scale-[1.03] translate-x-2 -skew-x-6`
                          : "text-white/90 hover:text-white border-2 border-transparent hover:scale-[1.02]"
                      }`}
                    >
                      <Icon
                        className={`w-4 h-4 sm:w-5 sm:h-5 shrink-0 stroke-[2.5] transition-transform ${
                          isFocused ? "skew-x-6 scale-110" : ""
                        }`}
                      />
                      <span
                        className={`font-headline text-base sm:text-xl md:text-2xl font-extrabold tracking-tight leading-tight uppercase break-words ${
                          isFocused ? "skew-x-6" : ""
                        }`}
                      >
                        {opt.menuLabel}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bottom Persona Command Hint Bar */}
              <div className="flex items-end justify-between gap-3 border-t border-white/25 pt-3 text-white">
                <div key={hoveredOption} className="min-w-0 persona-hint-slide">
                  <p className="font-headline text-sm sm:text-base font-bold text-pop-yellow break-words">
                    {activePersonaHint}
                  </p>
                  <p className="font-label text-[10px] uppercase text-white/70">
                    Glisse ou touche une option pour continuer
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => selectPersonaOption(hoveredOption)}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-sm bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                  >
                    Ouvrir
                  </button>
                  <button
                    type="button"
                    onClick={closeLauncher}
                    className="min-h-[40px] px-3 py-1.5 rounded-sm border border-white/50 font-label text-xs uppercase text-white hover:bg-white hover:text-light-on-background transition-colors cursor-pointer"
                  >
                    Fermer
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Step 2: Focused Composer (Story / Dum OR Community creation) with Persona Switcher */
            <div
              onClick={(e) => e.stopPropagation()}
              onTouchStart={handleComposeTouchStart}
              onTouchEnd={handleComposeTouchEnd}
              className="persona-composer-in m-auto max-w-lg w-full rounded-xl border-2 border-light-on-background bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-background dark:text-dark-on-background p-4 sm:p-6 pop-shadow flex flex-col gap-3.5 max-h-[92dvh] overflow-y-auto"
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
                    key={`dump-badge-${activeOption}`}
                    className={`persona-hint-slide px-3 py-1 -skew-x-6 rounded-sm ${activeKindMeta.accentClass} text-light-on-background border-2 border-light-on-background font-headline text-sm font-extrabold uppercase`}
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

              {/* Persona Switcher Strip (slide or tap to switch between options directly) */}
              {visibleMenuOptions.length > 1 && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="Option précédente"
                    onClick={() => {
                      const idx = visibleMenuOptions.findIndex((o) => o.id === activeOption);
                      const prevIdx = (idx - 1 + visibleMenuOptions.length) % visibleMenuOptions.length;
                      switchComposeOption(visibleMenuOptions[prevIdx].id);
                    }}
                    className="w-8 h-8 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background shrink-0 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>

                  <div
                    ref={dumpTabStripRef}
                    onPointerDown={handleDumpTabPointerDown}
                    onPointerMove={handleDumpTabPointerMove}
                    onPointerUp={handleDumpTabPointerEnd}
                    onPointerCancel={handleDumpTabPointerEnd}
                    className="flex-1 flex items-center gap-1.5 overflow-x-auto touch-none select-none py-0.5"
                  >
                    {visibleMenuOptions.map((opt) => {
                      const active = opt.id === activeOption;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          data-dump-tab={opt.id}
                          onClick={() => switchComposeOption(opt.id)}
                          className={`px-2.5 py-1 -skew-x-6 rounded-sm border-2 font-label text-[10px] sm:text-[11px] uppercase font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                            active
                              ? `${opt.accentClass} text-light-on-background border-light-on-background pop-shadow-sm scale-[1.03]`
                              : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant/60 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-on-background"
                          }`}
                        >
                          <span className="inline-block skew-x-6">{opt.menuLabel}</span>
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    aria-label="Option suivante"
                    onClick={() => {
                      const idx = visibleMenuOptions.findIndex((o) => o.id === activeOption);
                      const nextIdx = (idx + 1) % visibleMenuOptions.length;
                      switchComposeOption(visibleMenuOptions[nextIdx].id);
                    }}
                    className="w-8 h-8 rounded-md border-2 border-light-on-background dark:border-dark-outline flex items-center justify-center hover:bg-pop-yellow hover:text-light-on-background shrink-0 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              <div
                key={`compose-body-${activeOption}`}
                className={`${
                  composeDir === "next"
                    ? "persona-panel-next"
                    : composeDir === "prev"
                      ? "persona-panel-prev"
                      : "persona-composer-in"
                } flex flex-col gap-4`}
              >
              {activeOption === "community" ? (
                /* COMMUNITY CREATION FORM */
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="communityNameInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                        Nom de la communauté
                      </label>
                      <input
                        id="communityNameInput"
                        type="text"
                        maxLength={FIELD_LIMITS.communityNameMax}
                        value={communityName}
                        onChange={(e) => setCommunityName(e.target.value)}
                        placeholder="Ex: Club Manga, Beats 2026..."
                        className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                      />
                    </div>

                    <div className="flex flex-col gap-1">
                      <label htmlFor="communityTopicInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                        Thème
                      </label>
                      <input
                        id="communityTopicInput"
                        type="text"
                        maxLength={FIELD_LIMITS.communityTopicMax}
                        value={communityTopic}
                        onChange={(e) => setCommunityTopic(e.target.value)}
                        placeholder="Ex: Musique, Gaming, Art"
                        className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <label htmlFor="communityDescInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                      Description (optionnel)
                    </label>
                    <textarea
                      id="communityDescInput"
                      rows={2}
                      maxLength={FIELD_LIMITS.communityDescMax}
                      value={communityDesc}
                      onChange={(e) => setCommunityDesc(e.target.value)}
                      placeholder="Ce qu'on partage dans ce Dum..."
                      className="px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none resize-none"
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-label text-[11px] uppercase text-light-on-surface-variant">
                        Icône ou photo perso
                      </span>
                      {communityPhotoDataUrl && (
                        <button
                          type="button"
                          onClick={() => setCommunityPhotoDataUrl("")}
                          className="font-label text-[10px] uppercase text-light-error cursor-pointer"
                        >
                          Retirer photo
                        </button>
                      )}
                    </div>
                    <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                      {ARTWORK_CATALOG.map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            setCommunityAvatarKey(item.key);
                            setCommunityPhotoDataUrl("");
                          }}
                          className={`aspect-square rounded-full overflow-hidden border-2 cursor-pointer ${
                            communityAvatarKey === item.key && !communityPhotoDataUrl
                              ? "border-light-primary ring-2 ring-pop-yellow"
                              : "border-light-on-background/40"
                          }`}
                        >
                          <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                        </button>
                      ))}
                      <label
                        title="Importer une photo pour la communauté"
                        className={`aspect-square rounded-full border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden ${
                          communityPhotoDataUrl
                            ? "border-light-primary ring-2 ring-pop-yellow bg-pop-yellow/20"
                            : "border-light-on-background/60 bg-light-surface-container-low dark:bg-dark-surface-container hover:bg-pop-yellow/25"
                        }`}
                      >
                        {communityPhotoDataUrl ? (
                          <img src={communityPhotoDataUrl} alt="Photo communauté" className="w-full h-full object-cover" />
                        ) : (
                          <Camera className="w-4 h-4" />
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => {
                            void handleCommunityPhotoSelect(e.target.files?.[0]);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-1">
                    <div className="flex items-center gap-2">
                      <span className="font-label text-[11px] uppercase text-light-on-surface-variant">
                        Couleur
                      </span>
                      {FRAME_COLORS.slice(0, 4).map((c) => (
                        <button
                          key={c.className}
                          type="button"
                          aria-label={c.label}
                          onClick={() => setCommunityAccent(c.className)}
                          className={`w-7 h-7 rounded-sm ${c.className} border-2 border-light-on-background cursor-pointer transition-transform ${
                            communityAccent === c.className ? "ring-2 ring-light-primary scale-110" : ""
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      disabled={!canSubmit}
                      onClick={() => void handleCreateCommunity()}
                      className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {posting ? "Création..." : "Créer"}
                    </button>
                  </div>
                </>
              ) : (
                /* STORY OR COMMUNITY DUM COMPOSER */
                <>
                  {/* Destination selector (Story vs a Community) */}
                  {communities.length > 0 && (
                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-on-background/40">
                      <span className="font-label text-[11px] uppercase font-bold">Publier dans :</span>
                      <select
                        value={targetCommunityId}
                        onChange={(e) => setTargetCommunityId(e.target.value)}
                        aria-label="Destination de publication"
                        className="font-label text-xs bg-transparent outline-none cursor-pointer font-bold"
                      >
                        <option value="">Ma Story (Profil)</option>
                        {communities.map((c) => (
                          <option key={c.id} value={c.id}>
                            Dum · {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* PHOTO MODE */}
                  {activeOption === "photo" && (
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
                  {activeOption === "video" && (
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
                                src={resolveSafeVideoDataUrl(preparedVideo.videoDataUrl) || undefined}
                                poster={resolveSafeImageDataUrl(preparedVideo.posterDataUrl) || undefined}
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

                  {/* MUSIC MODE */}
                  {activeOption === "track" && (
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
                      {activeOption === "track"
                        ? "Mot sur ce son (optionnel)"
                        : activeOption === "photo" || activeOption === "video"
                          ? "Légende (optionnel)"
                          : "Ton message"}
                    </label>
                    <textarea
                      id="dumpComposerText"
                      rows={activeOption === "note" || activeOption === "mood" ? 3 : 2}
                      maxLength={FIELD_LIMITS.dumpTextMax}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      placeholder={
                        activeOption === "mood"
                          ? "Ex: Ambiance studio tard le soir..."
                          : activeOption === "track"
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
                      onClick={() => void handlePublishDumpOrStory()}
                      className="min-h-[44px] px-5 py-2 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold disabled:opacity-50 cursor-pointer"
                    >
                      {posting ? "Envoi..." : compressingVideo ? `${compressionProgress}%` : "Publier"}
                    </button>
                  </div>
                </>
              )}
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}
