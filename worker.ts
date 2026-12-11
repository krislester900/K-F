interface AssetsFetcher {
  fetch(request: Request | string): Promise<Response>;
}

interface WorkerEnv {
  ASSETS: AssetsFetcher;
}

const YOUTUBE_ALLOWED_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com"
]);

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

interface ResolvedYoutubePayload {
  videoId: string;
  title: string;
  authorName: string;
  thumbnailUrl: string;
  watchUrl: string;
  embedUrl: string;
}

interface YoutubeSearchResult extends ResolvedYoutubePayload {
  durationText: string;
}

function parseYoutubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed || trimmed.length > 300) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let candidate = trimmed;
  if (!/^https?:\/\//i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!YOUTUBE_ALLOWED_HOSTS.has(hostname)) {
    return null;
  }

  let extracted: string | null = null;
  if (hostname === "youtu.be" || hostname === "www.youtu.be") {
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

  if (!extracted || !YOUTUBE_ID_REGEX.test(extracted)) {
    return null;
  }

  return extracted;
}

function clampString(value: unknown, maxLength: number, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const cleaned = value.replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, maxLength) : fallback;
}

async function resolveYoutubeFromOembed(videoId: string): Promise<ResolvedYoutubePayload> {
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
  const embedUrl = `https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1&playsinline=1&enablejsapi=1&rel=0`;
  const defaultThumb = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const fallback: ResolvedYoutubePayload = {
    videoId,
    title: "Son YouTube",
    authorName: "YouTube",
    thumbnailUrl: defaultThumb,
    watchUrl,
    embedUrl
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(watchUrl)}&format=json`;
    const upstream = await fetch(oembedUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "kris-her-web/1.0"
      },
      signal: controller.signal
    });

    if (!upstream.ok) {
      return fallback;
    }

    const json = (await upstream.json()) as {
      title?: unknown;
      author_name?: unknown;
      thumbnail_url?: unknown;
    };

    const rawThumb = typeof json.thumbnail_url === "string" ? json.thumbnail_url : "";
    const safeThumb = /^https:\/\/i\.ytimg\.com\//.test(rawThumb) ? rawThumb : defaultThumb;

    return {
      videoId,
      title: clampString(json.title, 60, fallback.title),
      authorName: clampString(json.author_name, 40, fallback.authorName),
      thumbnailUrl: safeThumb,
      watchUrl,
      embedUrl
    };
  } catch {
    return fallback;
  } finally {
    clearTimeout(timeout);
  }
}

function extractBalancedJsonObject(source: string, startBraceIndex: number): string | null {
  if (startBraceIndex < 0 || source[startBraceIndex] !== "{") return null;
  let depth = 0;
  let inString = false;
  let escaped = false;
  const maxScan = Math.min(source.length, startBraceIndex + 1_200_000);

  for (let i = startBraceIndex; i < maxScan; i += 1) {
    const ch = source[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === "\\") {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === "{") {
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(startBraceIndex, i + 1);
      }
    }
  }
  return null;
}

function extractYtInitialData(html: string): unknown | null {
  const markers = ["var ytInitialData = ", 'window["ytInitialData"] = ', "ytInitialData = "];
  for (const marker of markers) {
    const idx = html.indexOf(marker);
    if (idx === -1) continue;
    const braceIdx = html.indexOf("{", idx + marker.length);
    const jsonSlice = extractBalancedJsonObject(html, braceIdx);
    if (!jsonSlice) continue;
    try {
      return JSON.parse(jsonSlice) as unknown;
    } catch {
      // try next marker
    }
  }
  return null;
}

function readYtText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const obj = node as { simpleText?: unknown; runs?: unknown };
  if (typeof obj.simpleText === "string") {
    return obj.simpleText;
  }
  if (Array.isArray(obj.runs)) {
    return obj.runs
      .map((r) =>
        r && typeof r === "object" && typeof (r as { text?: unknown }).text === "string"
          ? (r as { text: string }).text
          : ""
      )
      .join("");
  }
  return "";
}

function collectYoutubeVideoRenderers(
  node: unknown,
  seenIds: Set<string>,
  results: YoutubeSearchResult[]
) {
  if (!node || typeof node !== "object" || results.length >= 6) return;

  if (Array.isArray(node)) {
    for (const item of node) {
      collectYoutubeVideoRenderers(item, seenIds, results);
      if (results.length >= 6) break;
    }
    return;
  }

  const record = node as Record<string, unknown>;
  if (record.videoRenderer && typeof record.videoRenderer === "object") {
    const vr = record.videoRenderer as Record<string, unknown>;
    const rawId = typeof vr.videoId === "string" ? vr.videoId.trim() : "";
    if (YOUTUBE_ID_REGEX.test(rawId) && !seenIds.has(rawId)) {
      const title = clampString(readYtText(vr.title), 60, "");
      if (title) {
        seenIds.add(rawId);
        const authorName = clampString(
          readYtText(vr.ownerText) || readYtText(vr.shortBylineText),
          40,
          "YouTube"
        );
        const durationText = clampString(readYtText(vr.lengthText), 16, "");
        results.push({
          videoId: rawId,
          title,
          authorName,
          durationText,
          thumbnailUrl: `https://i.ytimg.com/vi/${rawId}/hqdefault.jpg`,
          watchUrl: `https://www.youtube.com/watch?v=${rawId}`,
          embedUrl: `https://www.youtube-nocookie.com/embed/${rawId}?autoplay=1&playsinline=1&enablejsapi=1&rel=0`
        });
      }
    }
  }

  for (const key of Object.keys(record)) {
    if (results.length >= 6) break;
    collectYoutubeVideoRenderers(record[key], seenIds, results);
  }
}

async function searchYoutubeVideos(query: string): Promise<YoutubeSearchResult[]> {
  const cleaned = clampString(query, 100, "");
  if (!cleaned) return [];

  const directVideoId = parseYoutubeVideoId(cleaned);
  if (directVideoId) {
    const resolved = await resolveYoutubeFromOembed(directVideoId);
    return [{ ...resolved, durationText: "" }];
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);

  try {
    const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(cleaned)}&sp=EgIQAQ%253D%253D`;
    const upstream = await fetch(searchUrl, {
      method: "GET",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.8",
        Accept: "text/html,application/xhtml+xml"
      },
      signal: controller.signal
    });

    if (!upstream.ok || !upstream.url.startsWith("https://www.youtube.com/")) {
      return [];
    }

    const html = (await upstream.text()).slice(0, 2_000_000);
    const initialData = extractYtInitialData(html);
    if (!initialData) {
      return [];
    }

    const seenIds = new Set<string>();
    const results: YoutubeSearchResult[] = [];
    collectYoutubeVideoRenderers(initialData, seenIds, results);
    return results;
  } catch {
    return [];
  } finally {
    clearTimeout(timeout);
  }
}

function applySecurityHeaders(response: Response, extraHeaders?: Record<string, string>): Response {
  const headers = new Headers(response.headers);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("X-Frame-Options", "SAMEORIGIN");
  headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  headers.set("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  headers.set("Cross-Origin-Resource-Policy", "same-site");
  if (extraHeaders) {
    for (const [key, val] of Object.entries(extraHeaders)) {
      headers.set(key, val);
    }
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

function jsonResponse(payload: unknown, status = 200): Response {
  return applySecurityHeaders(
    new Response(JSON.stringify(payload), {
      status,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
      }
    })
  );
}

const MAX_BODY_BYTES = 32 * 1024;

async function readBodyUrlOrQuery(request: Request, key: "url" | "query"): Promise<{ value: string; tooLarge?: boolean }> {
  if (request.method === "GET") {
    const url = new URL(request.url);
    return { value: url.searchParams.get(key === "url" ? "url" : "q") || "" };
  }
  const contentLengthHeader = request.headers.get("Content-Length");
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return { value: "", tooLarge: true };
    }
  }
  try {
    const rawText = await request.text();
    if (rawText.length > MAX_BODY_BYTES) {
      return { value: "", tooLarge: true };
    }
    const body = JSON.parse(rawText) as Record<string, unknown>;
    return { value: typeof body[key] === "string" ? body[key] : "" };
  } catch {
    return { value: "" };
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      if (request.method !== "GET") {
        return jsonResponse({ error: "Méthode non autorisée." }, 405);
      }
      return jsonResponse({ ok: true });
    }

    if (url.pathname === "/api/youtube/resolve") {
      if (request.method !== "GET" && request.method !== "POST") {
        return jsonResponse({ error: "Méthode non autorisée." }, 405);
      }
      const { value: rawUrl, tooLarge } = await readBodyUrlOrQuery(request, "url");
      if (tooLarge) {
        return jsonResponse({ error: "Requête trop volumineuse." }, 413);
      }
      const videoId = parseYoutubeVideoId(rawUrl);
      if (!videoId) {
        return jsonResponse(
          { error: "Lien YouTube invalide. Utilise une URL youtube.com, music.youtube.com ou youtu.be." },
          400
        );
      }
      const resolved = await resolveYoutubeFromOembed(videoId);
      return jsonResponse(resolved);
    }

    if (url.pathname === "/api/youtube/search") {
      if (request.method !== "GET" && request.method !== "POST") {
        return jsonResponse({ error: "Méthode non autorisée." }, 405);
      }
      const { value: rawQuery, tooLarge } = await readBodyUrlOrQuery(request, "query");
      if (tooLarge) {
        return jsonResponse({ error: "Requête trop volumineuse." }, 413);
      }
      const cleaned = clampString(rawQuery, 100, "");
      if (cleaned.length < 2) {
        return jsonResponse({ error: "Tape au moins 2 caractères pour chercher une musique." }, 400);
      }
      const results = await searchYoutubeVideos(cleaned);
      return jsonResponse({ results });
    }

    if (url.pathname.startsWith("/api/")) {
      return jsonResponse({ error: "Route introuvable." }, 404);
    }

    const assetResponse = await env.ASSETS.fetch(request);
    return applySecurityHeaders(assetResponse);
  }
};
