import {
  ArrowLeft,
  AtSign,
  Camera,
  CheckCheck,
  Cloud,
  Mic,
  MicOff,
  Music,
  Paperclip,
  Pause,
  Phone,
  PhoneOff,
  Play,
  Plus,
  Search,
  Send,
  SlidersHorizontal,
  Smile,
  Star,
  Trash2,
  UserPlus,
  UserX,
  Users,
  Video,
  VideoOff,
  Volume2,
  X
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  addDoc,
  collection,
  collectionGroup,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe
} from "firebase/firestore";
import { db } from "../firebase";
import { acquireCallStream, describeCallPermissionError, stopMediaStream } from "../utils/callPermissions";
import { PersonaOptionsModal, type PersonaOptionItem } from "../components/PersonaOptionsModal";
import { ARTWORK_CATALOG, resolveAvatarSrc } from "../constants/artwork";
import { useApp } from "../context/AppContext";
import {
  createSalon,
  deleteSalonForUser,
  deleteSalonMessage,
  fetchRecentSalonMessages,
  markSalonMessagesRead,
  removeContact,
  sendSalonMessage,
  updateSalonMeta
} from "../services/firestoreService";
import { compressImageFileToDataUrl } from "../utils/device";
import { FIELD_LIMITS, type PersonBubbleProfile, type Salon, type SalonMessage, type Sticker } from "../types/models";
import {
  createVoiceRecorderSession,
  playCallTone,
  stopVoicePlayback,
  subscribeVoicePlayback,
  toggleVoiceNotePlayback,
  type ActiveRecorderSession
} from "../utils/audioRecorder";
import { MUSIC_PRESETS } from "../utils/musicPlayer";
import { formatPresenceLabel } from "../utils/presence";
import { ComicThoughtCloud } from "../components/ComicThoughtCloud";

export function SalonScreen() {
  const {
    user,
    profile,
    settings,
    salons,
    contacts,
    communityUsers,
    presenceByUid,
    isUserOnline,
    activeSalonId,
    setActiveSalonId,
    pendingCall,
    consumePendingCall,
    messages,
    stickers,
    peopleBubbles,
    setSelectedBubblePerson,
    playingMusicId,
    togglePersonMusic,
    sendAppNotification,
    setScreen,
    showToast,
    triggerPopSound
  } = useApp();

  const [threadSearch, setThreadSearch] = useState("");
  const [threadFilter, setThreadFilter] = useState<"all" | "pinned" | "group">("all");
  const [mobileShowChat, setMobileShowChat] = useState(false);

  const [draft, setDraft] = useState("");
  const [asThoughtBubble, setAsThoughtBubble] = useState(false);
  const [showStickerDrawer, setShowStickerDrawer] = useState(false);
  const [showMentionBar, setShowMentionBar] = useState(false);
  const [showInChatSearch, setShowInChatSearch] = useState(false);
  const [inChatQuery, setInChatQuery] = useState("");
  const [confirmDeleteSalon, setConfirmDeleteSalon] = useState(false);
  const [confirmDeleteContact, setConfirmDeleteContact] = useState(false);
  const [confirmPeekDelete, setConfirmPeekDelete] = useState(false);
  const markReadKeyRef = useRef<string>("");

  // Quick New Group Modal inside Salons
  const [showNewGroupModal, setShowNewGroupModal] = useState(false);
  const [groupTitle, setGroupTitle] = useState("");
  const [groupAvatarKey, setGroupAvatarKey] = useState("street-crew");
  const [groupPhotoDataUrl, setGroupPhotoDataUrl] = useState("");
  const [groupMembers, setGroupMembers] = useState<string[]>([]);
  const [creatingGroup, setCreatingGroup] = useState(false);

  // Persona Salon Options box + Edit Salon Photo/Name/Status
  const [salonOptionsOpen, setSalonOptionsOpen] = useState(false);
  const [salonOptionPanel, setSalonOptionPanel] = useState<string | null>(null);
  const [editSalonName, setEditSalonName] = useState("");
  const [editSalonStatus, setEditSalonStatus] = useState("");
  const [editSalonAvatarKey, setEditSalonAvatarKey] = useState("kris-mascot");
  const [editSalonPhotoDataUrl, setEditSalonPhotoDataUrl] = useState("");
  const [savingSalonMeta, setSavingSalonMeta] = useState(false);

  const [peekSalonId, setPeekSalonId] = useState<string | null>(null);
  const [peekMessages, setPeekMessages] = useState<Array<{ id: string; senderName: string; text: string; type: string }>>([]);
  const [peekLoading, setPeekLoading] = useState(false);
  const peekTimerRef = useRef<number | null>(null);
  const peekSuppressClickRef = useRef(false);

  // Real Voice Note Recorder & Playback State
  const [isRecordingVoice, setIsRecordingVoice] = useState(false);
  const [voiceSeconds, setVoiceSeconds] = useState(0);
  const [voiceLevel, setVoiceLevel] = useState(0);
  const [playingVoiceId, setPlayingVoiceId] = useState<string | null>(null);
  const [localTestClip, setLocalTestClip] = useState<{ audioDataUrl: string; durationSec: number } | null>(null);
  const recorderRef = useRef<ActiveRecorderSession | null>(null);

  // Real Interactive Audio/Video Call State
  const [activeCall, setActiveCall] = useState<{
    mode: "audio" | "video";
    label?: string;
    muted: boolean;
    camOff: boolean;
    seconds: number;
    hasStream: boolean;
    hasVideoTrack: boolean;
    callId?: string;
    phase?: "ringing" | "connecting" | "active";
  } | null>(null);
  const [callMicLevel, setCallMicLevel] = useState(0);
  const callStreamRef = useRef<MediaStream | null>(null);
  const callMeterCleanupRef = useRef<(() => void) | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const [incomingCall, setIncomingCall] = useState<{
    salonId: string;
    callId: string;
    callerId: string;
    mode: "audio" | "video";
  } | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [startingCall, setStartingCall] = useState(false);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const callCtxRef = useRef<{ salonId: string; callId: string; otherUid: string; isCaller: boolean } | null>(null);
  const callDocUnsubRef = useRef<Unsubscribe | null>(null);
  const callCandidatesUnsubRef = useRef<Unsubscribe | null>(null);
  const pendingCandidatesRef = useRef<RTCIceCandidateInit[]>([]);
  const endingCallRef = useRef(false);

  const streamEndRef = useRef<HTMLDivElement | null>(null);
  const activeSalon = salons.find((s) => s.id === activeSalonId) || salons[0] || null;
  const peekSalon = useMemo(() => salons.find((s) => s.id === peekSalonId) || null, [salons, peekSalonId]);

  // For direct salons created by the other person, salon.name is MY name
  // (the creator stored their contact name for me). Always display the
  // OTHER participant instead, resolved by memberIds.
  const getSalonOtherUid = useCallback(
    (s: Salon): string | null => {
      if (!user || s.category !== "direct") return null;
      return s.memberIds.find((id) => id !== user.uid) || null;
    },
    [user?.uid]
  );

  const getSalonDisplayName = useCallback(
    (s: Salon): string => {
      const otherUid = getSalonOtherUid(s);
      if (!otherUid) return s.name;
      const otherUser = communityUsers.find((u) => u.uid === otherUid);
      if (otherUser?.displayName) return otherUser.displayName;
      const otherContact = contacts.find((c) => c.userUid === otherUid);
      if (otherContact?.name) return otherContact.name;
      const namedOther = (s.memberNames || []).find(
        (n) => n.toLowerCase() !== (profile?.displayName || "").toLowerCase()
      );
      return namedOther || s.name;
    },
    [getSalonOtherUid, communityUsers, contacts, profile?.displayName]
  );

  const getSalonAvatarSrc = useCallback(
    (s: Salon): string => {
      const otherUid = getSalonOtherUid(s);
      if (otherUid) {
        const otherUser = communityUsers.find((u) => u.uid === otherUid);
        if (otherUser) return resolveAvatarSrc(otherUser.avatarKey, otherUser.photoDataUrl);
        const otherContact = contacts.find((c) => c.userUid === otherUid);
        if (otherContact) return resolveAvatarSrc(otherContact.avatarKey, otherContact.photoDataUrl);
      }
      return resolveAvatarSrc(s.avatarKey, s.photoDataUrl);
    },
    [getSalonOtherUid, communityUsers, contacts]
  );

  const activeSalonOtherUid = activeSalon ? getSalonOtherUid(activeSalon) : null;
  const activeSalonPresence = activeSalonOtherUid ? presenceByUid?.[activeSalonOtherUid] : undefined;
  const activeSalonPresenceLabel = formatPresenceLabel(activeSalonPresence);
  const activeSalonContact = activeSalonOtherUid
    ? contacts.find((c) => c.userUid === activeSalonOtherUid) ||
      contacts.find(
        (c) => c.name.toLowerCase() === getSalonDisplayName(activeSalon!).toLowerCase()
      ) ||
      null
    : null;

  // Backfill legacy salons: older salons were created with only the owner in
  // memberIds, so other participants never received messages in realtime.
  // If I own this salon and a named member's uid is missing, patch it once.
  useEffect(() => {
    if (!activeSalon || !user || activeSalon.ownerId !== user.uid) return;
    if (!activeSalon.memberNames || activeSalon.memberNames.length === 0) return;
    const resolvedIds = activeSalon.memberNames
      .map((name) => {
        const contact = contacts.find((c) => c.name.toLowerCase() === name.toLowerCase());
        return (
          contact?.userUid ||
          communityUsers.find((u) => u.displayName.toLowerCase() === name.toLowerCase())?.uid ||
          (contact?.phone
            ? communityUsers.find(
                (u) =>
                  (u.handle || "").replace(/^@/, "").toLowerCase() ===
                  contact.phone.replace(/^@/, "").toLowerCase()
              )?.uid
            : undefined)
        );
      })
      .filter((id): id is string => Boolean(id));
    const missing = resolvedIds.filter((id) => !activeSalon.memberIds.includes(id));
    if (missing.length === 0) return;
    void updateSalonMeta(activeSalon.id, {
      memberIds: Array.from(new Set([...activeSalon.memberIds, ...missing]))
    }).catch(() => {
      // Silent: non-essential migration, will retry on next snapshot/open.
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSalon?.id, activeSalon?.ownerId, activeSalon?.memberNames, communityUsers, user?.uid]);

  useEffect(() => {
    const unsub = subscribeVoicePlayback((id) => setPlayingVoiceId(id));
    return () => {
      unsub();
      stopVoicePlayback();
    };
  }, []);

  useEffect(() => {
    streamEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeSalon?.id]);

  useEffect(() => {
    if (!isRecordingVoice) {
      setVoiceSeconds(0);
      setVoiceLevel(0);
      return;
    }
    const timer = window.setInterval(() => {
      setVoiceSeconds((s) => Math.min(300, s + 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRecordingVoice]);

  useEffect(() => {
    if (!activeCall) return;
    const timer = window.setInterval(() => {
      setActiveCall((prev) => (prev ? { ...prev, seconds: prev.seconds + 1 } : null));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [Boolean(activeCall)]);

  // Attach call stream to video preview if active
  useEffect(() => {
    if (activeCall?.mode === "video" && localVideoRef.current && callStreamRef.current) {
      localVideoRef.current.srcObject = callStreamRef.current;
      void localVideoRef.current.play().catch(() => {});
    }
  }, [activeCall?.mode, activeCall?.hasStream, activeCall?.hasVideoTrack, activeCall?.camOff]);

  // Attach incoming remote stream to the hidden audio element / remote video.
  useEffect(() => {
    if (!remoteStream) return;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = remoteStream;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = remoteStream;
  }, [remoteStream, activeCall]);

  // Cleanup recorder & call stream on unmount
  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      callMeterCleanupRef.current?.();
      callStreamRef.current?.getTracks().forEach((t) => t.stop());
      if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
    };
  }, []);

  const filteredSalons = useMemo(() => {
    const q = threadSearch.trim().toLowerCase();
    return salons.filter((s) => {
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        getSalonDisplayName(s).toLowerCase().includes(q) ||
        s.lastMessageText.toLowerCase().includes(q);
      if (!matchesSearch) return false;
      if (threadFilter === "pinned") return s.pinned;
      if (threadFilter === "group") return s.category === "group";
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [salons, threadSearch, threadFilter, getSalonDisplayName]);

  const visibleMessages = useMemo(() => {
    const q = inChatQuery.trim().toLowerCase();
    if (!q) return messages;
    return messages.filter((m) => m.text.toLowerCase().includes(q));
  }, [messages, inChatQuery]);

  // Read receipts: mark messages as read only when this conversation is
  // actually open on screen (this screen is mounted only on "salon") and
  // the viewer has read receipts enabled. Never on send.
  useEffect(() => {
    if (!activeSalonId || !user || activeSalon?.id !== activeSalonId) return;
    if (settings?.readReceipts === false) return;
    const personalOnly = (activeSalon.memberIds?.length || 0) <= 1;
    const unreadIds = messages
      .filter((m) => !m.readByOwner && (m.ownerId !== user.uid || personalOnly))
      .map((m) => m.id);
    if (unreadIds.length === 0) return;
    const key = `${activeSalonId}:${unreadIds.join(",")}`;
    if (markReadKeyRef.current === key) return;
    markReadKeyRef.current = key;
    void markSalonMessagesRead(activeSalonId, unreadIds);
  }, [messages, activeSalonId, activeSalon?.id, activeSalon?.memberIds, user?.uid, settings?.readReceipts]);

  const selfBubble = useMemo(() => peopleBubbles.find((p) => p.isSelf) || null, [peopleBubbles]);
  const activeChatBubbles = useMemo(() => peopleBubbles.filter((p) => !p.isSelf && p.hasChat), [peopleBubbles]);
  const discoverBubbles = useMemo(() => peopleBubbles.filter((p) => !p.isSelf && !p.hasChat), [peopleBubbles]);

  const conversationParticipants = useMemo(() => {
    if (!activeSalon) return [];
    const names = activeSalon.memberNames.length > 0 ? activeSalon.memberNames : [];
    const mapped = names.map((name) => {
      const matched = peopleBubbles.find((p) => p.name.toLowerCase() === name.toLowerCase());
      return (
        matched || {
          id: `participant-${name}`,
          name,
          subtitle: "Dans ce salon",
          avatarKey: activeSalon.avatarKey,
          online: true,
          hasChat: true,
          thoughtText: "",
          thoughtMusicTitle: "",
          thoughtMusicPreset: "none" as const
        }
      );
    });
    // My own profile/bubble stays OUTSIDE the discussion (top strip only):
    // never show myself in the in-conversation participants bar.
    return mapped.filter(
      (p) =>
        !p.isSelf &&
        p.userUid !== user?.uid &&
        (p.userUid || p.name.toLowerCase() !== (profile?.displayName || "").toLowerCase())
    );
  }, [activeSalon, peopleBubbles, profile?.displayName, user?.uid]);

  const watcherBubbles = useMemo(() => {
    const list = activeSalon?.watcherNames || [];
    return list.map((name) => {
      const matched = peopleBubbles.find((p) => p.name.toLowerCase() === name.toLowerCase());
      return (
        matched || {
          id: `watcher-${name}`,
          name,
          subtitle: "Regarde la discussion",
          avatarKey: activeSalon?.avatarKey || "kris-mascot",
          online: true,
          hasChat: false,
          thoughtText: "",
          thoughtMusicTitle: "",
          thoughtMusicPreset: "none" as const
        }
      );
    });
  }, [activeSalon?.watcherNames, activeSalon?.avatarKey, peopleBubbles]);

  const extractMentions = (text: string): string[] => {
    const found: string[] = [];
    const lower = text.toLowerCase();
    for (const p of peopleBubbles) {
      if (p.isSelf) continue;
      const firstWord = p.name.split(/\s+/)[0].toLowerCase();
      if (lower.includes(`@${p.name.toLowerCase()}`) || (firstWord.length > 1 && lower.includes(`@${firstWord}`))) {
        found.push(p.name);
      }
    }
    return Array.from(new Set(found));
  };

  const insertMention = (name: string) => {
    const token = `@${name.split(/\s+/)[0]} `;
    setDraft((prev) => (prev.endsWith(" ") || prev === "" ? `${prev}${token}` : `${prev} ${token}`));
    setShowMentionBar(false);
    triggerPopSound("tap");
  };

  const closePeek = () => {
    if (peekTimerRef.current) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
    setPeekSalonId(null);
    setPeekMessages([]);
    setPeekLoading(false);
    setConfirmPeekDelete(false);
  };

  const openPeek = async (salonId: string) => {
    setPeekSalonId(salonId);
    setConfirmPeekDelete(false);
    setPeekLoading(true);
    setPeekMessages([]);
    peekSuppressClickRef.current = true;
    try {
      const items = await fetchRecentSalonMessages(salonId, 6);
      setPeekMessages(items.map(({ id, senderName, text, type }) => ({ id, senderName, text, type })));
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Aperçu indisponible.");
      setPeekSalonId(null);
    } finally {
      setPeekLoading(false);
    }
  };

  const startPeekPress = (salonId: string) => {
    if (peekTimerRef.current) window.clearTimeout(peekTimerRef.current);
    peekTimerRef.current = window.setTimeout(() => {
      void openPeek(salonId);
    }, 420);
  };

  const cancelPeekPress = () => {
    if (peekTimerRef.current) {
      window.clearTimeout(peekTimerRef.current);
      peekTimerRef.current = null;
    }
  };

  const handleSelectSalon = (id: string) => {
    if (peekSuppressClickRef.current) {
      peekSuppressClickRef.current = false;
      return;
    }
    setActiveSalonId(id);
    setMobileShowChat(true);
    setConfirmDeleteSalon(false);
    triggerPopSound("tap");
  };

  const handleCreatePersonalSpace = async () => {
    if (!user) return;
    const existing = salons.find((s) => s.name === "Mon espace perso" && s.memberNames.length === 0);
    if (existing) {
      setActiveSalonId(existing.id);
      setMobileShowChat(true);
      return;
    }
    try {
      const id = await createSalon(user.uid, {
        name: "Mon espace perso",
        statusText: "Notes, audio & bulles",
        category: "direct",
        avatarKey: profile?.avatarKey || "kris-mascot",
        memberNames: []
      });
      setActiveSalonId(id);
      setMobileShowChat(true);
      triggerPopSound("sticker");
      showToast("Espace perso prêt !");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Création de l'espace perso impossible.");
    }
  };

  const attachCallMicMeter = (stream: MediaStream | null) => {
    callMeterCleanupRef.current?.();
    callMeterCleanupRef.current = null;
    setCallMicLevel(0);
    if (!stream || stream.getAudioTracks().length === 0) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);
      const timer = window.setInterval(() => {
        analyser.getByteFrequencyData(buf);
        const avg = buf.reduce((acc, v) => acc + v, 0) / Math.max(1, buf.length);
        setCallMicLevel(Math.min(1, avg / 85));
      }, 90);
      callMeterCleanupRef.current = () => {
        window.clearInterval(timer);
        void ctx.close().catch(() => {});
      };
    } catch {
      // meter optional
    }
  };

  // --- WebRTC 1-to-1 calling over Firestore signaling ---
  const cleanupPeerCall = useCallback((opts?: { signalingEnd?: boolean; silent?: boolean }) => {
    const ctx = callCtxRef.current;
    callDocUnsubRef.current?.();
    callDocUnsubRef.current = null;
    callCandidatesUnsubRef.current?.();
    callCandidatesUnsubRef.current = null;
    pendingCandidatesRef.current = [];
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // already closed
      }
      pcRef.current = null;
    }
    setRemoteStream(null);
    if (opts?.signalingEnd && ctx) {
      endingCallRef.current = true;
      const callRef = doc(db, "salons", ctx.salonId, "calls", ctx.callId);
      void (async () => {
        try {
          await updateDoc(callRef, { status: "ended", updatedAt: serverTimestamp() });
        } catch {
          // doc may already be gone
        }
        try {
          await deleteDoc(callRef);
        } catch {
          // best effort cleanup
        }
      })();
    }
    callCtxRef.current = null;
  }, []);

  const flushPendingCandidates = useCallback((pc: RTCPeerConnection) => {
    const pending = pendingCandidatesRef.current;
    pendingCandidatesRef.current = [];
    for (const cand of pending) {
      void pc.addIceCandidate(cand).catch(() => {});
    }
  }, []);

  const subscribeCallDoc = useCallback(
    (salonId: string, callId: string, isCaller: boolean) => {
      callDocUnsubRef.current?.();
      const callRef = doc(db, "salons", salonId, "calls", callId);
      callDocUnsubRef.current = onSnapshot(
        callRef,
        (snap) => {
          const pc = pcRef.current;
          if (!snap.exists()) {
            if (!endingCallRef.current && pc) {
              cleanupPeerCall({ silent: true });
              stopMediaStream(callStreamRef.current);
              callStreamRef.current = null;
              setActiveCall(null);
              showToast("Appel terminé.");
            }
            return;
          }
          const data = snap.data() as {
            status?: string;
            offer?: RTCSessionDescriptionInit;
            answer?: RTCSessionDescriptionInit;
          };
          if (data.status === "declined") {
            if (!endingCallRef.current) {
              endingCallRef.current = true;
              cleanupPeerCall({ signalingEnd: true });
              stopMediaStream(callStreamRef.current);
              callStreamRef.current = null;
              callMeterCleanupRef.current?.();
              callMeterCleanupRef.current = null;
              setActiveCall(null);
              showToast("Appel refusé.");
            }
            return;
          }
          if (data.status === "ended") {
            if (!endingCallRef.current && pc) {
              cleanupPeerCall({ silent: true });
              stopMediaStream(callStreamRef.current);
              callStreamRef.current = null;
              setActiveCall(null);
              showToast("Appel terminé.");
            }
            return;
          }
          if (!pc) return;
          // Callee: apply (possibly renegotiated) offer and answer it.
          if (!isCaller && data.offer?.sdp && pc.remoteDescription?.sdp !== data.offer.sdp) {
            void (async () => {
              try {
                await pc.setRemoteDescription(data.offer as RTCSessionDescriptionInit);
                flushPendingCandidates(pc);
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                await updateDoc(callRef, {
                  answer: { type: answer.type, sdp: answer.sdp },
                  status: "active",
                  updatedAt: serverTimestamp()
                });
                setActiveCall((prev) => (prev ? { ...prev, phase: "active" } : null));
              } catch {
                // remote end will clean up
              }
            })();
            return;
          }
          // Caller: apply answer when it changes.
          if (data.answer?.sdp && pc.remoteDescription?.sdp !== data.answer.sdp) {
            void pc
              .setRemoteDescription(data.answer as RTCSessionDescriptionInit)
              .then(() => {
                flushPendingCandidates(pc);
                setActiveCall((prev) => (prev ? { ...prev, phase: "active" } : null));
              })
              .catch(() => {});
          }
        },
        () => {
          // listener errors are non-fatal; staleness/expiry handled by cleanup
        }
      );
    },
    [cleanupPeerCall, flushPendingCandidates, showToast]
  );

  const subscribeCandidates = useCallback(
    (salonId: string, callId: string, otherUid: string) => {
      callCandidatesUnsubRef.current?.();
      const q = query(
        collection(db, "salons", salonId, "calls", callId, "candidates"),
        where("senderId", "==", otherUid)
      );
      callCandidatesUnsubRef.current = onSnapshot(
        q,
        (snap) => {
          const pc = pcRef.current;
          for (const change of snap.docChanges()) {
            if (change.type !== "added") continue;
            const cand = (change.doc.data() as { candidate?: RTCIceCandidateInit }).candidate;
            if (!cand) continue;
            if (pc && pc.remoteDescription) {
              void pc.addIceCandidate(cand).catch(() => {});
            } else {
              pendingCandidatesRef.current.push(cand);
            }
          }
        },
        () => {}
      );
    },
    []
  );

  const setupPeerConnection = useCallback(
    (stream: MediaStream, salonId: string, callId: string, otherUid: string, isCaller: boolean) => {
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      pcRef.current = pc;
      callCtxRef.current = { salonId, callId, otherUid, isCaller };
      endingCallRef.current = false;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      pc.ontrack = (event) => {
        if (event.streams[0]) setRemoteStream(event.streams[0]);
      };
      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        void addDoc(collection(db, "salons", salonId, "calls", callId, "candidates"), {
          candidate: JSON.parse(JSON.stringify(event.candidate.toJSON())) as RTCIceCandidateInit,
          senderId: user?.uid || "",
          createdAt: serverTimestamp()
        }).catch(() => {});
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed" || pc.connectionState === "disconnected") {
          // ICE disconnected may recover; failed is terminal for this call.
          if (pc.connectionState === "failed") {
            cleanupPeerCall({ signalingEnd: true });
            stopMediaStream(callStreamRef.current);
            callStreamRef.current = null;
            setActiveCall(null);
            showToast("Appel interrompu (connexion).");
          }
        }
      };
      subscribeCallDoc(salonId, callId, isCaller);
      subscribeCandidates(salonId, callId, otherUid);
      return pc;
    },
    [cleanupPeerCall, subscribeCallDoc, subscribeCandidates, showToast, user?.uid]
  );

  const handleStartCall = async (mode: "audio" | "video", customLabel?: string) => {
    if (startingCall || activeCall) return;
    setStartingCall(true);
    setMobileShowChat(true);
    try {
      // 1) Ask the phone/browser for mic (and camera for video) FIRST.
      //    On Android this triggers the system permission dialog. If the
      //    microphone is refused, do not start a fake call.
      const perm = await acquireCallStream(mode);
      if (!perm.stream || !perm.audioGranted) {
        showToast(perm.error || "Permission micro refusée : appel annulé.");
        return;
      }
      const effectiveMode: "audio" | "video" = perm.videoGranted ? mode : "audio";
      if (perm.error) showToast(perm.error);

      callMeterCleanupRef.current?.();
      callMeterCleanupRef.current = null;
      stopMediaStream(callStreamRef.current);
      callStreamRef.current = perm.stream;
      attachCallMicMeter(perm.stream);
      const hasVideoTrack = perm.stream.getVideoTracks().length > 0;

      const salonForCall = activeSalon;
      const otherUid = salonForCall ? getSalonOtherUid(salonForCall) : null;

      setActiveCall({
        mode: effectiveMode,
        label: customLabel,
        muted: false,
        camOff: effectiveMode !== "video" || !hasVideoTrack,
        seconds: 0,
        hasStream: true,
        hasVideoTrack,
        phase: otherUid ? "ringing" : "active"
      });

      // 2) Real 1-to-1 call when there is another participant.
      if (salonForCall && otherUid && user) {
        try {
          playCallTone("ring");
          const callRef = doc(collection(db, "salons", salonForCall.id, "calls"));
          const pc = setupPeerConnection(perm.stream, salonForCall.id, callRef.id, otherUid, true);
          await setDoc(callRef, {
            callerId: user.uid,
            calleeId: otherUid,
            mode: effectiveMode,
            status: "ringing",
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp()
          });
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          await updateDoc(callRef, {
            offer: { type: offer.type, sdp: offer.sdp },
            updatedAt: serverTimestamp()
          });
          setActiveCall((prev) => (prev ? { ...prev, callId: callRef.id } : null));
        } catch {
          cleanupPeerCall({ silent: true });
          stopMediaStream(callStreamRef.current);
          callStreamRef.current = null;
          (callMeterCleanupRef.current as (() => void) | null)?.();
          callMeterCleanupRef.current = null;
          setActiveCall(null);
          showToast("Impossible de lancer l'appel. Réessaie.");
        }
        return;
      }

      // Personal space / group / no resolved other: local preview call only.
      if (salonForCall?.category === "direct" && !otherUid && customLabel) {
        showToast("Correspondant introuvable pour cet appel : aperçu local uniquement.");
      }
    } finally {
      setStartingCall(false);
    }
  };

  const handleAcceptIncomingCall = async () => {
    if (!incomingCall || !user) return;
    const { salonId, callId, callerId, mode } = incomingCall;
    setStartingCall(true);
    try {
      const perm = await acquireCallStream(mode);
      if (!perm.stream || !perm.audioGranted) {
        showToast(perm.error || "Permission micro refusée : appel annulé.");
        return;
      }
      const effectiveMode: "audio" | "video" = perm.videoGranted ? mode : "audio";
      if (perm.error) showToast(perm.error);
      stopMediaStream(callStreamRef.current);
      callStreamRef.current = perm.stream;
      attachCallMicMeter(perm.stream);
      setMobileShowChat(true);
      setActiveSalonId(salonId);
      const callRef = doc(db, "salons", salonId, "calls", callId);
      const snap = await getDoc(callRef);
      if (!snap.exists()) {
        showToast("Cet appel a déjà pris fin.");
        stopMediaStream(perm.stream);
        callStreamRef.current = null;
        setActiveCall(null);
        return;
      }
      const pc = setupPeerConnection(perm.stream, salonId, callId, callerId, false);
      const offer = (snap.data() as { offer?: RTCSessionDescriptionInit }).offer;
      if (!offer?.sdp) throw new Error("Offre d'appel manquante");
      await pc.setRemoteDescription(offer);
      flushPendingCandidates(pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await updateDoc(callRef, {
        answer: { type: answer.type, sdp: answer.sdp },
        status: "active",
        updatedAt: serverTimestamp()
      });
      const callerName =
        communityUsers.find((u) => u.uid === callerId)?.displayName ||
        contacts.find((c) => c.userUid === callerId)?.name ||
        "Correspondant";
      setActiveCall({
        mode: effectiveMode,
        label: callerName,
        muted: false,
        camOff: effectiveMode !== "video" || perm.stream.getVideoTracks().length === 0,
        seconds: 0,
        hasStream: true,
        hasVideoTrack: perm.stream.getVideoTracks().length > 0,
        callId,
        phase: "active"
      });
      setIncomingCall(null);
    } catch {
      cleanupPeerCall({ silent: true });
      stopMediaStream(callStreamRef.current);
      callStreamRef.current = null;
      setActiveCall(null);
      showToast("Impossible de rejoindre l'appel.");
    } finally {
      setStartingCall(false);
    }
  };

  const handleDeclineIncomingCall = () => {
    if (!incomingCall) return;
    const { salonId, callId } = incomingCall;
    setIncomingCall(null);
    playCallTone("end");
    void (async () => {
      try {
        await updateDoc(doc(db, "salons", salonId, "calls", callId), {
          status: "declined",
          updatedAt: serverTimestamp()
        });
      } catch {
        // caller timeout will clean up
      }
    })();
  };

  useEffect(() => {
    if (!pendingCall) return;
    const req = pendingCall;
    consumePendingCall();
    void handleStartCall(req.mode, req.label);
  }, [pendingCall, consumePendingCall]);

  // Incoming calls ringing for me (any of my direct salons).
  useEffect(() => {
    if (!user) return;
    const q = query(collectionGroup(db, "calls"), where("calleeId", "==", user.uid));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        const ringing = snap.docs
          .map((d) => {
            const data = d.data() as {
              callerId?: string;
              mode?: "audio" | "video";
              status?: string;
              createdAt?: { toMillis?: () => number };
            };
            const salonId = d.ref.parent.parent?.id || "";
            return {
              salonId,
              callId: d.id,
              callerId: data.callerId || "",
              mode: data.mode === "video" ? ("video" as const) : ("audio" as const),
              status: data.status,
              createdMs: data.createdAt?.toMillis?.() ?? 0
            };
          })
          .filter(
            (c) =>
              c.status === "ringing" &&
              c.callerId &&
              c.callerId !== user.uid &&
              now - c.createdMs < 120_000
          )[0];
        setIncomingCall(ringing ? { salonId: ringing.salonId, callId: ringing.callId, callerId: ringing.callerId, mode: ringing.mode } : null);
      },
      () => {
        // signaling listener unavailable (rules/index): outgoing calls still work
      }
    );
    return () => unsub();
  }, [user?.uid]);

  const handleToggleCallMute = () => {
    setActiveCall((prev) => {
      if (!prev) return null;
      const nextMuted = !prev.muted;
      callStreamRef.current?.getAudioTracks().forEach((t) => {
        t.enabled = !nextMuted;
      });
      return { ...prev, muted: nextMuted };
    });
  };

  const handleToggleCallCam = async () => {
    if (!activeCall) return;
    if (activeCall.mode === "audio" || !activeCall.hasVideoTrack) {
      // Ask for camera permission explicitly; on failure keep the audio call.
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        showToast("Caméra non disponible sur cet appareil.");
        return;
      }
      try {
        const camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" } });
        const track = camStream.getVideoTracks()[0];
        if (!track) {
          stopMediaStream(camStream);
          showToast("Aucune caméra détectée.");
          return;
        }
        const existingAudio = callStreamRef.current?.getAudioTracks()[0];
        const merged = new MediaStream([track]);
        if (existingAudio) merged.addTrack(existingAudio);
        callStreamRef.current = merged;
        const pc = pcRef.current;
        const ctx = callCtxRef.current;
        if (pc && ctx) {
          pc.addTrack(track, merged);
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            await updateDoc(doc(db, "salons", ctx.salonId, "calls", ctx.callId), {
              offer: { type: offer.type, sdp: offer.sdp },
              updatedAt: serverTimestamp()
            });
          } catch {
            // renegotiation failed: local preview still works
          }
        }
        setActiveCall((prev) =>
          prev ? { ...prev, mode: "video", camOff: false, hasStream: true, hasVideoTrack: true } : null
        );
      } catch (error) {
        showToast(describeCallPermissionError(error));
      }
      return;
    }

    setActiveCall((prev) => {
      if (!prev) return null;
      const nextCamOff = !prev.camOff;
      callStreamRef.current?.getVideoTracks().forEach((t) => {
        t.enabled = !nextCamOff;
      });
      return { ...prev, camOff: nextCamOff };
    });
  };

  const handleEndCall = () => {
    endingCallRef.current = true;
    cleanupPeerCall({ signalingEnd: true });
    callMeterCleanupRef.current?.();
    callMeterCleanupRef.current = null;
    stopMediaStream(callStreamRef.current);
    callStreamRef.current = null;
    setActiveCall(null);
    setCallMicLevel(0);
    playCallTone("end");
  };

  const handleStartVoiceRecording = async () => {
    recorderRef.current?.cancel();
    setIsRecordingVoice(true);
    const session = await createVoiceRecorderSession((lvl) => setVoiceLevel(lvl));
    recorderRef.current = session;
    if (!session.hasRealMic) {
      showToast("Micro indisponible — mode note audio synthétique.");
    }
  };

  const handleCancelVoiceRecording = () => {
    recorderRef.current?.cancel();
    recorderRef.current = null;
    setIsRecordingVoice(false);
  };

  const handleSendVoiceNote = async () => {
    const session = recorderRef.current;
    recorderRef.current = null;
    setIsRecordingVoice(false);

    const res = session
      ? await session.stop()
      : { durationSec: Math.max(1, voiceSeconds), audioDataUrl: "", usedFallbackSynth: true };

    if (!activeSalon || !user || !profile) {
      setLocalTestClip({ audioDataUrl: res.audioDataUrl, durationSec: res.durationSec });
      triggerPopSound("send");
      showToast("Note vocale prête à écouter !");
      return;
    }

    try {
      await sendSalonMessage(user.uid, activeSalon.id, profile.displayName, profile.avatarKey, {
        type: "audio",
        text: `Note vocale · ${res.durationSec}s`,
        audioDurationSec: res.durationSec,
        audioDataUrl: res.audioDataUrl,
        readByOwner: settings?.readReceipts ?? true
      });
      triggerPopSound("send");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Envoi de la note vocale impossible.");
    }
  };

  const handleSendText = async () => {
    if (!user || !profile || !activeSalon || !draft.trim()) return;
    const text = draft.trim();
    const mentions = extractMentions(text);
    const wasThought = asThoughtBubble;
    setDraft("");
    setShowMentionBar(false);

    try {
      await sendSalonMessage(user.uid, activeSalon.id, profile.displayName, profile.avatarKey, {
        type: wasThought ? "thought" : "text",
        text,
        mentions,
        currentWatchers: activeSalon.watcherNames || [],
        readByOwner: settings?.readReceipts ?? true
      });

      setAsThoughtBubble(false);
      triggerPopSound(wasThought ? "sticker" : "send");
      if (mentions.length > 0) {
        showToast(`${mentions.join(", ")} regarde maintenant le salon !`);
        sendAppNotification(`Mention dans ${activeSalon.name}`, `${mentions.join(", ")} a été mentionné.`, true);
      }
    } catch (err) {
      setDraft(text);
      showToast(err instanceof Error ? err.message : "Envoi du message impossible.");
    }
  };

  const handleSendSticker = async (st: Sticker) => {
    if (!user || !profile || !activeSalon) return;
    setShowStickerDrawer(false);
    try {
      await sendSalonMessage(user.uid, activeSalon.id, profile.displayName, profile.avatarKey, {
        type: "sticker",
        text: st.tag,
        stickerTag: st.tag,
        stickerFrameClass: st.frameClass,
        stickerImgKey: st.imgKey,
        stickerPhotoDataUrl: st.photoDataUrl || "",
        readByOwner: settings?.readReceipts ?? true
      });
      triggerPopSound("sticker");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Envoi du sticker impossible.");
    }
  };

  const openSalonOptionsMenu = (directPanel?: string) => {
    if (!activeSalon) return;
    setEditSalonName(activeSalon.name);
    setEditSalonStatus(activeSalon.statusText || "");
    setEditSalonAvatarKey(activeSalon.avatarKey || "kris-mascot");
    setEditSalonPhotoDataUrl(activeSalon.photoDataUrl || "");
    setSalonOptionPanel(directPanel ?? null);
    setSalonOptionsOpen(true);
    triggerPopSound("tap");
  };

  const handleEditSalonPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setEditSalonPhotoDataUrl(dataUrl);
      triggerPopSound("sticker");
    } catch {
      showToast("Image non reconnue.");
    }
  };

  const handleSaveSalonMeta = async () => {
    if (!activeSalon || savingSalonMeta) return;
    setSavingSalonMeta(true);
    try {
      await updateSalonMeta(activeSalon.id, {
        name: editSalonName.trim() || activeSalon.name,
        statusText: editSalonStatus.trim(),
        avatarKey: editSalonAvatarKey,
        photoDataUrl: editSalonPhotoDataUrl
      });
      setSalonOptionsOpen(false);
      setSalonOptionPanel(null);
      triggerPopSound("sticker");
      showToast("Salon mis à jour !");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Mise à jour du salon impossible.");
    } finally {
      setSavingSalonMeta(false);
    }
  };

  const salonPersonaOptions: PersonaOptionItem[] = activeSalon
    ? [
        ...(activeSalon.ownerId === user?.uid
          ? [
              {
                id: "personnaliser",
                label: "PERSONNALISER",
                hint: "Changer le nom, statut, icône ou photo perso du salon",
                accentClass: "bg-pop-yellow",
                icon: SlidersHorizontal
              }
            ]
          : []),
        {
          id: "rechercher",
          label: "RECHERCHER",
          hint: "Filtrer les messages dans cette discussion",
          accentClass: "bg-pop-pink",
          icon: Search,
          directAction: true
        },
        {
          id: "favori",
          label: activeSalon.pinned ? "RETIRER FAVORI" : "ÉPINGLER",
          hint: "Épingler ou désépingler ce salon en favoris",
          accentClass: "bg-pop-yellow",
          icon: Star,
          directAction: true
        },
        {
          id: "audio",
          label: "APPEL AUDIO",
          hint: "Lancer un appel vocal dans le salon",
          accentClass: "bg-pop-pink",
          icon: Phone,
          directAction: true
        },
        {
          id: "video",
          label: "APPEL VIDÉO",
          hint: "Lancer un appel vidéo en direct",
          accentClass: "bg-pop-yellow",
          icon: Video,
          directAction: true
        },
        ...(activeSalonContact
          ? [
              {
                id: "supprimer-contact",
                label: "SUPPRIMER LE CONTACT",
                hint: `Retirer ${activeSalonContact.name} de tes contacts`,
                accentClass: "bg-pop-pink",
                icon: UserX,
                directAction: true
              }
            ]
          : []),
        {
          id: "supprimer",
          label: activeSalon.ownerId === user?.uid ? "SUPPRIMER LE SALON" : "QUITTER LA CONVERSATION",
          hint:
            activeSalon.ownerId === user?.uid
              ? "Supprimer ce salon de discussion pour tout le monde"
              : "Retirer cette conversation de ta liste",
          accentClass: "bg-pop-pink",
          icon: Trash2,
          directAction: true
        }
      ]
    : [];

  const handleDismissWatcher = async (name: string) => {
    if (!activeSalon) return;
    const next = (activeSalon.watcherNames || []).filter((w) => w !== name);
    try {
      await updateSalonMeta(activeSalon.id, { watcherNames: next });
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Impossible de retirer cet observateur.");
    }
  };

  const handleGroupPhotoUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setGroupPhotoDataUrl(dataUrl);
      triggerPopSound("tap");
    } catch {
      showToast("Impossible de lire cette image.");
    }
  };

  const handleCreateQuickGroup = async () => {
    if (!user || !groupTitle.trim() || creatingGroup) return;
    setCreatingGroup(true);
    try {
      const members = groupMembers;
      const memberIds = members
        .map(
          (name) =>
            contacts.find((c) => c.name.toLowerCase() === name.toLowerCase())?.userUid ||
            communityUsers.find((u) => u.displayName.toLowerCase() === name.toLowerCase())?.uid
        )
        .filter((id): id is string => Boolean(id));
      const id = await createSalon(user.uid, {
        name: groupTitle.trim(),
        statusText: members.length > 0 ? `${members.length} membre${members.length > 1 ? "s" : ""}` : "Groupe ouvert",
        category: "group",
        avatarKey: groupAvatarKey,
        photoDataUrl: groupPhotoDataUrl,
        memberNames: members,
        memberIds
      });
      setActiveSalonId(id);
      setMobileShowChat(true);
      setShowNewGroupModal(false);
      setGroupTitle("");
      setGroupMembers([]);
      setGroupPhotoDataUrl("");
      triggerPopSound("sticker");
      showToast("Groupe créé !");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Création du groupe impossible.");
    } finally {
      setCreatingGroup(false);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const renderPersonStripCard = (person: PersonBubbleProfile, variant: "self" | "chat" | "discover") => {
    const playKey = `person-${person.id}`;
    const isPlaying = playingMusicId === playKey;
    return (
      <div key={person.id} className="shrink-0 relative min-w-[116px] h-[104px] flex items-end">
        <button
          type="button"
          onClick={() => {
            triggerPopSound("tap");
            setSelectedBubblePerson(person);
          }}
          className="flex flex-col items-center gap-1 group cursor-pointer z-10"
        >
          <div
            className={`w-11 h-11 rounded-full overflow-hidden border-2 transition-transform group-hover:-translate-y-0.5 ${
              variant === "self"
                ? "border-light-primary ring-2 ring-pop-pink"
                : variant === "chat"
                  ? "border-light-on-background dark:border-dark-outline"
                  : "border-dashed border-light-on-background/60 dark:border-dark-outline/70 opacity-90"
            }`}
          >
            <img
              src={resolveAvatarSrc(person.avatarKey, person.photoDataUrl)}
              alt={person.name}
              className="w-full h-full object-cover"
            />
          </div>
          <span className="font-label text-[10px] truncate max-w-[72px] text-center">
            {variant === "self" ? "Ma bulle" : person.name.split(/\s+/)[0]}
          </span>
        </button>

        <div className="absolute left-[30px] bottom-[22px] z-20 pointer-events-auto">
          <ComicThoughtCloud
            person={person}
            isPlaying={isPlaying}
            highlight={variant !== "discover"}
            onOpenModal={() => {
              triggerPopSound("tap");
              setSelectedBubblePerson(person);
            }}
            onToggleMusic={() =>
              togglePersonMusic(playKey, person.thoughtMusicPreset, {
                url: person.thoughtMusicUrl,
                title: person.thoughtMusicTitle,
                personName: person.name
              })
            }
          />
        </div>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col h-[calc(100dvh-6.5rem)] lg:h-[calc(100dvh-2.6rem)] overflow-hidden">
      {/* Active Call HUD (Visible on mobile & desktop, even with 0 friends or on directory tab) */}
      {activeCall && (
        <div className="px-3 sm:px-4 py-2.5 sm:py-3 bg-pop-pink text-light-on-background border-b-2 border-light-on-background flex flex-wrap items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
            {remoteStream && activeCall.mode === "video" ? (
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-24 h-16 sm:w-32 sm:h-20 rounded-md object-cover border-2 border-light-on-background bg-black shrink-0"
              />
            ) : activeCall.mode === "video" && activeCall.hasVideoTrack && !activeCall.camOff ? (
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-20 h-14 sm:w-24 sm:h-16 rounded-md object-cover border-2 border-light-on-background bg-black shrink-0"
              />
            ) : (
              <img
                src={resolveAvatarSrc(activeSalon?.avatarKey || profile?.avatarKey, profile?.photoDataUrl)}
                alt="Appel"
                className="w-10 h-10 sm:w-11 sm:h-11 rounded-md object-cover border-2 border-light-on-background shrink-0"
              />
            )}
            <div className="min-w-0">
              <div className="font-title font-bold text-xs sm:text-sm truncate">
                {activeCall.mode === "video" ? "Appel vidéo" : "Appel audio"}
                {activeCall.label || activeSalon?.name ? ` · ${activeCall.label || activeSalon?.name}` : ""}
                {activeCall.phase === "ringing" ? " · Sonnerie…" : activeCall.phase === "connecting" ? " · Connexion…" : ""} ·{" "}
                {formatTimer(activeCall.seconds)}
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="font-label text-[11px] uppercase">
                  {activeCall.muted ? "Micro coupé" : activeCall.hasStream ? "Micro actif" : "Audio local"}
                </span>
                {!activeCall.muted && activeCall.hasStream && (
                  <div className="flex items-center gap-0.5 h-3">
                    {[0.5, 0.9, 0.7, 1].map((mult, idx) => (
                      <span
                        key={idx}
                        className="w-1 bg-light-on-background rounded-full transition-all"
                        style={{
                          height: `${Math.max(3, Math.round(12 * Math.max(0.2, callMicLevel) * mult))}px`
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              aria-label="Tester sonnerie"
              title="Tester sonnerie"
              onClick={() => playCallTone("ring")}
              className="w-10 h-10 sm:w-9 sm:h-9 rounded-md bg-white border-2 border-light-on-background flex items-center justify-center cursor-pointer"
            >
              <Volume2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              aria-label={activeCall.muted ? "Réactiver le micro" : "Couper le micro"}
              title={activeCall.muted ? "Réactiver micro" : "Couper micro"}
              onClick={handleToggleCallMute}
              className={`w-10 h-10 sm:w-9 sm:h-9 rounded-md border-2 border-light-on-background flex items-center justify-center cursor-pointer ${
                activeCall.muted ? "bg-pop-yellow" : "bg-white"
              }`}
            >
              {activeCall.muted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="button"
              aria-label={activeCall.mode === "video" && !activeCall.camOff ? "Couper la caméra" : "Activer la caméra"}
              title={activeCall.mode === "video" && !activeCall.camOff ? "Couper caméra" : "Activer caméra"}
              onClick={() => void handleToggleCallCam()}
              className={`w-10 h-10 sm:w-9 sm:h-9 rounded-md border-2 border-light-on-background flex items-center justify-center cursor-pointer ${
                activeCall.mode === "video" && !activeCall.camOff ? "bg-pop-yellow" : "bg-white"
              }`}
            >
              {activeCall.mode === "video" && !activeCall.camOff ? (
                <Video className="w-4 h-4" />
              ) : (
                <VideoOff className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={handleEndCall}
              className="h-10 sm:h-9 px-3 sm:px-3.5 rounded-md bg-light-error text-white border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              <span>Fin</span>
            </button>
          </div>
        </div>
      )}

      {/* Incoming call banner */}
      {incomingCall && !activeCall && (
        <div className="px-3 sm:px-4 py-3 bg-pop-yellow text-light-on-background border-b-2 border-light-on-background flex flex-wrap items-center justify-between gap-2.5 shrink-0 pop-3d-in">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-10 h-10 rounded-full bg-light-surface-container-lowest border-2 border-light-on-background flex items-center justify-center shrink-0">
              {incomingCall.mode === "video" ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
            </span>
            <div className="min-w-0">
              <p className="font-title text-sm font-bold truncate">
                {communityUsers.find((u) => u.uid === incomingCall.callerId)?.displayName ||
                  contacts.find((c) => c.userUid === incomingCall.callerId)?.name ||
                  "Appel entrant"}
              </p>
              <p className="font-label text-[10px] uppercase font-bold opacity-80">
                {incomingCall.mode === "video" ? "Appel vidéo entrant" : "Appel audio entrant"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDeclineIncomingCall}
              className="min-h-[40px] px-3.5 py-2 rounded-md bg-light-error text-white border-2 border-light-on-background font-label text-xs uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PhoneOff className="w-4 h-4" />
              Refuser
            </button>
            <button
              type="button"
              disabled={startingCall}
              onClick={() => void handleAcceptIncomingCall()}
              className="min-h-[40px] px-3.5 py-2 rounded-md bg-emerald-500 text-white border-2 border-light-on-background font-label text-xs uppercase font-bold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
            >
              <Phone className="w-4 h-4" />
              {startingCall ? "..." : "Accepter"}
            </button>
          </div>
        </div>
      )}

      {/* Top Strip: Self + Active Discussions + Discover Profiles */}
      <div className="px-3 sm:px-4 pt-2 pb-2 border-b-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low flex items-end gap-3 sm:gap-4 overflow-x-auto shrink-0">
        {selfBubble && renderPersonStripCard(selfBubble, "self")}

        {activeChatBubbles.length > 0 && (
          <div className="flex items-end gap-3 pl-3 border-l-2 border-light-outline-variant/60 dark:border-dark-outline-variant">
            {activeChatBubbles.map((p) => renderPersonStripCard(p, "chat"))}
          </div>
        )}

        {discoverBubbles.length > 0 && (
          <div className="flex items-end gap-3 pl-3 border-l-2 border-dashed border-light-outline-variant/70 dark:border-dark-outline-variant">
            {discoverBubbles.map((p) => renderPersonStripCard(p, "discover"))}
          </div>
        )}

        {activeChatBubbles.length === 0 && discoverBubbles.length === 0 && (
          <div className="flex items-center gap-2 pb-1 pl-2 border-l-2 border-light-outline-variant/60 dark:border-dark-outline-variant">
            {selfBubble && !selfBubble.thoughtText && (
              <button
                type="button"
                onClick={() => setSelectedBubblePerson(selfBubble)}
                className="px-3 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-[11px] uppercase font-bold whitespace-nowrap cursor-pointer"
              >
                + Ma bulle de pensée
              </button>
            )}
            <button
              type="button"
              onClick={() => setScreen("contacts")}
              className="px-3 py-1.5 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline font-label text-[11px] uppercase font-semibold whitespace-nowrap cursor-pointer"
            >
              + Ajouter des amis
            </button>
          </div>
        )}
      </div>

      {/* Main Split Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Directory Column */}
        <section
          aria-label="Liste des salons"
          className={`${
            mobileShowChat ? "hidden lg:flex" : "flex"
          } w-full lg:w-76 xl:w-84 shrink-0 flex-col border-r-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low`}
        >
          <div className="p-3.5 border-b-2 border-light-outline-variant/50 dark:border-dark-outline-variant flex items-center justify-between gap-2">
            <h1 className="font-headline text-lg font-extrabold">Salons</h1>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowNewGroupModal(true)}
                className="px-2.5 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-[11px] uppercase font-bold inline-flex items-center gap-1 hover:-translate-y-0.5 transition-transform cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Groupe</span>
              </button>
              <button
                type="button"
                onClick={() => setScreen("contacts")}
                aria-label="Contacts"
                title="Ajouter un contact"
                className="p-1.5 rounded-md border-2 border-light-on-background dark:border-dark-outline hover:bg-pop-pink hover:text-light-on-background cursor-pointer"
              >
                <Users className="w-4 h-4" />
              </button>
            </div>
          </div>

          {salons.length > 0 && (
            <div className="p-3 border-b border-light-outline-variant/40 dark:border-dark-outline-variant flex flex-col gap-2">
              <label className="flex items-center gap-2 px-3 py-2 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border border-light-on-background/40 dark:border-dark-outline">
                <Search className="w-4 h-4 text-light-on-surface-variant shrink-0" />
                <input
                  type="search"
                  value={threadSearch}
                  onChange={(e) => setThreadSearch(e.target.value)}
                  placeholder="Rechercher..."
                  className="w-full bg-transparent outline-none text-sm"
                />
              </label>

              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: "all", label: "Tous" },
                    { id: "pinned", label: "Favoris" },
                    { id: "group", label: "Groupes" }
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setThreadFilter(f.id)}
                    className={`py-1 rounded-sm font-label text-[11px] uppercase cursor-pointer ${
                      threadFilter === f.id
                        ? "bg-pop-pink text-light-on-background font-bold border border-light-on-background"
                        : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1.5">
            {salons.length === 0 ? (
              <div className="p-3 sm:p-5 text-center flex flex-col items-center gap-3 my-auto w-full">
                <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Aucune discussion pour l&apos;instant.
                </p>
                <button
                  type="button"
                  onClick={() => void handleCreatePersonalSpace()}
                  className="w-full min-h-[44px] py-2.5 px-3 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                >
                  Ouvrir mon espace perso
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewGroupModal(true)}
                  className="w-full min-h-[44px] py-2 px-3 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                >
                  Créer un groupe
                </button>
                <button
                  type="button"
                  onClick={() => setScreen("contacts")}
                  className="w-full min-h-[44px] py-2 px-3 rounded-md bg-light-secondary-container text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Ajouter un ami</span>
                </button>

                {/* Mobile Audio, Calls & Music Quick Studio (accessible with 0 friends on < lg screens) */}
                <div className="lg:hidden w-full mt-2 rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-low dark:bg-dark-surface-container p-3.5 text-left flex flex-col gap-3">
                  <div className="font-headline text-sm font-bold">Studio Audio &amp; Appels</div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStartCall("audio")}
                      className="min-h-[44px] px-2.5 py-2 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-[11px] uppercase font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>Appel audio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartCall("video")}
                      className="min-h-[44px] px-2.5 py-2 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background font-label text-[11px] uppercase font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5 shrink-0" />
                      <span>Appel vidéo</span>
                    </button>
                  </div>

                  {isRecordingVoice ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background">
                      <span className="font-label text-xs uppercase font-bold tabular-nums">
                        Vocal · {formatTimer(voiceSeconds)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={handleCancelVoiceRecording}
                          className="min-h-[36px] px-2.5 py-1 rounded-sm bg-white border border-light-on-background font-label text-[11px] uppercase cursor-pointer"
                        >
                          Annuler
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSendVoiceNote()}
                          className="min-h-[36px] px-2.5 py-1 rounded-sm bg-pop-yellow border border-light-on-background font-label text-[11px] uppercase font-bold cursor-pointer"
                        >
                          Terminer
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleStartVoiceRecording()}
                        className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                      >
                        <Mic className="w-4 h-4 shrink-0" />
                        <span>Enregistrer un vocal</span>
                      </button>
                      {localTestClip && (
                        <button
                          type="button"
                          onClick={() =>
                            toggleVoiceNotePlayback("local-test", localTestClip.audioDataUrl, localTestClip.durationSec)
                          }
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                        >
                          {playingVoiceId === "local-test" ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                          <span>{localTestClip.durationSec}s</span>
                        </button>
                      )}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-1.5 pt-2 border-t border-light-outline-variant/60">
                    {MUSIC_PRESETS.filter((m) => m.id !== "none" && m.id !== "youtube").map((m) => {
                      const key = `preview-${m.id}`;
                      const playing = playingMusicId === key;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => togglePersonMusic(key, m.id)}
                          className={`min-h-[40px] px-2 py-1.5 rounded-md border-2 font-label text-[11px] flex items-center justify-center gap-1.5 cursor-pointer ${
                            playing
                              ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                              : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-light-outline-variant"
                          }`}
                        >
                          {playing ? <Pause className="w-3.5 h-3.5 shrink-0" /> : <Music className="w-3.5 h-3.5 shrink-0" />}
                          <span className="truncate">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ) : filteredSalons.length === 0 ? (
              <div className="p-5 text-center font-body text-xs text-light-on-surface-variant">
                Aucun résultat.
              </div>
            ) : (
              filteredSalons.map((s) => {
                const selected = activeSalon?.id === s.id;
                return (
                  <div key={s.id} className="relative">
                    <button
                      type="button"
                      onClick={() => handleSelectSalon(s.id)}
                      onPointerDown={() => startPeekPress(s.id)}
                      onPointerUp={cancelPeekPress}
                      onPointerLeave={cancelPeekPress}
                      onPointerCancel={cancelPeekPress}
                      onContextMenu={(e) => {
                        e.preventDefault();
                        void openPeek(s.id);
                      }}
                      className={`w-full p-2.5 rounded-md border-2 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                        selected
                          ? "bg-pop-yellow text-light-on-background border-light-on-background"
                          : "bg-transparent border-transparent hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container"
                      }`}
                    >
                      <div className="relative shrink-0">
                        <img
                          src={getSalonAvatarSrc(s)}
                          alt={getSalonDisplayName(s)}
                          loading="lazy"
                          decoding="async"
                          className="w-10 h-10 rounded-md object-cover border-2 border-light-on-background"
                        />
                        {(() => {
                          const otherUid = getSalonOtherUid(s);
                          return otherUid && isUserOnline(otherUid) ? (
                            <span
                              aria-label="En ligne"
                              className="absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full bg-emerald-500 border-2 border-white"
                            />
                          ) : null;
                        })()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-title font-bold text-sm truncate">{getSalonDisplayName(s)}</span>
                          {s.pinned && <Star className="w-3 h-3 shrink-0" fill="currentColor" />}
                        </div>
                        <p
                          className={`font-body text-xs truncate ${
                            selected
                              ? "text-light-on-background/80"
                              : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          }`}
                        >
                          {s.lastMessageText || s.statusText || "Nouveau salon"}
                        </p>
                        <p className={`mt-0.5 font-label text-[9px] uppercase tracking-wide ${selected ? "text-light-on-background/70" : "text-light-on-surface-variant/80"}`}>
                          Maintenir pour aperçu
                        </p>
                      </div>
                    </button>


                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* Right Conversation Canvas (Works even with 0 friends & 0 salons!) */}
        <main
          className={`${
            mobileShowChat ? "flex" : "hidden lg:flex"
          } flex-1 min-w-0 flex-col bg-light-background dark:bg-dark-background`}
        >

          {!activeSalon ? (
            /* Clean Empty State with Working Audio, Call, Music & Personal Space Tools */
            <div className="flex-1 overflow-y-auto p-6 md:p-10 flex flex-col items-center justify-center gap-6">
              <div className="max-w-lg w-full flex flex-col items-center text-center gap-3">
                <div className="w-20 h-20 rounded-xl bg-pop-pink border-2 border-light-on-background pop-shadow overflow-hidden">
                  <img
                    src={resolveAvatarSrc(profile?.avatarKey, profile?.photoDataUrl)}
                    alt="Mon profil"
                    className="w-full h-full object-cover"
                  />
                </div>
                <h2 className="font-headline text-2xl font-bold">Prêt à discuter</h2>
                <p className="font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Tu n&apos;as pas encore d&apos;amis ni de conversation. Ouvre ton espace perso ou utilise l&apos;audio et les appels dès maintenant.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => void handleCreatePersonalSpace()}
                    className="px-4 py-2.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow-sm font-label text-xs uppercase font-bold cursor-pointer"
                  >
                    Ouvrir mon espace perso
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowNewGroupModal(true)}
                    className="px-4 py-2.5 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                  >
                    Nouveau groupe
                  </button>
                  <button
                    type="button"
                    onClick={() => setScreen("contacts")}
                    className="px-4 py-2.5 rounded-md bg-light-secondary-container text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                  >
                    Ajouter un ami
                  </button>
                </div>
              </div>

              {/* Working Audio & Voice Studio Panel (No Friends Needed!) */}
              <div className="max-w-lg w-full rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5 pop-shadow flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-headline text-base font-bold">Studio Audio &amp; Appels</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleStartCall("audio")}
                      className="px-3 py-1.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-[11px] uppercase font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Appel audio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleStartCall("video")}
                      className="px-3 py-1.5 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background font-label text-[11px] uppercase font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span>Appel vidéo</span>
                    </button>
                  </div>
                </div>

                {/* Standalone Dictaphone Recorder */}
                {isRecordingVoice ? (
                  <div className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background">
                    <div className="flex items-center gap-2">
                      <span className="font-label text-xs uppercase font-bold tabular-nums">
                        Enregistrement · {formatTimer(voiceSeconds)}
                      </span>
                      <div className="flex items-center gap-0.5 h-4">
                        {[0.5, 0.9, 0.7, 1, 0.6].map((mult, idx) => (
                          <span
                            key={idx}
                            className="w-1 bg-light-on-background rounded-full transition-all"
                            style={{ height: `${Math.max(4, Math.round(16 * Math.max(0.25, voiceLevel) * mult))}px` }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCancelVoiceRecording}
                        className="px-2.5 py-1 rounded-sm bg-white border border-light-on-background font-label text-xs uppercase cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendVoiceNote()}
                        className="px-3 py-1 rounded-sm bg-pop-yellow border border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                      >
                        Terminer
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => void handleStartVoiceRecording()}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                    >
                      <Mic className="w-4 h-4" />
                      <span>Enregistrer un vocal</span>
                    </button>

                    {localTestClip && (
                      <button
                        type="button"
                        onClick={() =>
                          toggleVoiceNotePlayback("local-test", localTestClip.audioDataUrl, localTestClip.durationSec)
                        }
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                      >
                        {playingVoiceId === "local-test" ? (
                          <Pause className="w-3.5 h-3.5" />
                        ) : (
                          <Play className="w-3.5 h-3.5" />
                        )}
                        <span>Écouter ({localTestClip.durationSec}s)</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Playable Music Bubbles */}
                <div className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant/60">
                  <span className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Sons pour ta bulle de pensée
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {MUSIC_PRESETS.filter((m) => m.id !== "none" && m.id !== "youtube").map((m) => {
                      const key = `preview-${m.id}`;
                      const playing = playingMusicId === key;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => togglePersonMusic(key, m.id)}
                          className={`px-2.5 py-2 rounded-md border-2 font-label text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                            playing
                              ? "bg-pop-yellow text-light-on-background border-light-on-background font-bold"
                              : "bg-light-surface-container-low dark:bg-dark-surface-container border-light-outline-variant"
                          }`}
                        >
                          {playing ? <Pause className="w-3.5 h-3.5" /> : <Music className="w-3.5 h-3.5" />}
                          <span className="truncate">{m.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Conversation Header: Participant Heads + Thought Bubbles + Mention Watchers */}
              <header className="px-3 sm:px-4 py-2.5 sm:py-3 border-b-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setMobileShowChat(false)}
                      aria-label="Retour"
                      className="lg:hidden w-10 h-10 rounded-md border-2 border-light-on-background flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <img
                      src={getSalonAvatarSrc(activeSalon)}
                      alt={getSalonDisplayName(activeSalon)}
                      className="w-9 h-9 rounded-md object-cover border-2 border-light-on-background bg-white shrink-0"
                    />
                    <div className="min-w-0">
                      <h2 className="font-headline text-base sm:text-lg font-bold truncate">{getSalonDisplayName(activeSalon)}</h2>
                      {activeSalonPresenceLabel ? (
                        <p
                          className={`font-label text-[10px] uppercase truncate ${
                            activeSalonPresence?.online
                              ? "font-bold text-emerald-600 dark:text-emerald-400"
                              : "text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          }`}
                        >
                          {activeSalonPresenceLabel}
                        </p>
                      ) : activeSalon.statusText ? (
                        <p className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          {activeSalon.statusText}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      aria-label="Appel vocal"
                      title="Appel vocal"
                      onClick={() => void handleStartCall("audio")}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-md border-2 border-light-on-background dark:border-dark-outline bg-pop-yellow text-light-on-background flex items-center justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Appel vidéo"
                      title="Appel vidéo"
                      onClick={() => void handleStartCall("video")}
                      className="w-10 h-10 sm:w-9 sm:h-9 rounded-md border-2 border-light-on-background dark:border-dark-outline bg-pop-pink text-light-on-background flex items-center justify-center hover:-translate-y-0.5 transition-transform cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Options du salon"
                      onClick={() => openSalonOptionsMenu()}
                      className="min-h-[40px] sm:min-h-[36px] px-3 py-1.5 -skew-x-6 rounded-sm bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline inline-flex items-center gap-1.5 hover:bg-pop-yellow hover:text-light-on-background transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 skew-x-6" />
                      <span className="skew-x-6 font-label text-[11px] uppercase font-bold hidden sm:inline">
                        Options
                      </span>
                    </button>
                  </div>
                </div>

                {/* Heads & Thought Bubbles Bar inside Discussion */}
                {(conversationParticipants.length > 0 || watcherBubbles.length > 0) && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {conversationParticipants.length > 0 && (
                      <div className="flex items-end gap-4 overflow-x-auto pt-2 pb-1">
                        {conversationParticipants.map((p) => {
                          const playKey = `person-${p.id}`;
                          const isPlaying = playingMusicId === playKey;
                          return (
                            <div key={p.id} className="shrink-0 relative min-w-[116px] h-[96px] flex items-end">
                              <button
                                type="button"
                                onClick={() => setSelectedBubblePerson(p)}
                                className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-light-surface-container-low dark:bg-dark-surface-container border border-light-on-background/40 dark:border-dark-outline cursor-pointer relative z-10"
                              >
                                <img
                                  src={resolveAvatarSrc(p.avatarKey, p.photoDataUrl)}
                                  alt={p.name}
                                  className="w-6 h-6 rounded-full object-cover border border-light-on-background"
                                />
                                <span className="font-title text-[11px] font-bold truncate max-w-[72px]">
                                  {p.name.split(/\s+/)[0]}
                                </span>
                              </button>
                              <div className="absolute left-[36px] bottom-[20px] z-20">
                                <ComicThoughtCloud
                                  person={p}
                                  variant="compact"
                                  highlight
                                  isPlaying={isPlaying}
                                  onOpenModal={() => setSelectedBubblePerson(p)}
                                  onToggleMusic={() =>
                                    togglePersonMusic(playKey, p.thoughtMusicPreset, {
                                      url: p.thoughtMusicUrl,
                                      title: p.thoughtMusicTitle,
                                      personName: p.name
                                    })
                                  }
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {watcherBubbles.length > 0 && (
                      <div className="flex items-center gap-1.5 pl-2 border-l-2 border-light-outline-variant/60">
                        <span className="font-label text-[10px] uppercase text-light-tertiary dark:text-dark-tertiary">
                          Regardent
                        </span>
                        {watcherBubbles.map((w) => (
                          <div key={w.id} className="relative group">
                            <button
                              type="button"
                              onClick={() => setSelectedBubblePerson(w)}
                              title={`${w.name} regarde cette discussion`}
                              className="w-8 h-8 rounded-full overflow-hidden border-2 border-pop-pink bg-pop-yellow cursor-pointer"
                            >
                              <img
                                src={resolveAvatarSrc(w.avatarKey, w.photoDataUrl)}
                                alt={w.name}
                                className="w-full h-full object-cover"
                              />
                            </button>
                            <button
                              type="button"
                              aria-label={`Retirer ${w.name}`}
                              onClick={() => void handleDismissWatcher(w.name)}
                              className="hidden group-hover:flex absolute -top-1 -right-1 w-4 h-4 rounded-full bg-light-error text-white text-[9px] items-center justify-center cursor-pointer"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </header>

              {/* In-chat Search */}
              {showInChatSearch && (
                <div className="px-4 py-2 bg-light-surface-container-low dark:bg-dark-surface-container border-b border-light-outline-variant flex items-center gap-2">
                  <Search className="w-4 h-4 shrink-0" />
                  <input
                    type="search"
                    value={inChatQuery}
                    onChange={(e) => setInChatQuery(e.target.value)}
                    placeholder="Filtrer les messages..."
                    className="flex-1 bg-transparent outline-none text-sm"
                  />
                  {inChatQuery && (
                    <button type="button" onClick={() => setInChatQuery("")} className="text-xs font-label uppercase cursor-pointer">
                      Effacer
                    </button>
                  )}
                </div>
              )}

              {/* Delete Salon Confirm */}
              {confirmDeleteSalon && (
                <div className="px-4 py-2.5 bg-light-error-container text-light-on-error-container border-b-2 border-light-error flex items-center justify-between gap-2">
                  <span className="font-body text-xs font-semibold">
                    {activeSalon.ownerId === user?.uid
                      ? `Supprimer le salon « ${getSalonDisplayName(activeSalon)} » ?`
                      : `Quitter la conversation avec ${getSalonDisplayName(activeSalon)} ? Elle disparaîtra de ta liste.`}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteSalon(false)}
                      className="px-3 py-1 rounded-sm bg-white text-light-on-background border border-light-on-background font-label text-xs uppercase cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const isOwner = activeSalon.ownerId === user?.uid;
                        void deleteSalonForUser(activeSalon, user!.uid, profile?.displayName)
                          .then(() => {
                            setConfirmDeleteSalon(false);
                            setMobileShowChat(false);
                            showToast(isOwner ? "Salon supprimé." : "Conversation quittée.");
                          })
                          .catch((err) => {
                            showToast(err instanceof Error ? err.message : "Suppression du salon impossible.");
                          });
                      }}
                      className="px-3 py-1 rounded-sm bg-light-error text-white border border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                    >
                      {activeSalon.ownerId === user?.uid ? "Supprimer" : "Quitter"}
                    </button>
                  </div>
                </div>
              )}

              {/* Delete Contact Confirm (from within the discussion) */}
              {confirmDeleteContact && activeSalonContact && (
                <div className="px-4 py-2.5 bg-light-error-container text-light-on-error-container border-b-2 border-light-error flex items-center justify-between gap-2">
                  <span className="font-body text-xs font-semibold">
                    Supprimer le contact « {activeSalonContact.name} » ? La conversation restera dans tes salons.
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteContact(false)}
                      className="px-3 py-1 rounded-sm bg-white text-light-on-background border border-light-on-background font-label text-xs uppercase cursor-pointer"
                    >
                      Annuler
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void removeContact(activeSalonContact.id)
                          .then(() => {
                            setConfirmDeleteContact(false);
                            showToast("Contact supprimé.");
                          })
                          .catch((err) => {
                            showToast(err instanceof Error ? err.message : "Suppression du contact impossible.");
                          });
                      }}
                      className="px-3 py-1 rounded-sm bg-light-error text-white border border-light-on-background font-label text-xs uppercase font-semibold cursor-pointer"
                    >
                      Supprimer
                    </button>
                  </div>
                </div>
              )}

              {/* Messages Stream */}
              <div className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col gap-3">
                {visibleMessages.length === 0 ? (
                  <div className="my-auto text-center py-10 font-body text-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Écris un message, enregistre une note vocale ou partage une grosse bulle de pensée.
                  </div>
                ) : (
                  visibleMessages.map((msg: SalonMessage) => {
                    const isMine = msg.ownerId === user?.uid;
                    const isVoicePlaying = playingVoiceId === msg.id;
                    const timeStr = msg.createdAt?.toDate
                      ? msg.createdAt.toDate().toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
                      : "À l'instant";

                    return (
                      <div
                        key={msg.id}
                        className={`flex items-end gap-2 group ${isMine ? "justify-end" : "justify-start"}`}
                      >
                        {!isMine && (
                          <img
                            src={resolveAvatarSrc(msg.senderAvatarKey)}
                            alt={msg.senderName}
                            className="w-8 h-8 rounded-md object-cover border border-light-on-background shrink-0"
                          />
                        )}

                        <div className={`max-w-[82%] sm:max-w-lg flex flex-col ${isMine ? "items-end" : "items-start"} gap-1`}>
                          {msg.type === "thought" ? (
                            <div className="p-5 rounded-2xl bg-pop-yellow text-light-on-background border-2 border-light-on-background pop-shadow flex flex-col gap-1.5">
                              <span className="font-label text-[10px] uppercase font-bold">
                                Bulle de pensée
                              </span>
                              <p className="font-headline text-lg md:text-xl font-bold leading-snug break-words">
                                {msg.text}
                              </p>
                            </div>
                          ) : msg.type === "sticker" ? (
                            <div
                              className={`p-3 rounded-lg ${msg.stickerFrameClass || "bg-pop-pink"} border-2 border-light-on-background pop-shadow-sm flex flex-col items-center gap-1.5`}
                            >
                              <img
                                src={resolveAvatarSrc(msg.stickerImgKey, msg.stickerPhotoDataUrl)}
                                alt={msg.stickerTag}
                                className="w-32 h-32 rounded-md object-cover border-2 border-light-on-background bg-white"
                              />
                              <span className="px-2.5 py-0.5 rounded-sm bg-white text-light-on-background border border-light-on-background font-label text-xs uppercase font-bold">
                                {msg.stickerTag || "POP"}
                              </span>
                            </div>
                          ) : msg.type === "audio" ? (
                            <div className="px-4 py-3 rounded-lg border-2 border-light-on-background bg-pop-yellow text-light-on-background pop-shadow-sm flex items-center gap-3">
                              <button
                                type="button"
                                aria-label={isVoicePlaying ? "Pause note vocale" : "Écouter note vocale"}
                                onClick={() =>
                                  toggleVoiceNotePlayback(msg.id, msg.audioDataUrl, msg.audioDurationSec || 4)
                                }
                                className="w-8 h-8 rounded-sm bg-white border border-light-on-background flex items-center justify-center cursor-pointer"
                              >
                                {isVoicePlaying ? <Pause className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                              </button>
                              <div className="flex items-center gap-1">
                                {[10, 18, 12, 22, 16, 20, 11].map((h, i) => (
                                  <span
                                    key={i}
                                    className={`w-1 bg-light-on-background transition-transform ${
                                      isVoicePlaying ? "animate-pulse" : ""
                                    }`}
                                    style={{ height: `${h}px` }}
                                  />
                                ))}
                              </div>
                              <span className="font-label text-xs font-semibold tabular-nums">
                                {formatTimer(msg.audioDurationSec || 4)}
                              </span>
                            </div>
                          ) : (
                            <div
                              className={`px-4 py-2.5 rounded-lg border-2 border-light-on-background pop-shadow-sm font-body text-sm break-words ${
                                isMine
                                  ? "bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary"
                                  : "bg-light-surface-container-lowest dark:bg-dark-surface-container"
                              }`}
                            >
                              {msg.text}
                            </div>
                          )}

                          <div className="flex items-center gap-1.5 px-1">
                            <span className="font-label text-[10px] text-light-on-surface-variant dark:text-dark-on-surface-variant tabular-nums">
                              {timeStr}
                            </span>
                            {isMine && (settings?.readReceipts ?? true) && msg.readByOwner && (
                              <CheckCheck className="w-3.5 h-3.5 text-light-tertiary dark:text-dark-tertiary" />
                            )}
                            {isMine && (
                              <button
                                type="button"
                                aria-label="Supprimer"
                                onClick={() => {
                                  void deleteSalonMessage(activeSalon.id, msg.id).catch((err) => {
                                    showToast(err instanceof Error ? err.message : "Suppression impossible.");
                                  });
                                }}
                                className="opacity-75 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100 p-1 text-light-error cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={streamEndRef} />
              </div>

              {/* Mention Helper Bar */}
              {showMentionBar && (
                <div className="px-4 py-2 border-t-2 border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex items-center gap-2 overflow-x-auto">
                  <span className="font-label text-[11px] uppercase shrink-0">Mentionner :</span>
                  {peopleBubbles.filter((p) => !p.isSelf).length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setScreen("contacts")}
                      className="text-xs font-label uppercase underline cursor-pointer"
                    >
                      Ajouter un ami pour le mentionner →
                    </button>
                  ) : (
                    peopleBubbles
                      .filter((p) => !p.isSelf)
                      .map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => insertMention(p.name)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border border-light-on-background text-xs font-title font-semibold shrink-0 hover:bg-pop-yellow hover:text-light-on-background cursor-pointer"
                        >
                          <img
                            src={resolveAvatarSrc(p.avatarKey, p.photoDataUrl)}
                            alt={p.name}
                            className="w-5 h-5 rounded-sm object-cover"
                          />
                          <span>@{p.name.split(/\s+/)[0]}</span>
                        </button>
                      ))
                  )}
                </div>
              )}

              {/* Sticker Drawer */}
              {showStickerDrawer && (
                <div className="px-4 py-3 border-t-2 border-light-on-background bg-light-surface-container-low dark:bg-dark-surface-container flex items-center gap-2.5 overflow-x-auto">
                  {stickers.length === 0 ? (
                    <button
                      type="button"
                      onClick={() => setScreen("stickers")}
                      className="text-xs font-label uppercase underline cursor-pointer"
                    >
                      Créer un sticker dans le studio →
                    </button>
                  ) : (
                    stickers.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => void handleSendSticker(st)}
                        className={`shrink-0 w-20 p-1.5 rounded-md ${st.frameClass} border-2 border-light-on-background flex flex-col items-center gap-1 cursor-pointer`}
                      >
                        <img
                          src={resolveAvatarSrc(st.imgKey, st.photoDataUrl)}
                          alt={st.tag}
                          className="w-full h-14 object-cover rounded-sm border border-light-on-background bg-white"
                        />
                        <span className="font-label text-[10px] uppercase font-bold text-light-on-background truncate max-w-full">
                          {st.tag}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Docked Composer */}
              <footer className="p-2.5 sm:p-3 border-t-2 border-light-on-background dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
                {isRecordingVoice ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-4 py-2 rounded-md bg-pop-pink text-light-on-background border-2 border-light-on-background">
                    <div className="flex items-center gap-2">
                      <span className="font-label text-xs uppercase font-bold tabular-nums">
                        Vocal · {formatTimer(voiceSeconds)}
                      </span>
                      <div className="flex items-center gap-0.5 h-4">
                        {[0.5, 0.9, 0.7, 1, 0.6].map((mult, idx) => (
                          <span
                            key={idx}
                            className="w-1 bg-light-on-background rounded-full transition-all"
                            style={{ height: `${Math.max(4, Math.round(16 * Math.max(0.25, voiceLevel) * mult))}px` }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleCancelVoiceRecording}
                        className="min-h-[38px] px-3 py-1 rounded-sm bg-white border border-light-on-background font-label text-xs uppercase cursor-pointer"
                      >
                        Annuler
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSendVoiceNote()}
                        className="min-h-[38px] px-3.5 py-1 rounded-sm bg-pop-yellow border border-light-on-background font-label text-xs uppercase font-bold cursor-pointer"
                      >
                        Envoyer
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                    <button
                      type="button"
                      aria-label="Mentionner quelqu'un"
                      title="Mentionner un ami (@)"
                      onClick={() => setShowMentionBar((v) => !v)}
                      className={`w-10 h-11 sm:h-10 rounded-md border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                        showMentionBar
                          ? "bg-pop-pink text-light-on-background border-light-on-background"
                          : "border-light-on-background dark:border-dark-outline"
                      }`}
                    >
                      <AtSign className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      aria-label="Mode grosse bulle de pensée"
                      title="Envoyer en grosse bulle de pensée"
                      onClick={() => setAsThoughtBubble((v) => !v)}
                      className={`w-10 h-11 sm:h-10 rounded-md border-2 flex items-center justify-center shrink-0 cursor-pointer ${
                        asThoughtBubble
                          ? "bg-pop-yellow text-light-on-background border-light-on-background"
                          : "border-light-on-background dark:border-dark-outline"
                      }`}
                    >
                      <Cloud className="w-4 h-4" />
                    </button>

                    <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 min-h-[44px] sm:min-h-[40px] rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background dark:border-dark-outline">
                      <input
                        type="text"
                        maxLength={FIELD_LIMITS.messageTextMax}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") void handleSendText();
                        }}
                        placeholder={
                          asThoughtBubble ? "Ta pensée (@ pour inviter)..." : "Message..."
                        }
                        className="flex-1 min-w-0 bg-transparent outline-none text-sm"
                      />
                      <button
                        type="button"
                        aria-label="Stickers"
                        onClick={() => setShowStickerDrawer((v) => !v)}
                        className="p-1 text-light-on-surface-variant hover:text-light-primary shrink-0 cursor-pointer"
                      >
                        {showStickerDrawer ? <Paperclip className="w-4 h-4" /> : <Smile className="w-5 h-5" />}
                      </button>
                    </div>

                    {draft.trim() ? (
                      <button
                        type="button"
                        aria-label="Envoyer"
                        onClick={() => void handleSendText()}
                        className="w-11 h-11 sm:w-10 sm:h-10 rounded-md bg-light-primary text-light-on-primary dark:bg-dark-primary dark:text-dark-on-primary border-2 border-light-on-background flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        aria-label="Note vocale"
                        onClick={() => void handleStartVoiceRecording()}
                        className="w-11 h-11 sm:w-10 sm:h-10 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background flex items-center justify-center shrink-0 cursor-pointer"
                      >
                        <Mic className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </footer>
            </>
          )}
        </main>
      </div>

      {/* Conversation Peek Preview (long press on salon) */}
      {peekSalon && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Aperçu de ${getSalonDisplayName(peekSalon)}`}
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 persona-backdrop-in"
          onClick={closePeek}
        >
          <div
            className="w-full max-w-lg rounded-2xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low pop-shadow overflow-hidden pop-3d-in"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 bg-pop-yellow text-light-on-background border-b-2 border-light-on-background flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getSalonAvatarSrc(peekSalon)}
                  alt={getSalonDisplayName(peekSalon)}
                  className="w-11 h-11 rounded-md object-cover border-2 border-light-on-background bg-white shrink-0"
                />
                <div className="min-w-0">
                  <p className="font-label text-[10px] uppercase font-bold opacity-80">Aperçu conversation</p>
                  <h3 className="font-headline text-base sm:text-lg font-bold truncate">{getSalonDisplayName(peekSalon)}</h3>
                  <p className="font-body text-[11px] truncate opacity-80">{peekSalon.statusText || "Salon"}</p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fermer l'aperçu"
                onClick={closePeek}
                className="w-10 h-10 rounded-md border-2 border-light-on-background bg-light-surface-container-lowest flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 max-h-[55dvh] overflow-y-auto flex flex-col gap-2.5 bg-light-background dark:bg-dark-background">
              {peekLoading ? (
                <div className="p-6 text-center font-body text-sm text-light-on-surface-variant">Chargement des messages...</div>
              ) : peekMessages.length === 0 ? (
                <div className="p-6 text-center rounded-lg border-2 border-dashed border-light-outline-variant">
                  <p className="font-body text-sm text-light-on-surface-variant">Aucun message récent pour le moment.</p>
                </div>
              ) : (
                peekMessages.map((m) => {
                  const mine = m.senderName === (profile?.displayName || "");
                  return (
                    <div key={m.id} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                      <div className={`max-w-[85%] rounded-xl px-3 py-2 border-2 border-light-on-background dark:border-dark-outline ${
                        mine
                          ? "bg-pop-pink text-light-on-background rounded-br-sm"
                          : "bg-light-surface-container-lowest dark:bg-dark-surface-container-low rounded-bl-sm"
                      }`}>
                        <p className={`font-label text-[9px] uppercase mb-0.5 ${mine ? "text-light-on-background/75" : "text-light-primary dark:text-dark-primary"}`}>
                          {mine ? "Moi" : m.senderName}
                        </p>
                        <p className="font-body text-sm leading-snug whitespace-pre-wrap break-words">
                          {m.type === "audio" ? "🎤 Note vocale" : m.type === "sticker" ? `🖼️ Sticker ${m.text ? `· ${m.text}` : ""}` : m.type === "thought" ? `💭 ${m.text}` : m.text || "..."}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="p-3 border-t-2 border-light-on-background/15 dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container flex items-center justify-between gap-2">
              <p className="font-label text-[10px] uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Maintenir un salon pour voir l&apos;aperçu
              </p>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    if (!confirmPeekDelete) {
                      setConfirmPeekDelete(true);
                      return;
                    }
                    const target = peekSalon;
                    const isOwner = target.ownerId === user?.uid;
                    void deleteSalonForUser(target, user!.uid, profile?.displayName)
                      .then(() => {
                        closePeek();
                        showToast(isOwner ? "Salon supprimé." : "Conversation quittée.");
                      })
                      .catch((err) => {
                        showToast(err instanceof Error ? err.message : "Suppression impossible.");
                      });
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-md border-2 font-label text-[11px] uppercase font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                    confirmPeekDelete
                      ? "bg-light-error text-white border-light-on-background"
                      : "bg-light-surface-container-lowest dark:bg-dark-surface-container text-light-error border-light-error"
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {confirmPeekDelete
                    ? "Confirmer ?"
                    : peekSalon.ownerId === user?.uid
                      ? "Supprimer"
                      : "Quitter"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = peekSalon.id;
                    closePeek();
                    handleSelectSalon(id);
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-[11px] uppercase font-bold cursor-pointer"
                >
                  Ouvrir
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Create Group Modal */}
      {showNewGroupModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setShowNewGroupModal(false)}
        >
          <div
            className="max-w-md w-full rounded-t-2xl sm:rounded-xl border-2 border-light-on-background dark:border-dark-outline bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4 sm:p-6 pop-shadow flex flex-col gap-4 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-xl font-bold">Nouveau groupe</h2>
              <button
                type="button"
                aria-label="Fermer"
                onClick={() => setShowNewGroupModal(false)}
                className="w-11 h-11 sm:w-8 sm:h-8 rounded-md border border-light-on-background flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <input
              type="text"
              maxLength={FIELD_LIMITS.salonNameMax}
              value={groupTitle}
              onChange={(e) => setGroupTitle(e.target.value)}
              placeholder="Nom du groupe..."
              className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
            />

            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2 overflow-x-auto">
                {ARTWORK_CATALOG.slice(0, 6).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => {
                      setGroupAvatarKey(item.key);
                      setGroupPhotoDataUrl("");
                    }}
                    className={`w-10 h-10 rounded-md overflow-hidden border-2 shrink-0 cursor-pointer ${
                      groupAvatarKey === item.key && !groupPhotoDataUrl ? "border-light-primary ring-2 ring-pop-yellow" : "border-light-on-background/40"
                    }`}
                  >
                    <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                  </button>
                ))}
                <label className={`w-10 h-10 rounded-md border-2 border-dashed flex items-center justify-center shrink-0 cursor-pointer ${groupPhotoDataUrl ? "border-light-primary bg-pop-yellow/20" : "border-light-on-background/50 bg-light-surface-container-low"}`} title="Ajouter une photo de profil du groupe">
                  {groupPhotoDataUrl ? (
                    <img src={groupPhotoDataUrl} alt="Photo groupe" className="w-full h-full object-cover rounded-[6px]" />
                  ) : (
                    <Camera className="w-4 h-4" />
                  )}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => void handleGroupPhotoUpload(e.target.files?.[0])} />
                </label>
              </div>
              <p className="font-label text-[10px] uppercase text-light-on-surface-variant">Icône ou photo perso pour le groupe</p>
            </div>

            {contacts.length > 0 && (
              <div className="max-h-40 overflow-y-auto flex flex-col gap-1.5">
                {contacts.map((c) => {
                  const checked = groupMembers.includes(c.name);
                  return (
                    <label
                      key={c.id}
                      className="p-2 rounded-md border border-light-outline-variant flex items-center justify-between cursor-pointer"
                    >
                      <span className="font-title text-sm">{c.name}</span>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setGroupMembers((prev) =>
                            prev.includes(c.name) ? prev.filter((x) => x !== c.name) : [...prev, c.name]
                          )
                        }
                        className="w-4 h-4 accent-light-primary"
                      />
                    </label>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              disabled={!groupTitle.trim() || creatingGroup}
              onClick={() => void handleCreateQuickGroup()}
              className="w-full py-2.5 rounded-md bg-pop-yellow text-light-on-background border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-50 cursor-pointer"
            >
              {creatingGroup ? "Création..." : "Lancer le groupe"}
            </button>
          </div>
        </div>
      )}

      {/* Persona 3 Reload Multi-Parameter Options Menu for Active Salon */}
      {activeSalon && (
        <PersonaOptionsModal
          open={salonOptionsOpen}
          onClose={() => {
            setSalonOptionsOpen(false);
            setSalonOptionPanel(null);
          }}
          badgeLabel={activeSalon.category === "group" ? "Options Groupe" : "Options Salon"}
          title={getSalonDisplayName(activeSalon)}
          options={salonPersonaOptions}
          activeOptionId={salonOptionPanel}
          onBackToMenu={() => setSalonOptionPanel(null)}
          onSelectOption={(id) => {
            if (id === "personnaliser") {
              triggerPopSound("sticker");
              setSalonOptionPanel("personnaliser");
              return;
            }
            setSalonOptionsOpen(false);
            setSalonOptionPanel(null);
            if (id === "rechercher") {
              setShowInChatSearch((v) => !v);
            } else if (id === "favori") {
              const nextPinned = !activeSalon.pinned;
              void updateSalonMeta(activeSalon.id, { pinned: nextPinned })
                .then(() => {
                  showToast(nextPinned ? "Salon épinglé !" : "Retiré des favoris.");
                })
                .catch((err) => {
                  showToast(err instanceof Error ? err.message : "Mise à jour impossible.");
                });
            } else if (id === "audio") {
              void handleStartCall("audio");
            } else if (id === "video") {
              void handleStartCall("video");
            } else if (id === "supprimer") {
              setConfirmDeleteSalon(true);
            } else if (id === "supprimer-contact") {
              setConfirmDeleteContact(true);
            }
          }}
          footerAction={
            salonOptionPanel === "personnaliser" ? (
              <button
                type="button"
                disabled={savingSalonMeta}
                onClick={() => void handleSaveSalonMeta()}
                className="min-h-[40px] px-4 py-1.5 rounded-md bg-light-primary text-light-on-primary border-2 border-light-on-background font-label text-xs uppercase font-bold disabled:opacity-60 cursor-pointer"
              >
                {savingSalonMeta ? "..." : "Enregistrer"}
              </button>
            ) : undefined
          }
          renderPanel={(panelId) => {
            if (panelId !== "personnaliser") return null;
            return (
              <div className="flex flex-col gap-3.5">
                <div className="flex flex-col gap-1">
                  <label htmlFor="editSalonNameInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Nom du salon
                  </label>
                  <input
                    id="editSalonNameInput"
                    type="text"
                    maxLength={FIELD_LIMITS.salonNameMax}
                    value={editSalonName}
                    onChange={(e) => setEditSalonName(e.target.value)}
                    className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="editSalonStatusInput" className="font-label text-[11px] uppercase text-light-on-surface-variant">
                    Statut / Description
                  </label>
                  <input
                    id="editSalonStatusInput"
                    type="text"
                    maxLength={FIELD_LIMITS.salonStatusMax}
                    value={editSalonStatus}
                    onChange={(e) => setEditSalonStatus(e.target.value)}
                    className="px-3 py-2.5 rounded-md bg-light-surface-container-low dark:bg-dark-surface-container border-2 border-light-on-background text-sm outline-none"
                  />
                </div>

                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="font-label text-[11px] uppercase text-light-on-surface-variant">
                      Icône ou photo perso
                    </span>
                    {editSalonPhotoDataUrl && (
                      <button
                        type="button"
                        onClick={() => setEditSalonPhotoDataUrl("")}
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
                          setEditSalonAvatarKey(item.key);
                          setEditSalonPhotoDataUrl("");
                        }}
                        className={`aspect-square rounded-md overflow-hidden border-2 cursor-pointer ${
                          editSalonAvatarKey === item.key && !editSalonPhotoDataUrl
                            ? "border-light-primary ring-2 ring-pop-yellow"
                            : "border-light-on-background/40"
                        }`}
                      >
                        <img src={item.src} alt={item.label} className="w-full h-full object-cover" />
                      </button>
                    ))}
                    <label
                      title="Importer une photo perso pour ce salon"
                      className={`aspect-square rounded-md border-2 border-dashed flex items-center justify-center cursor-pointer overflow-hidden ${
                        editSalonPhotoDataUrl
                          ? "border-light-primary ring-2 ring-pop-yellow bg-pop-yellow/20"
                          : "border-light-on-background/60 bg-light-surface-container-low dark:bg-dark-surface-container"
                      }`}
                    >
                      {editSalonPhotoDataUrl ? (
                        <img src={editSalonPhotoDataUrl} alt="Photo salon" className="w-full h-full object-cover" />
                      ) : (
                        <Camera className="w-4 h-4" />
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          void handleEditSalonPhotoUpload(e.target.files?.[0]);
                          e.target.value = "";
                        }}
                      />
                    </label>
                  </div>
                </div>
              </div>
            );
          }}
        />
      )}
    </div>
  );
}
