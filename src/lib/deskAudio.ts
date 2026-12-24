/**
 * Subtle, zero-dependency procedural Web Audio foley for Folio.
 * Everything is strictly opt-in (off by default) and synthesized locally—
 * no external audio files, no autoplay, zero bundle bloat.
 */

let audioCtx: AudioContext | null = null;
let rainNode: { source: AudioBufferSourceNode; gain: GainNode; filter: BiquadFilterNode } | null = null;

function getContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

/** Soft paper-page rustle when opening an entry or flipping a prompt */
export function playPaperFlip(): void {
  const ctx = getContext();
  if (!ctx) return;

  const duration = 0.14;
  const sampleCount = Math.floor(ctx.sampleRate * duration);
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < sampleCount; i += 1) {
    const t = i / sampleCount;
    const envelope = Math.sin(Math.PI * t) * Math.pow(1 - t, 0.7);
    data[i] = (Math.random() * 2 - 1) * envelope * 0.22;
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, ctx.currentTime);
  filter.frequency.exponentialRampToValueAtTime(2400, ctx.currentTime + duration);
  filter.Q.value = 1.1;

  const gain = ctx.createGain();
  gain.gain.value = 0.22;

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
}

/** Quiet, muffled wooden/ink stamp thump when pressing the sun seal */
export function playStampPress(): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(155, now);
  osc.frequency.exponentialRampToValueAtTime(52, now + 0.11);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.28, now + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.16);
}

/** Velvety soft mechanical key click while typing in Focus/editor mode */
export function playSoftKeyTick(): void {
  const ctx = getContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  // Slight organic pitch variation so it never sounds robotic
  const base = 360 + Math.random() * 110;
  osc.frequency.setValueAtTime(base, now);
  osc.frequency.exponentialRampToValueAtTime(120, now + 0.025);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(0.055, now + 0.003);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.04);
}

/** Gentle filtered pink-ish rain ambience for quiet reading or writing */
export function setAmbientRain(enabled: boolean): void {
  if (!enabled) {
    if (rainNode && audioCtx) {
      const { source, gain } = rainNode;
      gain.gain.cancelScheduledValues(audioCtx.currentTime);
      gain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.18);
      window.setTimeout(() => {
        try {
          source.stop();
          source.disconnect();
        } catch {
          // already stopped
        }
      }, 650);
      rainNode = null;
    }
    return;
  }

  const ctx = getContext();
  if (!ctx || rainNode) return;

  const bufferSeconds = 3;
  const sampleCount = ctx.sampleRate * bufferSeconds;
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);

  // Simple Voss-like smoothing for warm, non-harsh rain noise
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < sampleCount; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.950 * b2 + white * 0.048;
    data[i] = (b0 + b1 + b2 + white * 0.018) * 1.4;
  }

  // Blend the tail into the head so the loop has no audible seam.
  const fade = Math.floor(ctx.sampleRate * 0.25);
  for (let i = 0; i < fade; i += 1) {
    const t = i / fade;
    data[i] = data[i] * t + data[sampleCount - fade + i] * (1 - t);
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.loopEnd = (sampleCount - fade) / ctx.sampleRate;

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 920;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ctx.currentTime);
  gain.gain.setTargetAtTime(0.09, ctx.currentTime, 0.45);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();

  rainNode = { source, gain, filter };
}
