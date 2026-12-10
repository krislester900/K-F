export interface ResolvedYoutubeTrack {
  videoId: string;
  title: string;
  authorName: string;
  thumbnailUrl: string;
  watchUrl: string;
  embedUrl: string;
}

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;
const ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com"
]);

export function extractYoutubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 300) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.has(host)) {
    return null;
  }

  let extracted: string | null = null;
  if (host === "youtu.be" || host === "www.youtu.be") {
    extracted = parsed.pathname.split("/").filter(Boolean)[0] || null;
  } else if (parsed.pathname === "/watch" || parsed.pathname === "/watch/") {
    extracted = parsed.searchParams.get("v");
  } else {
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (parts.length >= 2 && ["shorts", "embed", "live", "v"].includes(parts[0])) {
      extracted = parts[1];
    } else if (parsed.searchParams.get("v")) {
      extracted = parsed.searchParams.get("v");
    }
  }

  return extracted && YOUTUBE_ID_REGEX.test(extracted) ? extracted : null;
}

export function toCanonicalYoutubeUrl(rawInput: string): string {
  const id = extractYoutubeVideoId(rawInput);
  return id ? `https://www.youtube.com/watch?v=${id}` : "";
}

export function buildYoutubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&enablejsapi=1&rel=0`;
}

export function getYoutubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

export interface YoutubeSearchResult extends ResolvedYoutubeTrack {
  durationText?: string;
}

export async function resolveYoutubeTrack(rawInput: string): Promise<ResolvedYoutubeTrack> {
  const localId = extractYoutubeVideoId(rawInput);
  if (!localId) {
    throw new Error("Lien YouTube invalide (ex: https://youtu.be/... ou youtube.com/watch?v=...)");
  }

  const response = await fetch("/api/youtube/resolve", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({ url: rawInput.trim() })
  });

  if (!response.ok) {
    let errMsg = "Impossible de vérifier ce lien YouTube.";
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) errMsg = payload.error;
    } catch {
      // ignore json parse issue
    }
    throw new Error(errMsg);
  }

  return (await response.json()) as ResolvedYoutubeTrack;
}

export async function searchYoutubeTracks(
  query: string,
  signal?: AbortSignal
): Promise<YoutubeSearchResult[]> {
  const cleaned = query.trim();
  if (cleaned.length < 2) return [];

  const response = await fetch("/api/youtube/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({ query: cleaned }),
    signal
  });

  if (!response.ok) {
    let errMsg = "Recherche YouTube indisponible.";
    try {
      const payload = (await response.json()) as { error?: string };
      if (payload?.error) errMsg = payload.error;
    } catch {
      // ignore json parse error
    }
    throw new Error(errMsg);
  }

  const payload = (await response.json()) as { results?: YoutubeSearchResult[] };
  return Array.isArray(payload.results) ? payload.results : [];
}
