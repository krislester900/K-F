export interface ArtworkItem {
  key: string;
  label: string;
  src: string;
  accent: string;
}

export const ARTWORK_CATALOG: ArtworkItem[] = [
  { key: "kris-mascot", label: "Pop Mascot", src: "/artwork/kris-mascot.jpg", accent: "bg-pop-pink" },
  { key: "mochi", label: "Style Duo", src: "/artwork/mochi.jpg", accent: "bg-pop-yellow" },
  { key: "sacha", label: "Style Street", src: "/artwork/sacha.jpg", accent: "bg-light-secondary-container" },
  { key: "maya", label: "Style Rose", src: "/artwork/maya.jpg", accent: "bg-pop-pink" },
  { key: "nino", label: "Style Sound", src: "/artwork/nino.jpg", accent: "bg-light-secondary-container" },
  { key: "victor", label: "Style Visor", src: "/artwork/victor.jpg", accent: "bg-light-primary-container" },
  { key: "kuro", label: "Style Nuit", src: "/artwork/kuro.jpg", accent: "bg-light-tertiary-container" },
  { key: "pop-star", label: "Style Star", src: "/artwork/pop-star.jpg", accent: "bg-pop-yellow" },
  { key: "street-crew", label: "Style Crew", src: "/artwork/street-crew.jpg", accent: "bg-light-primary-container" }
];

export const FRAME_COLORS = [
  { className: "bg-pop-pink", label: "Rose pop", hex: "#EC76A5" },
  { className: "bg-pop-yellow", label: "Jaune soleil", hex: "#FBE800" },
  { className: "bg-light-secondary-container", label: "Vert frais", hex: "#8DF78E" },
  { className: "bg-light-primary-container", label: "Mandarine", hex: "#D04414" },
  { className: "bg-light-tertiary-container", label: "Bleu cobalt", hex: "#4E6DD8" }
] as const;

export const STATUS_PRESETS = [
  "Dispo",
  "En studio",
  "Mode Focus",
  "Écoute du son",
  "Dans le métro",
  "Occupé"
] as const;

export function getArtworkSrc(key: string | undefined): string {
  const found = ARTWORK_CATALOG.find((item) => item.key === key);
  return found ? found.src : ARTWORK_CATALOG[0].src;
}

const SAFE_IMAGE_DATA_URL_REGEX =
  /^data:image\/(jpeg|jpg|png|webp|gif)(; ?[a-zA-Z0-9-]+=[a-zA-Z0-9._," -]{1,32}){0,2};base64,[A-Za-z0-9+/=]+$/;
const SAFE_VIDEO_DATA_URL_REGEX =
  /^data:(video\/[a-zA-Z0-9.+-]{1,32}|application\/octet-stream)(;[^;]{0,80}){0,3};base64,[A-Za-z0-9+/=]+$/i;

export function resolveSafeImageDataUrl(raw?: string): string {
  if (!raw || typeof raw !== "string") return "";
  return SAFE_IMAGE_DATA_URL_REGEX.test(raw) ? raw : "";
}

export function resolveSafeVideoDataUrl(raw?: string): string {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (trimmed.length > 600_000) return "";
  // Some browsers store typeless files as data:;base64,… or octet-stream;
  // the <video> element sniffs the real container, so tolerate those here.
  const compact = trimmed.replace(/\s+/g, "");
  const normalized = compact.startsWith("data:;")
    ? compact.replace(/^data:;/, "data:application/octet-stream;")
    : compact;
  return SAFE_VIDEO_DATA_URL_REGEX.test(normalized) ? normalized : "";
}

export function resolveAvatarSrc(avatarKey?: string, photoDataUrl?: string): string {
  const safePhoto = resolveSafeImageDataUrl(photoDataUrl);
  if (safePhoto) {
    return safePhoto;
  }
  return getArtworkSrc(avatarKey);
}

export function getArtworkLabel(key: string | undefined): string {
  const found = ARTWORK_CATALOG.find((item) => item.key === key);
  return found ? found.label : "Kris";
}
