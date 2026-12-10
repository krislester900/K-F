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

export function resolveAvatarSrc(avatarKey?: string, photoDataUrl?: string): string {
  if (photoDataUrl && photoDataUrl.startsWith("data:image/")) {
    return photoDataUrl;
  }
  return getArtworkSrc(avatarKey);
}

export function getArtworkLabel(key: string | undefined): string {
  const found = ARTWORK_CATALOG.find((item) => item.key === key);
  return found ? found.label : "Kris";
}
