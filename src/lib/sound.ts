import { useSettings } from '@/store/settings';
import { fileSrc } from './api';

/**
 * Original sound effects synthesized with the Web Audio API (no third-party
 * samples). Users can replace the roulette tick/result with their own files.
 */
export type SoundName = 'click' | 'toggle' | 'tick' | 'win' | 'achievement' | 'notify' | 'launch' | 'whoosh';

const CATEGORY: Record<SoundName, 'ui' | 'roulette' | 'notify' | 'achievement'> = {
  click: 'ui',
  toggle: 'ui',
  tick: 'roulette',
  win: 'roulette',
  whoosh: 'roulette',
  achievement: 'achievement',
  notify: 'notify',
  launch: 'ui',
};

class SoundEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private custom = new Map<string, AudioBuffer | null>();
  private lastTick = 0;

  private ensure() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  private enabled(name: SoundName) {
    const s = useSettings.getState().sound;
    return !s.muted && s.volume > 0 && s[CATEGORY[name]];
  }

  private tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number, glideTo?: number) {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, start + dur);
    g.gain.setValueAtTime(0.0001, start);
    g.gain.exponentialRampToValueAtTime(gain, start + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
    osc.connect(g).connect(this.master!);
    osc.start(start);
    osc.stop(start + dur + 0.02);
  }

  private noise(start: number, dur: number, gain: number, freq: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(this.master!);
    src.start(start);
  }

  private async loadCustom(path: string) {
    if (this.custom.has(path)) return this.custom.get(path) ?? null;
    this.custom.set(path, null);
    try {
      const url = fileSrc(path);
      if (!url) return null;
      const buf = await (await fetch(url)).arrayBuffer();
      const decoded = await this.ensure().decodeAudioData(buf);
      this.custom.set(path, decoded);
      return decoded;
    } catch {
      return null;
    }
  }

  private playBuffer(b: AudioBuffer, gain = 1) {
    const ctx = this.ensure();
    const src = ctx.createBufferSource();
    src.buffer = b;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g).connect(this.master!);
    src.start();
  }

  /** Preloads user sounds so ticks have no latency during a spin. */
  preloadCustom() {
    const r = useSettings.getState().roulette;
    if (r.tickSound) void this.loadCustom(r.tickSound);
    if (r.winSound) void this.loadCustom(r.winSound);
  }

  play(name: SoundName, opts: { pitch?: number; force?: boolean } = {}) {
    if (!opts.force && !this.enabled(name)) return;
    const ctx = this.ensure();
    const vol = useSettings.getState().sound.volume;
    this.master!.gain.value = vol;
    const t = ctx.currentTime + 0.005;
    const r = useSettings.getState().roulette;

    if (name === 'tick') {
      const nowMs = performance.now();
      if (nowMs - this.lastTick < 28) return; // avoid buzzing at very high speed
      this.lastTick = nowMs;
      const custom = r.tickSound ? this.custom.get(r.tickSound) : null;
      if (custom) return this.playBuffer(custom, 0.8);
      const p = opts.pitch ?? 1;
      this.tone(1900 * p, t, 0.035, 'square', 0.05);
      this.noise(t, 0.02, 0.18, 3200);
      return;
    }
    if (name === 'win') {
      const custom = r.winSound ? this.custom.get(r.winSound) : null;
      if (custom) return this.playBuffer(custom);
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, t + i * 0.075, 0.42, 'triangle', 0.16));
      this.tone(1567.98, t + 0.3, 0.6, 'sine', 0.06);
      return;
    }
    switch (name) {
      case 'click':
        this.tone(880, t, 0.05, 'sine', 0.06, 660);
        break;
      case 'toggle':
        this.tone(660, t, 0.06, 'sine', 0.06, 990);
        break;
      case 'achievement':
        [659.25, 830.61, 987.77, 1318.5].forEach((f, i) => this.tone(f, t + i * 0.09, 0.55, 'triangle', 0.13));
        this.tone(1975.5, t + 0.36, 0.7, 'sine', 0.05);
        break;
      case 'notify':
        this.tone(987.77, t, 0.14, 'sine', 0.09);
        this.tone(1318.5, t + 0.1, 0.22, 'sine', 0.08);
        break;
      case 'launch':
        this.tone(220, t, 0.35, 'sawtooth', 0.04, 880);
        this.tone(440, t + 0.05, 0.35, 'triangle', 0.06, 1320);
        break;
      case 'whoosh':
        this.noise(t, 0.4, 0.25, 900);
        break;
    }
  }
}

export const sound = new SoundEngine();
