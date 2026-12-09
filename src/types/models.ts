import type { Timestamp } from "firebase/firestore";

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

export type DumpKind = "note" | "photo" | "mood" | "track";
export type StickerShape = "rounded" | "circle" | "badge";

export interface UserProfile {
  uid: string;
  displayName: string;
  handle: string;
  bio: string;
  avatarKey: string;
  bannerColor: BannerColor;
  moodTag: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateSettings {
  ownerId: string;
  email: string;
  phone: string;
  theme: "light" | "dark";
  sounds: boolean;
  dumpNotifs: boolean;
  readReceipts: boolean;
  showLoaderOnStart: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Contact {
  id: string;
  ownerId: string;
  name: string;
  phone: string;
  avatarKey: string;
  online: boolean;
  favorite: boolean;
  note: string;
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
  memberNames: string[];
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
  type: "text" | "sticker" | "audio";
  text: string;
  stickerTag: string;
  stickerFrameClass: string;
  stickerImgKey: string;
  audioDurationSec: number;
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
  accentClass: string;
  likesCount: number;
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
  shape: StickerShape;
  rotation: number;
  isPublic: boolean;
  createdAt?: Timestamp;
}

export const FIELD_LIMITS = {
  displayNameMax: 40,
  handleMax: 32,
  bioMax: 160,
  moodTagMax: 32,
  phoneMax: 30,
  emailMax: 120,
  contactNameMax: 40,
  contactNoteMax: 80,
  salonNameMax: 60,
  salonStatusMax: 80,
  messageTextMax: 1000,
  dumpTextMax: 280,
  stickerTagMax: 24
} as const;
