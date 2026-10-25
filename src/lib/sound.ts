// Synthesized sound effects and chiptune music using the Web Audio API, so the
// game ships without audio files. Browsers only allow audio after a user
// gesture, so the context is created on the first pointer or key press.

type Track = 'menu' | 'game' | null;

interface SoundSettings {
  sfx: boolean;
  music: boolean;
}

const STORAGE_KEY = 'picross_sound';

function loadSettings(): SoundSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { sfx: true, music: true, ...JSON.parse(raw) };
  } catch {
    // Storage can be unavailable (private mode); fall back to defaults.
  }
  return { sfx: true, music: true };
}

let settings = loadSettings();
const listeners = new Set<() => void>();

let ctx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;

function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  const master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  sfxGain = ctx.createGain();
  sfxGain.gain.value = settings.sfx ? 0.5 : 0;
  sfxGain.connect(master);
  musicGain = ctx.createGain();
  musicGain.gain.value = settings.music ? 0.16 : 0;
  musicGain.connect(master);
  return ctx;
}

function unlock() {
  const c = ensureContext();
  if (!c) return;
  const startPending = () => {
    if (pendingTrack !== currentTrack) startTrack(pendingTrack);
  };
  if (c.state === 'suspended') c.resume().then(startPending);
  else startPending();
}

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
}

export function getSoundSettings(): SoundSettings {
  return settings;
}

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setSoundSettings(next: Partial<SoundSettings>) {
  settings = { ...settings, ...next };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore: the setting just won't persist.
  }
  if (ctx && sfxGain && musicGain) {
    sfxGain.gain.setTargetAtTime(settings.sfx ? 0.5 : 0, ctx.currentTime, 0.05);
    musicGain.gain.setTargetAtTime(settings.music ? 0.16 : 0, ctx.currentTime, 0.1);
  }
  listeners.forEach((l) => l());
}

// ---------- Synth primitives ----------

interface ToneOptions {
  freq: number;
  endFreq?: number;
  duration: number;
  type?: OscillatorType;
  volume?: number;
  delay?: number;
  attack?: number;
  out?: GainNode | null;
}

function tone({ freq, endFreq, duration, type = 'square', volume = 0.3, delay = 0, attack = 0.005, out }: ToneOptions) {
  const c = ensureContext();
  const dest = out ?? sfxGain;
  if (!c || !dest) return;
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t + duration);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain);
  gain.connect(dest);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

function noise(duration: number, volume = 0.2, delay = 0, highpass = 1000) {
  const c = ensureContext();
  if (!c || !sfxGain) return;
  const t = c.currentTime + delay;
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * duration), c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buffer;
  const filter = c.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = highpass;
  const gain = c.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(sfxGain);
  src.start(t);
}

const note = (semitones: number) => 440 * 2 ** ((semitones - 9) / 12); // 0 = C4

// Pentatonic steps so consecutive fills sound like a little melody.
const FILL_SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
let fillStep = 0;
let lastFill = 0;

export const sfx = {
  click() {
    tone({ freq: 660, endFreq: 880, duration: 0.06, volume: 0.15 });
  },
  hover() {
    tone({ freq: 1200, duration: 0.025, type: 'sine', volume: 0.05 });
  },
  fill() {
    const now = performance.now();
    if (now - lastFill > 600) fillStep = 0;
    lastFill = now;
    tone({ freq: note(FILL_SCALE[fillStep % FILL_SCALE.length] + 12), duration: 0.08, type: 'square', volume: 0.12 });
    fillStep++;
  },
  mark() {
    tone({ freq: 300, endFreq: 180, duration: 0.07, type: 'triangle', volume: 0.25 });
  },
  erase() {
    tone({ freq: 500, endFreq: 250, duration: 0.06, type: 'sine', volume: 0.15 });
  },
  pickColor() {
    tone({ freq: 880, duration: 0.05, type: 'sine', volume: 0.18 });
    tone({ freq: 1320, duration: 0.07, type: 'sine', volume: 0.12, delay: 0.04 });
  },
  lineComplete() {
    [0, 4, 7, 12].forEach((s, i) => tone({ freq: note(s + 12), duration: 0.12, type: 'square', volume: 0.1, delay: i * 0.045 }));
  },
  error() {
    tone({ freq: 220, endFreq: 140, duration: 0.25, type: 'sawtooth', volume: 0.18 });
    tone({ freq: 207, endFreq: 130, duration: 0.25, type: 'sawtooth', volume: 0.12, delay: 0.12 });
  },
  success() {
    const melody = [0, 4, 7, 12, 7, 12, 16];
    melody.forEach((s, i) => tone({ freq: note(s + 12), duration: 0.18, type: 'square', volume: 0.14, delay: i * 0.09 }));
    tone({ freq: note(0), duration: 0.6, type: 'triangle', volume: 0.25, delay: 0.54 });
    noise(0.4, 0.06, 0.54, 4000);
  },
  fanfare() {
    const seq: [number, number][] = [[0, 0.15], [0, 0.15], [0, 0.15], [4, 0.4], [2, 0.15], [4, 0.15], [7, 0.7]];
    let t = 0;
    for (const [s, d] of seq) {
      tone({ freq: note(s + 12), duration: d, type: 'square', volume: 0.15, delay: t });
      tone({ freq: note(s), duration: d, type: 'triangle', volume: 0.2, delay: t });
      t += d * 0.9;
    }
    noise(0.8, 0.05, t - 0.6, 5000);
  },
  join() {
    tone({ freq: note(7), duration: 0.1, type: 'square', volume: 0.12 });
    tone({ freq: note(12), duration: 0.16, type: 'square', volume: 0.12, delay: 0.08 });
  },
  vote() {
    tone({ freq: note(12), endFreq: note(19), duration: 0.12, type: 'triangle', volume: 0.25 });
  },
  tick() {
    tone({ freq: 1000, duration: 0.04, type: 'square', volume: 0.08 });
  },
  countdown(final = false) {
    if (final) {
      tone({ freq: note(24), duration: 0.45, type: 'square', volume: 0.15 });
      tone({ freq: note(12), duration: 0.45, type: 'triangle', volume: 0.25 });
    } else {
      tone({ freq: note(12), duration: 0.15, type: 'square', volume: 0.15 });
    }
  },
  reveal() {
    tone({ freq: 200, endFreq: 1200, duration: 0.5, type: 'sine', volume: 0.15 });
    [12, 16, 19, 24].forEach((s, i) => tone({ freq: note(s + 12), duration: 0.2, type: 'sine', volume: 0.1, delay: 0.3 + i * 0.07 }));
  },
  whoosh() {
    noise(0.35, 0.12, 0, 600);
    tone({ freq: 300, endFreq: 900, duration: 0.3, type: 'sine', volume: 0.06 });
  },
};

// ---------- Music ----------

// Each pattern is 16 steps of eighth notes; numbers are semitones from C4, null is a rest.
type Pattern = (number | null)[];

interface Song {
  bpm: number;
  chords: number[]; // root per bar (semitones)
  melody: Pattern[]; // one pattern per bar
  arp: number[]; // chord shape used for the arpeggio
}

const SONGS: Record<Exclude<Track, null>, Song> = {
  menu: {
    bpm: 112,
    chords: [0, -3, 5, 7],
    arp: [0, 4, 7, 12],
    melody: [
      [12, null, 16, null, 19, null, 16, null, 14, null, 12, null, 14, 16, null, null],
      [9, null, 12, null, 16, null, 12, null, 14, null, 12, null, 9, null, null, null],
      [17, null, 16, null, 14, null, 12, null, 14, null, 17, null, 21, null, 19, null],
      [19, null, null, 17, 16, null, 14, null, 11, null, 14, null, 19, null, null, null],
    ],
  },
  game: {
    bpm: 132,
    chords: [-3, 5, 0, 7],
    arp: [0, 3, 7, 12],
    melody: [
      [9, 12, 16, 12, 21, null, 19, 16, 17, null, 16, null, 12, null, 14, null],
      [17, null, 21, null, 24, null, 21, 17, 19, null, 17, null, 16, null, 12, null],
      [16, null, 19, null, 24, null, 19, null, 21, 19, 16, null, 12, null, null, null],
      [14, null, 19, null, 23, null, 21, 19, 17, null, 14, null, 11, null, 7, null],
    ],
  },
};

let currentTrack: Track = null;
let pendingTrack: Track = null;
let schedulerId: number | null = null;
let nextStepTime = 0;
let step = 0;

function scheduleStep(song: Song, time: number) {
  const bar = Math.floor(step / 16) % song.chords.length;
  const s = step % 16;
  const root = song.chords[bar];
  const eighth = 60 / song.bpm / 2;
  const c = ctx!;
  const delay = Math.max(0, time - c.currentTime);

  // Bass on every quarter note.
  if (s % 2 === 0) {
    tone({ freq: note(root - 12), duration: eighth * 1.6, type: 'triangle', volume: 0.5, delay, out: musicGain });
  }
  // Soft arpeggio.
  const arpNote = song.arp[s % song.arp.length];
  tone({ freq: note(root + arpNote), duration: eighth * 0.8, type: 'square', volume: 0.08, delay, out: musicGain });
  // Lead melody.
  const m = song.melody[bar][s];
  if (m !== null) tone({ freq: note(m), duration: eighth * 1.5, type: 'square', volume: 0.16, delay, out: musicGain });
  // Hi-hat on off-beats.
  if (s % 2 === 1 && ctx && musicGain) {
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.03), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = 0.12;
    const f = ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 7000;
    src.connect(f);
    f.connect(g);
    g.connect(musicGain);
    src.start(time);
  }
}

function startTrack(track: Track) {
  if (schedulerId !== null) {
    clearInterval(schedulerId);
    schedulerId = null;
  }
  currentTrack = track;
  const c = ensureContext();
  if (!track || !c || c.state !== 'running') {
    currentTrack = null;
    return;
  }
  const song = SONGS[track];
  step = 0;
  nextStepTime = c.currentTime + 0.1;
  const eighth = 60 / song.bpm / 2;
  schedulerId = window.setInterval(() => {
    while (nextStepTime < c.currentTime + 0.2) {
      scheduleStep(song, nextStepTime);
      nextStepTime += eighth;
      step++;
    }
  }, 50);
}

/** Switches the background music. It starts as soon as audio is unlocked. */
export function playMusic(track: Track) {
  pendingTrack = track;
  if (track === currentTrack) return;
  if (ctx?.state === 'running') startTrack(track);
}
