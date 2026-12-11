export interface VoiceRecordingResult {
  durationSec: number;
  audioDataUrl: string;
  usedFallbackSynth: boolean;
}

let activeAudioEl: HTMLAudioElement | null = null;
let activeSynthStop: (() => void) | null = null;
let playingVoiceId: string | null = null;
const voiceListeners = new Set<(id: string | null) => void>();

function notifyVoiceListeners() {
  for (const fn of voiceListeners) fn(playingVoiceId);
}

export function subscribeVoicePlayback(cb: (id: string | null) => void): () => void {
  voiceListeners.add(cb);
  cb(playingVoiceId);
  return () => {
    voiceListeners.delete(cb);
  };
}

export function stopVoicePlayback(): void {
  if (activeAudioEl) {
    try {
      activeAudioEl.pause();
      activeAudioEl.currentTime = 0;
    } catch {
      // ignore
    }
    activeAudioEl = null;
  }
  if (activeSynthStop) {
    activeSynthStop();
    activeSynthStop = null;
  }
  playingVoiceId = null;
  notifyVoiceListeners();
}

export function playCallTone(kind: "ring" | "end" | "test"): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    void ctx.resume();
    const now = ctx.currentTime;

    const notes =
      kind === "ring"
        ? [523.25, 659.25, 783.99]
        : kind === "end"
          ? [493.88, 392.0, 293.66]
          : [440, 554.37, 659.25, 880];

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      const t0 = now + idx * 0.1;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(0.001, t0);
      gain.gain.linearRampToValueAtTime(0.07, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.16);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // AudioContext unavailable
  }
}

export function toggleVoiceNotePlayback(
  msgId: string,
  audioDataUrl?: string,
  durationSec = 3
): void {
  if (playingVoiceId === msgId) {
    stopVoicePlayback();
    return;
  }
  stopVoicePlayback();
  playingVoiceId = msgId;
  notifyVoiceListeners();

  const SAFE_AUDIO_DATA_URL_REGEX =
    /^data:audio\/(webm|mp4|ogg|mpeg|wav|aac)(; ?[a-zA-Z0-9-]+=[a-zA-Z0-9._," -]{1,48}){0,2};base64,[A-Za-z0-9+/=]+$/;

  if (audioDataUrl && SAFE_AUDIO_DATA_URL_REGEX.test(audioDataUrl)) {
    try {
      const audio = new Audio(audioDataUrl);
      activeAudioEl = audio;
      audio.onended = () => {
        if (playingVoiceId === msgId) stopVoicePlayback();
      };
      audio.onerror = () => {
        if (playingVoiceId === msgId) stopVoicePlayback();
      };
      void audio.play().catch(() => {
        if (playingVoiceId === msgId) stopVoicePlayback();
      });
      return;
    } catch {
      // fallback below
    }
  }

  // Fallback audible chime sequence if no audio data URL is present
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) {
      stopVoicePlayback();
      return;
    }
    const ctx = new AudioCtx();
    void ctx.resume();
    const freqs = [329.63, 392.0, 440.0, 523.25, 392.0];
    let step = 0;
    const playStep = () => {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freqs[step % freqs.length], now);
      step += 1;
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.24);
    };
    playStep();
    const intervalId = window.setInterval(playStep, 260);
    const timeoutId = window.setTimeout(
      () => stopVoicePlayback(),
      Math.max(1500, Math.min(8000, durationSec * 1000))
    );
    activeSynthStop = () => {
      window.clearInterval(intervalId);
      window.clearTimeout(timeoutId);
      void ctx.close().catch(() => {});
    };
  } catch {
    stopVoicePlayback();
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => reject(new Error("Erreur lecture audio"));
    reader.readAsDataURL(blob);
  });
}

export interface ActiveRecorderSession {
  stop: () => Promise<VoiceRecordingResult>;
  cancel: () => void;
  hasRealMic: boolean;
}

export async function createVoiceRecorderSession(
  onLevel?: (level: number) => void
): Promise<ActiveRecorderSession> {
  const startedAt = Date.now();

  if (
    typeof navigator === "undefined" ||
    !navigator.mediaDevices ||
    typeof MediaRecorder === "undefined"
  ) {
    return {
      hasRealMic: false,
      cancel: () => {},
      stop: async () => ({
        durationSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
        audioDataUrl: "",
        usedFallbackSynth: true
      })
    };
  }

  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const preferredTypes = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
    const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t));
    const recorder = new MediaRecorder(stream, {
      ...(mimeType ? { mimeType } : {}),
      audioBitsPerSecond: 16000
    });

    const chunks: Blob[] = [];
    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        chunks.push(ev.data);
      }
    };

    // Optional live meter
    let levelTimer: number | null = null;
    let meterCtx: AudioContext | null = null;
    if (onLevel) {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          meterCtx = new AudioCtx();
          const source = meterCtx.createMediaStreamSource(stream);
          const analyser = meterCtx.createAnalyser();
          analyser.fftSize = 64;
          source.connect(analyser);
          const buf = new Uint8Array(analyser.frequencyBinCount);
          levelTimer = window.setInterval(() => {
            analyser.getByteFrequencyData(buf);
            const avg = buf.reduce((acc, v) => acc + v, 0) / Math.max(1, buf.length);
            onLevel(Math.min(1, avg / 90));
          }, 90);
        }
      } catch {
        // meter optional
      }
    }

    const cleanup = () => {
      if (levelTimer !== null) {
        window.clearInterval(levelTimer);
        levelTimer = null;
      }
      if (meterCtx) {
        void meterCtx.close().catch(() => {});
        meterCtx = null;
      }
      stream.getTracks().forEach((t) => t.stop());
    };

    recorder.start(250);

    return {
      hasRealMic: true,
      cancel: () => {
        try {
          if (recorder.state !== "inactive") recorder.stop();
        } catch {
          // ignore
        }
        cleanup();
      },
      stop: () =>
        new Promise<VoiceRecordingResult>((resolve) => {
          const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
          recorder.onstop = async () => {
            cleanup();
            try {
              const blob = new Blob(chunks, { type: recorder.mimeType || "audio/webm" });
              const rawUrl = await blobToDataUrl(blob);
              const safeUrl = rawUrl.length <= 59000 ? rawUrl : "";
              resolve({
                durationSec,
                audioDataUrl: safeUrl,
                usedFallbackSynth: !safeUrl
              });
            } catch {
              resolve({
                durationSec,
                audioDataUrl: "",
                usedFallbackSynth: true
              });
            }
          };
          try {
            if (recorder.state !== "inactive") recorder.stop();
            else {
              cleanup();
              resolve({ durationSec, audioDataUrl: "", usedFallbackSynth: true });
            }
          } catch {
            cleanup();
            resolve({ durationSec, audioDataUrl: "", usedFallbackSynth: true });
          }
        })
    };
  } catch {
    return {
      hasRealMic: false,
      cancel: () => {},
      stop: async () => ({
        durationSec: Math.max(1, Math.round((Date.now() - startedAt) / 1000)),
        audioDataUrl: "",
        usedFallbackSynth: true
      })
    };
  }
}
