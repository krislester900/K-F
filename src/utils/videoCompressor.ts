export const VIDEO_QUOTA_BYTES = 5 * 1024 * 1024; // 5 Mo
export const CLOUD_VIDEO_DATAURL_LIMIT = 540000; // ~400 Ko binary, safe under Firestore 1 Mo limit

export interface VideoInspectResult {
  sizeBytes: number;
  durationSec: number;
  width: number;
  height: number;
  exceedsQuota: boolean;
  needsCompressionForCloud: boolean;
  posterDataUrl: string;
}

export interface VideoCompressionResult {
  videoDataUrl: string;
  posterDataUrl: string;
  compressedBytes: number;
  durationSec: number;
  width: number;
  height: number;
  qualityNote: string;
}

export function formatBytesMo(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} Mo`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

function inferVideoMime(file: File): string {
  if (file.type && file.type.startsWith("video/")) return file.type;
  const ext = file.name.split(".").pop()?.toLowerCase();
  switch (ext) {
    case "mov":
      return "video/quicktime";
    case "webm":
      return "video/webm";
    case "3gp":
      return "video/3gpp";
    case "mkv":
      return "video/x-matroska";
    case "ogv":
    case "ogg":
      return "video/ogg";
    default:
      return "video/mp4";
  }
}

function withVideoMime(dataUrl: string, mime: string): string {
  if (!dataUrl.startsWith("data:")) return dataUrl;
  if (/^data:video\//i.test(dataUrl)) return dataUrl;
  return dataUrl.replace(/^data:[^;,]*;/, `data:${mime};`);
}

function readBlobAsDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Erreur lecture média"));
    reader.readAsDataURL(blob);
  });
}

function capturePosterFromVideo(video: HTMLVideoElement): string {
  try {
    const maxW = 320;
    const ratio = video.videoWidth > 0 ? Math.min(1, maxW / video.videoWidth) : 1;
    const w = Math.max(120, Math.round((video.videoWidth || 320) * ratio));
    const h = Math.max(90, Math.round((video.videoHeight || 180) * ratio));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return "";
    ctx.drawImage(video, 0, 0, w, h);
    let dataUrl = canvas.toDataURL("image/jpeg", 0.72);
    if (dataUrl.length > 34000) {
      dataUrl = canvas.toDataURL("image/jpeg", 0.45);
    }
    return dataUrl.length <= 34500 ? dataUrl : "";
  } catch {
    return "";
  }
}

export async function inspectVideoFile(file: File): Promise<VideoInspectResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.preload = "metadata";
    video.muted = true;
    video.playsInline = true;
    video.src = objectUrl;

    await new Promise<void>((resolve, reject) => {
      video.onloadeddata = () => resolve();
      video.onerror = () => reject(new Error("Format vidéo non pris en charge."));
      window.setTimeout(() => resolve(), 3500);
    });

    if (video.readyState >= 1 && video.duration > 0.4) {
      try {
        video.currentTime = Math.min(0.5, video.duration / 3);
        await new Promise<void>((resolve) => {
          video.onseeked = () => resolve();
          window.setTimeout(() => resolve(), 600);
        });
      } catch {
        // seek optional
      }
    }

    const posterDataUrl = capturePosterFromVideo(video);
    return {
      sizeBytes: file.size,
      durationSec: Math.max(1, Math.round(video.duration || 1)),
      width: video.videoWidth || 480,
      height: video.videoHeight || 270,
      exceedsQuota: file.size > VIDEO_QUOTA_BYTES,
      needsCompressionForCloud: file.size > 380 * 1024,
      posterDataUrl
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function transcodeOnce(
  file: File,
  opts: { maxWidth: number; fps: number; videoBitsPerSecond: number; maxDurationSec: number },
  onProgress?: (pct: number) => void
): Promise<VideoCompressionResult> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const video = document.createElement("video");
    video.src = objectUrl;
    video.muted = true;
    video.playsInline = true;
    video.crossOrigin = "anonymous";

    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("Impossible de décoder cette vidéo."));
    });

    const rawDuration = Math.max(1, video.duration || 5);
    const clipDuration = Math.min(rawDuration, opts.maxDurationSec);
    const scale = video.videoWidth > 0 ? Math.min(1, opts.maxWidth / video.videoWidth) : 1;
    const targetW = Math.max(160, Math.round(((video.videoWidth || 480) * scale) / 2) * 2);
    const targetH = Math.max(120, Math.round(((video.videoHeight || 270) * scale) / 2) * 2);

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas indisponible pour réduire la qualité.");
    }

    const stream = canvas.captureStream(opts.fps);
    // Attach audio track if browser exposes captureStream on HTMLVideoElement
    try {
      const videoWithStream = video as HTMLVideoElement & { captureStream?: () => MediaStream };
      if (typeof videoWithStream.captureStream === "function") {
        const vStream = videoWithStream.captureStream();
        vStream.getAudioTracks().forEach((track) => stream.addTrack(track));
      }
    } catch {
      // audio track optional
    }

    const mimeCandidates = [
      "video/webm;codecs=vp8,opus",
      "video/webm;codecs=vp8",
      "video/webm",
      "video/mp4"
    ];
    const mimeType = mimeCandidates.find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: opts.videoBitsPerSecond,
      audioBitsPerSecond: 32000
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const stoppedPromise = new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        resolve(new Blob(chunks, { type: recorder.mimeType || "video/webm" }));
      };
    });

    let posterDataUrl = "";
    let rafId = 0;
    let finished = false;

    video.currentTime = 0;
    recorder.start(200);
    await video.play();

    const startedAt = performance.now();
    const renderLoop = () => {
      if (finished) return;
      ctx.drawImage(video, 0, 0, targetW, targetH);
      if (!posterDataUrl && video.currentTime >= 0.05) {
        posterDataUrl = capturePosterFromVideo(video);
      }
      const elapsedSec = (performance.now() - startedAt) / 1000;
      const pct = Math.min(98, Math.round((Math.min(video.currentTime, clipDuration) / clipDuration) * 100));
      onProgress?.(pct);

      if (video.ended || video.currentTime >= clipDuration || elapsedSec >= clipDuration + 0.5) {
        finished = true;
        cancelAnimationFrame(rafId);
        video.pause();
        if (recorder.state !== "inactive") recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    const blob = await stoppedPromise;
    onProgress?.(100);
    const videoDataUrl = withVideoMime(
      await readBlobAsDataUrl(blob),
      blob.type && blob.type.startsWith("video/") ? blob.type : "video/webm"
    );

    return {
      videoDataUrl,
      posterDataUrl: posterDataUrl || capturePosterFromVideo(video),
      compressedBytes: blob.size,
      durationSec: Math.round(clipDuration),
      width: targetW,
      height: targetH,
      qualityNote: `${targetW}×${targetH} · ${formatBytesMo(blob.size)}`
    };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function prepareVideoForStatus(
  file: File,
  onProgress?: (pct: number) => void
): Promise<VideoCompressionResult> {
  const info = await inspectVideoFile(file);

  // If already compact enough to fit directly inside a Firestore document & under 5 Mo quota
  if (file.size <= 380 * 1024) {
    const rawDataUrl = withVideoMime(await readBlobAsDataUrl(file), inferVideoMime(file));
    if (rawDataUrl.length <= CLOUD_VIDEO_DATAURL_LIMIT) {
      onProgress?.(100);
      return {
        videoDataUrl: rawDataUrl,
        posterDataUrl: info.posterDataUrl,
        compressedBytes: file.size,
        durationSec: info.durationSec,
        width: info.width,
        height: info.height,
        qualityNote: `Qualité originale · ${formatBytesMo(file.size)}`
      };
    }
  }

  // Browser lacks MediaRecorder / captureStream: fall back cleanly
  if (typeof MediaRecorder === "undefined" || typeof HTMLCanvasElement.prototype.captureStream !== "function") {
    throw new Error("Ce navigateur ne permet pas la compression vidéo automatique. Choisis une vidéo plus courte.");
  }

  // Pass 1: Medium quality reduction (420p, 18fps, 170kbps, up to 14s)
  const pass1 = await transcodeOnce(
    file,
    { maxWidth: 420, fps: 18, videoBitsPerSecond: 170_000, maxDurationSec: 14 },
    (pct) => onProgress?.(Math.round(pct * 0.6))
  );
  if (pass1.videoDataUrl.length <= CLOUD_VIDEO_DATAURL_LIMIT) {
    onProgress?.(100);
    return {
      ...pass1,
      posterDataUrl: pass1.posterDataUrl || info.posterDataUrl,
      qualityNote: `${formatBytesMo(file.size)} → ${formatBytesMo(pass1.compressedBytes)} (${pass1.width}×${pass1.height})`
    };
  }

  // Pass 2: Stronger quality reduction so heavy >5 Mo videos stay affordable & publishable
  const pass2 = await transcodeOnce(
    file,
    { maxWidth: 320, fps: 14, videoBitsPerSecond: 105_000, maxDurationSec: 10 },
    (pct) => onProgress?.(60 + Math.round(pct * 0.4))
  );
  if (pass2.videoDataUrl.length <= CLOUD_VIDEO_DATAURL_LIMIT) {
    return {
      ...pass2,
      posterDataUrl: pass2.posterDataUrl || info.posterDataUrl,
      qualityNote: `${formatBytesMo(file.size)} → ${formatBytesMo(pass2.compressedBytes)} (qualité réduite)`
    };
  }

  // Pass 3: Ultra-compact fallback (240p, 12fps, 75kbps, 7s)
  const pass3 = await transcodeOnce(
    file,
    { maxWidth: 240, fps: 12, videoBitsPerSecond: 75_000, maxDurationSec: 7 },
    onProgress
  );
  if (pass3.videoDataUrl.length > CLOUD_VIDEO_DATAURL_LIMIT) {
    throw new Error("Même après réduction, cette vidéo dépasse la taille maximale du statut.");
  }
  return {
    ...pass3,
    posterDataUrl: pass3.posterDataUrl || info.posterDataUrl,
    qualityNote: `${formatBytesMo(file.size)} → ${formatBytesMo(pass3.compressedBytes)} (éco)`
  };
}
