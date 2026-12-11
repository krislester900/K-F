export type ThoughtMusicPreset = "none" | "lofi" | "pop" | "night" | "funk" | "youtube";

export interface MusicPresetMeta {
  id: ThoughtMusicPreset;
  label: string;
  defaultTitle: string;
  bpm: number;
  notes: number[];
  wave: OscillatorType;
}

export const MUSIC_PRESETS: MusicPresetMeta[] = [
  { id: "none", label: "Aucune", defaultTitle: "", bpm: 0, notes: [], wave: "sine" },
  {
    id: "youtube",
    label: "YouTube URL",
    defaultTitle: "Son YouTube",
    bpm: 0,
    notes: [],
    wave: "sine"
  },
  {
    id: "lofi",
    label: "Lofi Matcha",
    defaultTitle: "Matcha Tape · 90 BPM",
    bpm: 90,
    notes: [261.63, 329.63, 392.0, 493.88, 349.23, 440.0, 523.25, 392.0],
    wave: "sine"
  },
  {
    id: "pop",
    label: "Pop Street",
    defaultTitle: "Pop Street Bounce",
    bpm: 118,
    notes: [329.63, 392.0, 493.88, 587.33, 523.25, 440.0, 392.0, 493.88],
    wave: "triangle"
  },
  {
    id: "night",
    label: "Night Drive",
    defaultTitle: "Nocturne 808 · Paris",
    bpm: 105,
    notes: [220.0, 261.63, 329.63, 392.0, 246.94, 293.66, 349.23, 329.63],
    wave: "sawtooth"
  },
  {
    id: "funk",
    label: "Solar Funk",
    defaultTitle: "Solar Funk Club",
    bpm: 114,
    notes: [293.66, 349.23, 440.0, 523.25, 392.0, 440.0, 587.33, 523.25],
    wave: "triangle"
  }
];

let audioCtx: AudioContext | null = null;
let loopInterval: number | null = null;
let activeId: string | null = null;
const listeners = new Set<(playingId: string | null) => void>();

function notifyListeners() {
  for (const fn of listeners) fn(activeId);
}

export function subscribeMusicPlayer(cb: (playingId: string | null) => void): () => void {
  listeners.add(cb);
  cb(activeId);
  return () => {
    listeners.delete(cb);
  };
}

export function stopThoughtMusic(): void {
  if (loopInterval !== null) {
    window.clearInterval(loopInterval);
    loopInterval = null;
  }
  activeId = null;
  notifyListeners();
}

export function toggleThoughtMusic(playKey: string, presetId: ThoughtMusicPreset): void {
  if (presetId === "none") return;
  if (activeId === playKey) {
    stopThoughtMusic();
    return;
  }

  stopThoughtMusic();
  const meta = MUSIC_PRESETS.find((m) => m.id === presetId);
  if (!meta || meta.notes.length === 0) return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }

    activeId = playKey;
    notifyListeners();

    let step = 0;
    const stepMs = Math.round((60 / meta.bpm) * 500);

    const playNote = () => {
      if (!audioCtx || activeId !== playKey) return;
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const freq = meta.notes[step % meta.notes.length];
      step += 1;

      osc.type = meta.wave;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(meta.wave === "sawtooth" ? 0.035 : 0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + stepMs / 1000);

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + stepMs / 1000 + 0.03);
    };

    playNote();
    loopInterval = window.setInterval(playNote, stepMs);
  } catch {
    stopThoughtMusic();
  }
}

let lastTickAt = 0;

export function playPersonaSlideTick(): void {
  const nowMs = Date.now();
  if (nowMs - lastTickAt < 45) return;
  lastTickAt = nowMs;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!audioCtx) audioCtx = new AudioCtx();
    if (audioCtx.state === "suspended") {
      void audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.032);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.035, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.042);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.045);
  } catch {
    // ignore audio errors
  }
}
