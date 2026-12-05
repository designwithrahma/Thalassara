import type { Settings } from "./save";
// Fully procedural underwater soundscape (WebAudio, no assets)

type ToneOpts = {
  type?: OscillatorType;
  gain?: number;
  attack?: number;
  pan?: number;
  wet?: number;
  glideTo?: number;
  detune?: number;
  delay?: number;
};

const D_MINOR_PENT = [146.83, 174.61, 196.0, 220.0, 261.63, 293.66, 349.23, 392.0, 440.0, 523.25, 587.33, 698.46, 784.0, 880.0];

export class AudioEngine {
  ctx: AudioContext | null = null;
  muted = false;
  private volume = 0.7;
  private effects = 0.8;
  private ambient = 0.7;
  private effectsBus!: GainNode;
  private ambientSource!: GainNode;
  private ambientReverb!: ConvolverNode;
  private ambientWet!: GainNode;
  private warned = false;
  private paused = false;
  private master!: GainNode;
  private amb!: GainNode;
  private convolver!: ConvolverNode;
  private ambFilter!: BiquadFilterNode;
  private reverbGain!: GainNode;
  private noiseBuf!: AudioBuffer;
  private timer: number | null = null;
  private chordTimer: number | null = null;
  private padGains: GainNode[] = [];
  private chordIdx = 0;
  private lastCoral = 0;

  get ready() {
    return !!this.ctx;
  }

  init() {
    if (this.ctx) {
      this.syncPlayback();
      return;
    }
    const AC: typeof AudioContext = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    let ctx: AudioContext;
    try { ctx=new AC(); } catch(error) {
      console.warn("Audio could not start; the expedition can continue silently.",error);return;
    }
    this.ctx = ctx;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.ratio.value = 5;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(comp).connect(ctx.destination);
    this.master.gain.setTargetAtTime(this.muted || this.paused ? 0 : this.volume, ctx.currentTime, 0.8);

    // reverb
    this.convolver = ctx.createConvolver();
    this.convolver.buffer = this.makeIR(3.2);
    this.reverbGain = ctx.createGain();
    this.reverbGain.gain.value = 0.7;
    this.effectsBus = ctx.createGain();
    this.effectsBus.gain.value = this.effects;
    this.effectsBus.connect(this.master);
    this.convolver.connect(this.reverbGain).connect(this.effectsBus);

    // noise buffer (brown)
    const len = ctx.sampleRate * 6;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.2;
    }

    this.amb = ctx.createGain();
    this.amb.gain.value = this.ambient;
    this.amb.connect(this.master);
    this.ambientSource = ctx.createGain();
    this.ambientSource.connect(this.amb);
    this.ambientReverb = ctx.createConvolver();
    this.ambientReverb.buffer = this.convolver.buffer;
    this.ambientWet = ctx.createGain();
    this.ambientWet.gain.value = 0.25;
    this.ambientSource.connect(this.ambientReverb).connect(this.ambientWet).connect(this.amb);

    this.startAmbience();
    this.timer = window.setInterval(() => this.scheduler(), 900);
    document.addEventListener("visibilitychange", this.onVis);
    this.syncPlayback();
  }

  configure(s: Settings) {
    this.volume = s.volume; this.effects = s.effects; this.ambient = s.ambient; this.muted = s.muted;
    if (this.ctx && this.master && this.amb && this.effectsBus) {
      const t = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(this.muted ? 0 : this.volume, t, 0.12);
      this.amb.gain.setTargetAtTime(this.ambient, t, 0.12);
      this.effectsBus.gain.setTargetAtTime(this.effects, t, 0.12);
    }
  }
  setPaused(paused: boolean) { this.paused = paused; this.syncPlayback(); }
  private syncPlayback() {
    if (!this.ctx || this.ctx.state === 'closed') return;
    const blocked = this.paused || document.hidden;
    const operation = blocked ? this.ctx.suspend() : this.ctx.resume();
    void operation.catch(error => {
      if (!this.warned) { this.warned = true; console.warn('Audio playback unavailable; the expedition can continue silently.', error); }
    });
  }
  private onVis = () => this.syncPlayback();

  private makeIR(sec: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * sec);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      let y = 0;
      for (let i = 0; i < len; i++) {
        const x = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
        y += 0.3 * (x - y);
        d[i] = y;
      }
    }
    return buf;
  }

  private noiseSrc(loop = true) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = loop;
    s.loopStart = Math.random() * 3;
    return s;
  }

  private startAmbience() {
    const ctx = this.ctx!;
    // deep water body
    const n = this.noiseSrc();
    this.ambFilter = ctx.createBiquadFilter();
    this.ambFilter.type = "lowpass";
    this.ambFilter.frequency.value = 420;
    this.ambFilter.Q.value = 0.6;
    const wg = ctx.createGain();
    wg.gain.value = 0.55;
    n.connect(this.ambFilter).connect(wg).connect(this.ambientSource);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.06;
    const lg = ctx.createGain();
    lg.gain.value = 130;
    lfo.connect(lg).connect(this.ambFilter.frequency);
    lfo.start();
    n.start();

    // airy shimmer
    const n2 = this.noiseSrc();
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1500;
    bp.Q.value = 0.7;
    const sg = ctx.createGain();
    sg.gain.value = 0.05;
    const lfo2 = ctx.createOscillator();
    lfo2.frequency.value = 0.11;
    const lg2 = ctx.createGain();
    lg2.gain.value = 0.03;
    lfo2.connect(lg2).connect(sg.gain);
    lfo2.start();
    n2.connect(bp).connect(sg).connect(this.ambientSource);
    n2.start();

    // drone
    const dg = ctx.createGain();
    dg.gain.value = 0.11;
    const dl = ctx.createBiquadFilter();
    dl.type = "lowpass";
    dl.frequency.value = 340;
    [
      ["sine", 55],
      ["sine", 55.45],
      ["triangle", 110.2],
      ["sine", 82.4],
    ].forEach(([type, f]) => {
      const o = ctx.createOscillator();
      o.type = type as OscillatorType;
      o.frequency.value = f as number;
      const g = ctx.createGain();
      g.gain.value = type === "triangle" ? 0.35 : 0.6;
      o.connect(g).connect(dl);
      o.start();
    });
    const trem = ctx.createOscillator();
    trem.frequency.value = 0.07;
    const tg = ctx.createGain();
    tg.gain.value = 0.05;
    trem.connect(tg).connect(dg.gain);
    trem.start();
    dl.connect(dg).connect(this.ambientSource);

    // slow evolving pad
    const padLP = ctx.createBiquadFilter();
    padLP.type = "lowpass";
    padLP.frequency.value = 1100;
    const padOut = ctx.createGain();
    padOut.gain.value = 0.9;
    padLP.connect(padOut).connect(this.ambientSource);
    const padSend = ctx.createGain();
    padSend.gain.value = 0.8;
    padOut.connect(padSend).connect(this.ambientReverb);
    const notes = [146.83, 174.61, 220.0, 329.63, 233.08, 293.66, 349.23];
    notes.forEach((f, i) => {
      const o = ctx.createOscillator();
      o.type = i % 3 === 0 ? "triangle" : "sine";
      o.frequency.value = f;
      o.detune.value = (Math.random() - 0.5) * 12;
      const g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g).connect(padLP);
      o.start();
      this.padGains.push(g);
    });
    this.nextChord();
  }

  private nextChord() {
    if (!this.ctx) return;
    // chord A: Dm(add9): idx 0,1,2,3 ; chord B: Bbmaj7#11 flavour: 4,5,1,6 ...
    const chords = [
      [0, 1, 2, 3],
      [4, 0, 5, 6],
      [0, 2, 5, 3],
    ];
    const set = new Set(chords[this.chordIdx++ % chords.length]);
    const t = this.ctx.currentTime;
    this.padGains.forEach((g, i) => g.gain.setTargetAtTime(set.has(i) ? 0.022 : 0, t, 3.2));
    this.chordTimer = window.setTimeout(() => this.nextChord(), 13000 + Math.random() * 4000);
  }

  private scheduler() {
    if (!this.ctx || this.muted || this.paused || document.hidden) return;
    const r = Math.random();
    if (r < 0.5) {
      const n = 1 + ((Math.random() * 4) | 0);
      for (let i = 0; i < n; i++) this.bubble(i * 0.09 + Math.random() * 0.05, (Math.random() - 0.5) * 1.4);
    } else if (r < 0.54) this.whale();
    else if (r < 0.6) {
      const f = D_MINOR_PENT[5 + ((Math.random() * 5) | 0)] * 2;
      this.tone(f, 2.8, { gain: 0.025, wet: 0.95, pan: (Math.random() - 0.5) * 1.6, attack: 0.05 });
    }
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.ctx) this.master.gain.setTargetAtTime(m ? 0 : this.volume, this.ctx.currentTime, 0.12);
  }

  /** 0 open water .. 1 deep inside a cave: darker, wetter */
  setCave(v: number) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.ambFilter.frequency.setTargetAtTime(420 - v * 230, t, 0.6);
    this.reverbGain.gain.setTargetAtTime(0.7 + v * 0.9, t, 0.6);
    this.ambientWet.gain.setTargetAtTime(0.25 + v * 0.2, t, 0.6);
  }

  /* ---------------------------- primitives ---------------------------- */
  private route(node: AudioNode, pan: number, wet: number, gainNode?: GainNode) {
    const ctx = this.ctx!;
    let last: AudioNode = node;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = Math.max(-1, Math.min(1, pan));
      last.connect(p);
      last = p;
    }
    const dry = ctx.createGain();
    dry.gain.value = 1 - wet * 0.4;
    last.connect(dry).connect(this.effectsBus);
    if (wet > 0) {
      const w = ctx.createGain();
      w.gain.value = wet;
      last.connect(w).connect(this.convolver);
    }
    void gainNode;
  }

  tone(freq: number, dur: number, o: ToneOpts = {}) {
    if (!this.ctx || this.muted || this.paused || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const osc = ctx.createOscillator();
    osc.type = o.type ?? "sine";
    osc.frequency.setValueAtTime(freq, t0);
    if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(o.glideTo, t0 + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = ctx.createGain();
    const peak = o.gain ?? 0.15;
    const a = o.attack ?? 0.008;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    this.route(g, o.pan ?? 0, o.wet ?? 0.35);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private noise(dur: number, o: { type?: BiquadFilterType; f0: number; f1?: number; q?: number; gain?: number; attack?: number; pan?: number; wet?: number; delay?: number }) {
    if (!this.ctx || this.muted || this.paused || document.hidden) return;
    const ctx = this.ctx;
    const t0 = ctx.currentTime + (o.delay ?? 0);
    const src = this.noiseSrc();
    const f = ctx.createBiquadFilter();
    f.type = o.type ?? "bandpass";
    f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.f0, t0);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t0 + dur);
    const g = ctx.createGain();
    const a = o.attack ?? dur * 0.3;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(o.gain ?? 0.2, t0 + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g);
    this.route(g, o.pan ?? 0, o.wet ?? 0.3);
    src.start(t0);
    src.stop(t0 + dur + 0.1);
  }

  /* ------------------------------ ambience ------------------------------ */
  bubble(delay = 0, pan = 0) {
    const f = 380 + Math.random() * 700;
    this.tone(f, 0.09 + Math.random() * 0.08, { glideTo: f * (1.8 + Math.random()), gain: 0.05 + Math.random() * 0.05, pan, wet: 0.25, delay });
  }

  whale() {
    if (!this.ctx || this.muted || this.paused || document.hidden) return;
    const f = 85 + Math.random() * 40;
    const dur = 4.5 + Math.random() * 2.5;
    const ctx = this.ctx;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    o.type = "sine";
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * 2.1, t0 + dur * 0.35);
    o.frequency.exponentialRampToValueAtTime(f * 0.8, t0 + dur);
    const vib = ctx.createOscillator();
    vib.frequency.value = 5.5;
    const vg = ctx.createGain();
    vg.gain.value = 6;
    vib.connect(vg).connect(o.frequency);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 520;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.1, t0 + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(lp).connect(g);
    this.route(g, (Math.random() - 0.5) * 1.6, 0.9);
    o.start(t0);
    vib.start(t0);
    o.stop(t0 + dur + 0.1);
    vib.stop(t0 + dur + 0.1);
  }

  /* -------------------------------- events ------------------------------- */
  /** pentatonic glassy note for touching a coral */
  coral(index: number, pan = 0) {
    const now = this.ctx?.currentTime ?? 0;
    const step = now - this.lastCoral < 0.35 ? 1 : 0;
    this.lastCoral = now;
    const f = D_MINOR_PENT[(index * 3 + step) % D_MINOR_PENT.length] * (index % 2 ? 2 : 1);
    this.tone(f, 2.0, { gain: 0.16, pan, wet: 0.55 });
    this.tone(f * 2, 1.4, { gain: 0.05, pan, wet: 0.6, type: "triangle" });
    this.tone(f * 3.01, 0.9, { gain: 0.02, pan, wet: 0.7, delay: 0.02 });
    this.bubble(0.05, pan);
    this.bubble(0.14, pan);
  }

  relic() {
    [293.66, 440, 587.33, 698.46, 880, 1174.66].forEach((f, i) => this.tone(f, 2.6, { gain: 0.1, delay: i * 0.12, wet: 0.75, attack: 0.02 }));
    [110, 164.8, 233].forEach((f) => this.tone(f, 3.2, { gain: 0.1, wet: 0.7, attack: 0.01, type: "triangle" }));
    this.noise(1.8, { type: "bandpass", f0: 300, f1: 3200, q: 1.5, gain: 0.09, attack: 1.3, wet: 0.6 });
  }

  secret() {
    [392, 523.25, 659.25].forEach((f, i) => this.tone(f, 1.6, { gain: 0.06, delay: i * 0.1, wet: 0.8 }));
  }

  symbol() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this.tone(f, 1.8, { gain: 0.1, delay: i * 0.13, wet: 0.8, type: "triangle" }));
    this.tone(62, 1.4, { gain: 0.35, glideTo: 34, wet: 0.5, attack: 0.01 });
    this.noise(1.2, { type: "highpass", f0: 5000, f1: 9000, q: 0.5, gain: 0.03, attack: 0.1, wet: 0.7 });
  }

  unlock() {
    // rumble
    this.noise(6, { type: "lowpass", f0: 220, f1: 50, q: 1.2, gain: 0.7, attack: 0.5, wet: 0.5 });
    // stone grinding
    for (let i = 0; i < 18; i++) this.noise(0.25, { type: "bandpass", f0: 180 + Math.random() * 160, f1: 120, q: 4, gain: 0.16, attack: 0.04, delay: i * 0.22, pan: (Math.random() - 0.5) * 0.4, wet: 0.5 });
    this.tone(48, 1.6, { gain: 0.6, glideTo: 28, attack: 0.01, wet: 0.4 });
    this.tone(44, 1.8, { gain: 0.6, glideTo: 26, attack: 0.01, wet: 0.4, delay: 4.2 });
    // choir swell
    [146.83, 220, 293.66, 349.23, 440, 587.33].forEach((f, i) => {
      this.tone(f, 5.5, { gain: 0.05, attack: 2.4, delay: 2 + i * 0.1, wet: 0.95, type: i % 2 ? "triangle" : "sine", detune: (i - 2) * 4 });
    });
    [880, 1046.5, 1318.5, 1568, 1760].forEach((f, i) => this.tone(f, 2.2, { gain: 0.07, delay: 4.4 + i * 0.14, wet: 0.85 }));
  }

  treasure() {
    for (let i = 0; i < 18; i++) {
      const f = 1800 + Math.random() * 2800;
      this.tone(f, 0.5 + Math.random() * 0.6, { gain: 0.05, delay: Math.random() * 1.8, pan: (Math.random() - 0.5) * 1.2, wet: 0.3, type: "triangle" });
      this.tone(f * 2.41, 0.3, { gain: 0.02, delay: Math.random() * 1.8, wet: 0.3 });
    }
    [261.63, 329.63, 392, 523.25, 659.25].forEach((f, i) => this.tone(f, 4, { gain: 0.07, attack: 0.5, delay: i * 0.05, wet: 0.9, type: "triangle" }));
  }

  whoosh(level = 1) {
    this.noise(1.4 + level * 0.8, { type: "bandpass", f0: 200, f1: 1400 * level + 300, q: 0.8, gain: 0.07 * level, attack: 0.7, wet: 0.5 });
  }

  scatter() {
    this.noise(0.5, { type: "bandpass", f0: 900, f1: 300, q: 1.2, gain: 0.05, attack: 0.05, wet: 0.4 });
  }

  jelly() {
    this.tone(220, 0.5, { glideTo: 90, gain: 0.12, wet: 0.7 });
    this.tone(330, 0.7, { glideTo: 520, gain: 0.05, wet: 0.7, delay: 0.1, type: "triangle" });
    this.bubble(0.1);
  }

  click() {
    this.tone(880, 0.07, { gain: 0.05, wet: 0.2, type: "triangle" });
  }

  pearl() {
    [523.25, 659.25, 783.99, 987.77, 1318.5].forEach((f, i) => this.tone(f, 3, { gain: 0.08, delay: i * 0.18, wet: 0.9 }));
    this.noise(2.5, { type: "lowpass", f0: 400, f1: 90, q: 1, gain: 0.25, attack: 0.5, wet: 0.5 });
  }

  dispose() {
    if (this.chordTimer !== null) window.clearTimeout(this.chordTimer);
    if (this.timer) window.clearInterval(this.timer);
    document.removeEventListener("visibilitychange", this.onVis);
    if (this.ctx && this.ctx.state !== "closed") void this.ctx.close().catch(error => console.warn("Audio cleanup failed",error));
    this.padGains=[];
    this.ctx = null;
  }
}
