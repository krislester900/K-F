import type { Timestamp } from "firebase/firestore";
import type { ThoughtMusicPreset } from "../utils/musicPlayer";

export type AppScreen =
  | "chargement"
  | "connexion"
  | "salon"
  | "contacts"
  | "dump"
  | "stickers"
  | "profil"
  | "parametres";

export type BannerColor =
  | "bg-pop-pink"
  | "bg-pop-yellow"
  | "bg-light-secondary-container"
  | "bg-light-primary-container"
  | "bg-light-tertiary-container";

export type DumpKind = "note" | "photo" | "mood" | "track" | "video";
export type StickerShape = "rounded" | "circle" | "badge";
export type FocusMode = "off" | "chill" | "deep";

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarKey: string;
  photoDataUrl?: string;
  bannerColor: BannerColor;
  moodTag: string;
  thoughtText?: string;
  thoughtMusicTitle?: string;
  thoughtMusicPreset?: ThoughtMusicPreset;
  thoughtMusicUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPresence {
  uid: string;
  state: "online" | "offline";
  lastSeenAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PresenceInfo {
  online: boolean;
  lastSeenAtMs: number;
}

export const PRESENCE_ONLINE_THRESHOLD_MS = 60_000;

export interface UserPrivateSettings {
  ownerId: string;
  email: string;
  phone: string;
  theme: "light" | "dark";
  sounds: boolean;
  dumpNotifs: boolean;
  readReceipts: boolean;
  showLoaderOnStart: boolean;
  focusMode?: FocusMode;
  keepScreenAwake?: boolean;
  pushNotificationsEnabled?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Contact {
  id: string;
  ownerId: string;
  userUid?: string;
  name: string;
  phone: string;
  avatarKey: string;
  photoDataUrl?: string;
  online: boolean;
  favorite: boolean;
  note: string;
  thoughtText?: string;
  thoughtMusicTitle?: string;
  thoughtMusicPreset?: ThoughtMusicPreset;
  thoughtMusicUrl?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Salon {
  id: string;
  ownerId: string;
  memberIds: string[];
  name: string;
  statusText: string;
  category: "direct" | "group";
  avatarKey: string;
  photoDataUrl?: string;
  memberNames: string[];
  watcherNames?: string[];
  pinned: boolean;
  unreadCount: number;
  lastMessageText: string;
  lastMessageSender: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SalonMessage {
  id: string;
  ownerId: string;
  senderName: string;
  senderAvatarKey: string;
  type: "text" | "sticker" | "audio" | "thought";
  text: string;
  stickerTag: string;
  stickerFrameClass: string;
  stickerImgKey: string;
  stickerPhotoDataUrl?: string;
  audioDurationSec: number;
  audioDataUrl?: string;
  mentions?: string[];
  readByOwner: boolean;
  createdAt?: Timestamp;
}

export interface Dump {
  id: string;
  ownerId: string;
  authorName: string;
  authorAvatarKey: string;
  kind: DumpKind;
  text: string;
  mediaKey: string;
  videoDataUrl?: string;
  posterDataUrl?: string;
  videoMeta?: string;
  communityId?: string;
  communityName?: string;
  accentClass: string;
  likesCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Community {
  id: string;
  ownerId: string;
  creatorName: string;
  name: string;
  description: string;
  topic: string;
  avatarKey: string;
  photoDataUrl?: string;
  accentClass: string;
  membersCount: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Sticker {
  id: string;
  ownerId: string;
  creatorName: string;
  tag: string;
  frameClass: string;
  imgKey: string;
  photoDataUrl?: string;
  shape: StickerShape;
  rotation: number;
  isPublic: boolean;
  createdAt?: Timestamp;
}

export interface PersonBubbleProfile {
  id: string;
  name: string;
  subtitle: string;
  avatarKey: string;
  photoDataUrl?: string;
  online: boolean;
  hasChat: boolean;
  thoughtText: string;
  thoughtMusicTitle: string;
  thoughtMusicPreset: ThoughtMusicPreset;
  thoughtMusicUrl?: string;
  isSelf?: boolean;
  userUid?: string;
  contactId?: string;
  salonId?: string;
}

export const FIELD_LIMITS = {
  displayNameMax: 40,
  handleMax: 32,
  bioMax: 160,
  moodTagMax: 32,
  thoughtTextMax: 140,
  thoughtMusicTitleMax: 60,
  thoughtMusicUrlMax: 200,
  phoneMax: 30,
  emailMax: 120,
  contactNameMax: 40,
  contactNoteMax: 80,
  salonNameMax: 60,
  salonStatusMax: 80,
  messageTextMax: 1000,
  dumpTextMax: 280,
  communityNameMax: 50,
  communityDescMax: 180,
  communityTopicMax: 32,
  stickerTagMax: 24
} as const;
