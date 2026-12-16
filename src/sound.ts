import { Platform } from 'react-native';
import type { SkyMood } from './theme';

type WebAudioCtx = AudioContext;

/**
 * Pure Web Audio API procedural coastal soundscape & tactile Foley SFX.
 * Zero external files or network requests; safely no-ops on native platforms.
 */
class CoastalSoundscape {
  private ctx: WebAudioCtx | null = null;
  private master: GainNode | null = null;
  private delayNode: DelayNode | null = null;
  private delayFeedback: GainNode | null = null;
  private cricketGain: GainNode | null = null;
  private waveFilter1: BiquadFilterNode | null = null;
  private waveFilter2: BiquadFilterNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private birdTimer: ReturnType<typeof setTimeout> | null = null;
  private owlTimer: ReturnType<typeof setTimeout> | null = null;
  private enabled = false;
  private mood: SkyMood = 'morning';
  private initialized = false;
  private visBound = false;

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setMood(next: SkyMood): void {
    this.mood = next;
    if (!this.ctx || !this.cricketGain || !this.waveFilter1) return;
    const now = this.ctx.currentTime;
    const cricketTarget = next === 'night' ? 0.04 : next === 'golden' ? 0.008 : 0.0;
    this.cricketGain.gain.cancelScheduledValues(now);
    this.cricketGain.gain.setTargetAtTime(cricketTarget, now, 1.1);
    const waveBright = next === 'morning' ? 390 : next === 'golden' ? 340 : 280;
    this.waveFilter1.frequency.cancelScheduledValues(now);
    this.waveFilter1.frequency.setTargetAtTime(waveBright, now, 1.2);
    if (this.waveFilter2) {
      const waveBright2 = next === 'morning' ? 300 : next === 'golden' ? 260 : 210;
      this.waveFilter2.frequency.cancelScheduledValues(now);
      this.waveFilter2.frequency.setTargetAtTime(waveBright2, now, 1.2);
    }
  }

  public async toggle(): Promise<boolean> {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return false;
    if (this.enabled) {
      this.disable();
      return false;
    }
    await this.enable();
    return this.enabled;
  }

  public async enable(): Promise<void> {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;

    if (!this.ctx) {
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        return;
      }
    }
    if (!this.initialized) {
      this.buildGraph(this.ctx);
      this.initialized = true;
    }
    this.enabled = true;
    this.bindVisibility();

    const now = this.ctx.currentTime;
    this.master!.gain.cancelScheduledValues(now);
    this.master!.gain.setValueAtTime(Math.max(0.0001, this.master!.gain.value), now);
    this.master!.gain.linearRampToValueAtTime(0.46, now + 0.85);
    this.setMood(this.mood);

    // Greet the user with a gentle soft bird call right after enabling in daylight/sunset
    if (this.mood === 'morning' || this.mood === 'golden') {
      setTimeout(() => this.playBirdChirp(0.35), 420);
    }
    this.scheduleBird();
    this.scheduleOwl();
  }

  public disable(): void {
    this.enabled = false;
    this.clearTimers();
    if (!this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.0001, now, 0.18);
  }

  public dispose(): void {
    this.disable();
    if (typeof document !== 'undefined' && this.visBound) {
      document.removeEventListener('visibilitychange', this.onVisibility);
      this.visBound = false;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.initialized = false;
    }
  }

  private bindVisibility(): void {
    if (this.visBound || typeof document === 'undefined') return;
    document.addEventListener('visibilitychange', this.onVisibility);
    this.visBound = true;
  }

  private onVisibility = (): void => {
    if (!this.ctx || !this.enabled) return;
    if (document.hidden) {
      this.ctx.suspend().catch(() => {});
    } else {
      this.ctx.resume().catch(() => {});
    }
  };

  private clearTimers(): void {
    if (this.birdTimer) {
      clearTimeout(this.birdTimer);
      this.birdTimer = null;
    }
    if (this.owlTimer) {
      clearTimeout(this.owlTimer);
      this.owlTimer = null;
    }
  }

  private createPinkNoise(ctx: WebAudioCtx, seconds = 5): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, length, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      let b3 = 0;
      let b4 = 0;
      let b5 = 0;
      let b6 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.969 * b2 + white * 0.153852;
        b3 = 0.8665 * b3 + white * 0.3104856;
        b4 = 0.55 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.016898;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
        b6 = white * 0.115926;
      }
      // Seamless loop crossfade over last 0.25s
      const fade = Math.floor(ctx.sampleRate * 0.25);
      for (let i = 0; i < fade; i++) {
        const t = i / fade;
        data[length - fade + i] = data[length - fade + i] * (1 - t) + data[i] * t;
      }
    }
    return buf;
  }

  private buildGraph(ctx: WebAudioCtx): void {
    this.master = ctx.createGain();
    this.master.gain.value = 0.0001;
    this.master.connect(ctx.destination);

    // Subtle open-valley stereo echo bus for birds & chimes
    this.delayNode = ctx.createDelay(1.0);
    this.delayNode.delayTime.value = 0.29;
    this.delayFeedback = ctx.createGain();
    this.delayFeedback.gain.value = 0.24;
    const delayFilter = ctx.createBiquadFilter();
    delayFilter.type = 'lowpass';
    delayFilter.frequency.value = 2200;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.28;
    this.delayNode.connect(delayFilter);
    delayFilter.connect(this.delayFeedback);
    this.delayFeedback.connect(this.delayNode);
    delayFilter.connect(delayWet);
    delayWet.connect(this.master);

    this.noiseBuf = this.createPinkNoise(ctx, 6);

    // Layer 1: Gentle rolling lagoon swells (left-biased)
    this.waveFilter1 = this.addWaveLayer(ctx, 380, 0.11, 0.22, 0.16, -0.32, 0.7);
    // Layer 2: Staggered slower distant lapping waves (right-biased)
    this.waveFilter2 = this.addWaveLayer(ctx, 290, 0.078, 0.16, 0.11, 0.34, 0.5);
    // Layer 3: Soft shoreline water-lap shimmer
    const foamSrc = ctx.createBufferSource();
    foamSrc.buffer = this.noiseBuf;
    foamSrc.loop = true;
    const foamFilter = ctx.createBiquadFilter();
    foamFilter.type = 'bandpass';
    foamFilter.frequency.value = 1450;
    foamFilter.Q.value = 1.2;
    const foamGain = ctx.createGain();
    foamGain.gain.value = 0.032;
    const foamLfo = ctx.createOscillator();
    foamLfo.frequency.value = 0.19;
    const foamDepth = ctx.createGain();
    foamDepth.gain.value = 0.022;
    foamLfo.connect(foamDepth);
    foamDepth.connect(foamGain.gain);
    foamSrc.connect(foamFilter);
    foamFilter.connect(foamGain);
    foamGain.connect(this.master);
    foamSrc.start();
    foamLfo.start();

    // Layer 4: Whisper-soft coastal breeze
    const breezeSrc = ctx.createBufferSource();
    breezeSrc.buffer = this.noiseBuf;
    breezeSrc.loop = true;
    const breezeFilter = ctx.createBiquadFilter();
    breezeFilter.type = 'bandpass';
    breezeFilter.frequency.value = 520;
    breezeFilter.Q.value = 1.8;
    const breezeFreqLfo = ctx.createOscillator();
    breezeFreqLfo.frequency.value = 0.06;
    const breezeFreqDepth = ctx.createGain();
    breezeFreqDepth.gain.value = 180;
    breezeFreqLfo.connect(breezeFreqDepth);
    breezeFreqDepth.connect(breezeFilter.frequency);
    const breezeGain = ctx.createGain();
    breezeGain.gain.value = 0.055;
    breezeSrc.connect(breezeFilter);
    breezeFilter.connect(breezeGain);
    breezeGain.connect(this.master);
    breezeSrc.start();
    breezeFreqLfo.start();

    // Layer 5: Warm twilight/night distant crickets (faded in during dusk & night)
    const cOsc = ctx.createOscillator();
    cOsc.type = 'sine';
    cOsc.frequency.value = 4120;
    const cPulse = ctx.createOscillator();
    cPulse.frequency.value = 4.2;
    const cPulseGain = ctx.createGain();
    cPulseGain.gain.value = 0.5;
    const cMod = ctx.createGain();
    cMod.gain.value = 0.5;
    cPulse.connect(cPulseGain);
    cPulseGain.connect(cMod.gain);
    const cSlow = ctx.createOscillator();
    cSlow.frequency.value = 0.22;
    const cSlowDepth = ctx.createGain();
    cSlowDepth.gain.value = 0.38;
    const cGate = ctx.createGain();
    cGate.gain.value = 0.5;
    cSlow.connect(cSlowDepth);
    cSlowDepth.connect(cGate.gain);
    this.cricketGain = ctx.createGain();
    this.cricketGain.gain.value = 0.0;
    cOsc.connect(cMod);
    cMod.connect(cGate);
    cGate.connect(this.cricketGain);
    this.cricketGain.connect(this.master);
    cOsc.start();
    cPulse.start();
    cSlow.start();
  }

  private addWaveLayer(
    ctx: WebAudioCtx,
    baseFreq: number,
    lfoHz: number,
    baseGain: number,
    depth: number,
    pan: number,
    q: number
  ): BiquadFilterNode {
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf!;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = baseFreq;
    filter.Q.value = q;
    const gain = ctx.createGain();
    gain.gain.value = baseGain;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = lfoHz;
    const gDepth = ctx.createGain();
    gDepth.gain.value = depth;
    const fDepth = ctx.createGain();
    fDepth.gain.value = 190;
    lfo.connect(gDepth);
    gDepth.connect(gain.gain);
    lfo.connect(fDepth);
    fDepth.connect(filter.frequency);

    src.connect(filter);
    filter.connect(gain);
    if (ctx.createStereoPanner) {
      const panner = ctx.createStereoPanner();
      panner.pan.value = pan;
      gain.connect(panner);
      panner.connect(this.master!);
    } else {
      gain.connect(this.master!);
    }
    src.start(0, Math.random() * 3);
    lfo.start();
    return filter;
  }

  private scheduleBird(): void {
    if (!this.enabled) return;
    const delayMs =
      this.mood === 'morning'
        ? 2600 + Math.random() * 4200
        : this.mood === 'golden'
          ? 4200 + Math.random() * 5200
          : 18000;
    this.birdTimer = setTimeout(() => {
      if (!this.enabled) return;
      if (this.mood !== 'night' && (typeof document === 'undefined' || !document.hidden)) {
        this.playBirdChirp(this.mood === 'golden' ? 0.28 : 0.34);
      }
      this.scheduleBird();
    }, delayMs);
  }

  private scheduleOwl(): void {
    if (!this.enabled) return;
    this.owlTimer = setTimeout(() => {
      if (!this.enabled) return;
      if (this.mood === 'night' && (typeof document === 'undefined' || !document.hidden)) {
        this.playDistantOwl();
      }
      this.scheduleOwl();
    }, 19000 + Math.random() * 18000);
  }

  private connectVoice(node: AudioNode, pan: number, sendDelay = true): void {
    if (!this.ctx || !this.master) return;
    if (this.ctx.createStereoPanner) {
      const p = this.ctx.createStereoPanner();
      p.pan.value = Math.max(-0.9, Math.min(0.9, pan));
      node.connect(p);
      p.connect(this.master);
      if (sendDelay && this.delayNode) p.connect(this.delayNode);
    } else {
      node.connect(this.master);
      if (sendDelay && this.delayNode) node.connect(this.delayNode);
    }
  }

  /** Synthesizes one of 4 gentle natural coastal bird motifs. */
  public playBirdChirp(volume = 0.32, pan?: number): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + 0.02;
    const stereo = pan ?? (Math.random() * 1.4 - 0.7);
    const motif = Math.floor(Math.random() * 4);
    const v = volume * (0.65 + Math.random() * 0.45);

    const tone = (start: number, f0: number, f1: number, dur: number, peak: number, type: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(120, f1), start + dur);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(peak, start + dur * 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(g);
      this.connectVoice(g, stereo, true);
      osc.start(start);
      osc.stop(start + dur + 0.03);
    };

    if (motif === 0) {
      // Sweet robin two-note call
      const base = 2700 + Math.random() * 550;
      tone(now, base, base * 1.24, 0.13, 0.11 * v);
      tone(now + 0.17, base * 1.18, base * 0.88, 0.17, 0.1 * v);
    } else if (motif === 1) {
      // Soft 3-chirp sparrow trill
      const base = 3300 + Math.random() * 650;
      for (let i = 0; i < 3; i++) {
        tone(now + i * 0.11, base * 0.94, base * 1.22, 0.075, 0.085 * v);
      }
    } else if (motif === 2) {
      // Gentle rising meadow whistle
      const base = 2250 + Math.random() * 450;
      tone(now, base, base * 1.32, 0.24, 0.095 * v);
      tone(now + 0.3, base * 1.15, base * 1.42, 0.19, 0.08 * v);
    } else {
      // Soft distant coastal gull
      const base = 1650 + Math.random() * 320;
      tone(now, base * 0.88, base * 1.18, 0.16, 0.065 * v, 'triangle');
      tone(now + 0.15, base * 1.16, base * 0.72, 0.34, 0.06 * v, 'triangle');
    }
  }

  private playDistantOwl(): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pan = Math.random() * 1.1 - 0.55;
    const hoot = (t: number, f0: number, f1: number, dur: number, peak: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, t);
      osc.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      osc.connect(g);
      this.connectVoice(g, pan, true);
      osc.start(t);
      osc.stop(t + dur + 0.04);
    };
    hoot(now, 430, 390, 0.34, 0.055);
    hoot(now + 0.56, 405, 360, 0.48, 0.06);
  }

  /** Realistic water droplet plop + gentle splash when tapping water or launching a float. */
  public playWaterPlop(intensity = 0.7, pan = 0): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const startF = 290 + Math.random() * 110;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(startF * 2.35, now + 0.11);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.16 * intensity, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    this.connectVoice(g, pan, true);
    osc.start(now);
    osc.stop(now + 0.18);

    if (this.noiseBuf && intensity >= 0.75) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1100, now);
      bp.frequency.exponentialRampToValueAtTime(520, now + 0.24);
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.0001, now);
      ng.gain.linearRampToValueAtTime(0.16 * intensity, now + 0.02);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.26);
      n.connect(bp);
      bp.connect(ng);
      this.connectVoice(ng, pan, false);
      n.start(now, Math.random() * 2, 0.28);
    }
  }

  /** Luminous pentatonic celesta shimmer when a wish comes true. */
  public playWishChime(): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66];
    notes.forEach((freq, i) => {
      const t = now + i * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.11, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      osc.connect(g);
      this.connectVoice(g, (i - 2) * 0.22, true);
      osc.start(t);
      osc.stop(t + 1.2);
    });
  }

  /** Soft airy breeze swoosh when releasing a worry toward the horizon. */
  public playSailBreeze(): void {
    if (!this.enabled || !this.ctx || !this.noiseBuf) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(380, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.65);
    bp.frequency.exponentialRampToValueAtTime(420, now + 1.45);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    src.connect(bp);
    bp.connect(g);
    this.connectVoice(g, 0, true);
    src.start(now, Math.random() * 2, 1.55);
  }

  /** Delicate two-note crystal celesta twinkle for Starlight shooting stars. */
  public playStarChime(pan = 0): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pairs = [
      [1318.5, 1975.5],
      [1174.66, 1760.0],
      [1046.5, 1567.98],
    ];
    const [f1, f2] = pairs[Math.floor(Math.random() * pairs.length)];
    [f1, f2].forEach((freq, i) => {
      const t = now + i * 0.085;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(g);
      this.connectVoice(g, pan + (i === 1 ? 0.14 : 0), true);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  /** Whisper-soft droplet when trailing a finger or pointer across open water. */
  public playWaterDrag(pan = 0): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    const f0 = 380 + Math.random() * 140;
    osc.frequency.setValueAtTime(f0, now);
    osc.frequency.exponentialRampToValueAtTime(f0 * 1.85, now + 0.075);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.042, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g);
    this.connectVoice(g, pan, true);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Ultra-soft warm bell cue for worry inhale/exhale pacing. */
  public playBreathCue(phase: 'in' | 'out'): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(phase === 'in' ? 392 : 293.66, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.048, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.4);
    osc.connect(g);
    this.connectVoice(g, 0, true);
    osc.start(now);
    osc.stop(now + 1.45);
  }

  /** Subtle warm wooden bubble tick for UI taps & switching floats. */
  public playSoftPop(pitch = 1): void {
    if (!this.enabled || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 * pitch, now);
    osc.frequency.exponentialRampToValueAtTime(590 * pitch, now + 0.055);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.075, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(g);
    this.connectVoice(g, 0, false);
    osc.start(now);
    osc.stop(now + 0.09);
  }
}

export const soundscape = new CoastalSoundscape();
