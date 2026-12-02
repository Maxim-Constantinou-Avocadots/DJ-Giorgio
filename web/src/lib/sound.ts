// One shared sound engine for every island on the page (nav toggle, hero toggle, the equaliser).
// Browsers only start audio after a click, so nothing plays until the visitor asks.
//
// TRACK_URL: put the client's licensed track in /public/audio/ and set its path here. Until then a
// short house loop is synthesised in the browser so the equaliser has something to react to.
const TRACK_URL: string | null = null;

type Listener = () => void;

let ac: AudioContext | null = null;
let master: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let audioEl: HTMLAudioElement | null = null;
let noise: AudioBuffer | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextTime = 0;
let stepIndex = 0;
let playing = false;
const listeners = new Set<Listener>();
const bins = new Uint8Array(32);

const emit = () => listeners.forEach((fn) => fn());

export const sound = {
  subscribe(fn: Listener) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  isPlaying: () => playing,
  /** Frequency bins 0..255, or null when silent. */
  levels(): Uint8Array | null {
    if (!playing || !analyser) return null;
    analyser.getByteFrequencyData(bins);
    return bins;
  },
  async toggle() {
    try {
      if (!ac) init();
      if (!ac || !master) return;
      if (playing) {
        playing = false;
        master.gain.setTargetAtTime(0, ac.currentTime, 0.12);
        if (timer) clearInterval(timer);
        timer = null;
        setTimeout(() => {
          if (!playing) {
            audioEl?.pause();
            ac?.suspend();
          }
        }, 500);
      } else {
        playing = true;
        await ac.resume();
        master.gain.setTargetAtTime(0.5, ac.currentTime, 0.4);
        if (audioEl) {
          await audioEl.play();
        } else {
          nextTime = ac.currentTime + 0.06;
          if (timer) clearInterval(timer);
          timer = setInterval(schedule, 25);
        }
      }
    } catch {
      playing = false;
    }
    emit();
  },
};

function init() {
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = 0;
  analyser = ac.createAnalyser();
  analyser.fftSize = 64;
  analyser.smoothingTimeConstant = 0.8;
  master.connect(analyser);
  analyser.connect(ac.destination);
  if (TRACK_URL) {
    audioEl = new Audio(TRACK_URL);
    audioEl.loop = true;
    audioEl.crossOrigin = "anonymous";
    ac.createMediaElementSource(audioEl).connect(master);
    return;
  }
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

// ---- the placeholder loop: 122 bpm, four-bar A minor progression ----------------------------------
const CHORDS = [
  [55, 220, 261.6, 329.6],
  [43.65, 174.6, 220, 261.6],
  [65.41, 196, 261.6, 329.6],
  [49, 196, 246.9, 293.7],
];

function schedule() {
  if (!ac) return;
  const spb = 60 / 122 / 4;
  while (nextTime < ac.currentTime + 0.12) {
    hit(stepIndex, nextTime, spb);
    nextTime += spb;
    stepIndex = (stepIndex + 1) % 64;
  }
}

function hit(s: number, t: number, spb: number) {
  const b = s % 16;
  const chord = CHORDS[Math.floor(s / 16)];
  if (b % 4 === 0) kick(t);
  if (b % 4 === 2) {
    noiseHit(t, "highpass", 7500, 0.2, 0.05);
    bass(chord[0], t);
  }
  if (b % 2 === 1) noiseHit(t, "highpass", 9000, 0.06, 0.03);
  if (b === 4 || b === 12) noiseHit(t, "bandpass", 1400, 0.32, 0.16);
  if (b === 0) pad(chord.slice(1), t, spb * 16);
}

function kick(t: number) {
  if (!ac || !master) return;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.4);
}

function noiseHit(t: number, type: BiquadFilterType, freq: number, vol: number, dur: number) {
  if (!ac || !master || !noise) return;
  const s = ac.createBufferSource();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  s.buffer = noise;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  s.connect(f).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur + 0.02);
}

function bass(freq: number, t: number) {
  if (!ac || !master) return;
  const o = ac.createOscillator();
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  o.type = "sawtooth";
  o.frequency.value = freq * 2;
  f.type = "lowpass";
  f.frequency.value = 380;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.2, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(f).connect(g).connect(master);
  o.start(t);
  o.stop(t + 0.22);
}

function pad(chord: number[], t: number, dur: number) {
  if (!ac || !master) return;
  const f = ac.createBiquadFilter();
  const g = ac.createGain();
  f.type = "lowpass";
  f.frequency.setValueAtTime(600, t);
  f.frequency.linearRampToValueAtTime(1700, t + dur * 0.5);
  f.frequency.linearRampToValueAtTime(700, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.045, t + 0.4);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  f.connect(g).connect(master);
  for (const freq of chord) {
    for (const detune of [-7, 7]) {
      const o = ac.createOscillator();
      o.type = "sawtooth";
      o.frequency.value = freq;
      o.detune.value = detune;
      o.connect(f);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
}
