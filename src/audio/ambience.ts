// Üretken ortam sesi ve müzik motoru (Web Audio API). Hiçbir ses dosyası kullanılmaz: yağmur, rüzgâr, ateş, kuşlar,
// dalgalar, mağara damlaları, kalabalık, savaş ve müzik tarayıcıda gerçek zamanlı sentezlenir — tamamen özgün, telifsiz.
// Tarayıcı otomatik oynatma kuralları gereği motor yalnızca kullanıcı bir düğmeye bastığında başlatılır.
// İleride lisanslı/açık lisanslı ses dosyaları Asset tablosu üzerinden aynı katman arayüzüne bağlanabilir.
import type { MusicMode, SoundLayerKind, SoundProfile } from "@/engine/atmosphere";

export interface Volumes {
  master: number; // 0–100
  music: number;
  ambient: number;
  effects: number;
}

type Stopper = () => void;
interface LayerHandle {
  gain: GainNode;
  stop: Stopper;
}

const FADE = 2.5;
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];

// Müzik modları: ölçek (yarım ton), kök nota (MIDI), tempo (vuruş/sn), nota olasılığı
const MUSIC: Record<MusicMode, { scale: number[]; root: number; beat: number; density: number; wave: OscillatorType; drum?: boolean }> = {
  serene: { scale: [0, 2, 4, 7, 9], root: 57, beat: 0.9, density: 0.45, wave: "sine" },
  mystery: { scale: [0, 2, 3, 7, 8], root: 52, beat: 1.1, density: 0.35, wave: "triangle" },
  dark: { scale: [0, 1, 3, 5, 7, 8], root: 45, beat: 1.3, density: 0.3, wave: "triangle" },
  heroic: { scale: [0, 2, 4, 5, 7, 9], root: 55, beat: 0.7, density: 0.55, wave: "triangle" },
  festive: { scale: [0, 2, 4, 7, 9], root: 62, beat: 0.32, density: 0.7, wave: "square" },
  battle: { scale: [0, 2, 3, 5, 7, 8], root: 45, beat: 0.4, density: 0.5, wave: "sawtooth", drum: true },
};
const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class AmbienceEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private ambientBus!: GainNode;
  private musicBus!: GainNode;
  private fxBus!: GainNode;
  private reverb!: ConvolverNode;
  private noise: Record<"white" | "pink" | "brown", AudioBuffer> | null = null;
  private layers = new Map<SoundLayerKind, LayerHandle>();
  private music: { mode: MusicMode; handle: LayerHandle } | null = null;
  private volumes: Volumes = { master: 70, music: 50, ambient: 60, effects: 70 };

  get running() {
    return !!this.ctx && this.ctx.state === "running";
  }

  /** Kullanıcı etkileşimiyle çağrılmalı (otomatik oynatma politikası). */
  async start() {
    if (!this.ctx) {
      const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctx();
      const c = this.ctx;
      this.master = c.createGain();
      this.master.connect(c.destination);
      this.ambientBus = c.createGain();
      this.musicBus = c.createGain();
      this.fxBus = c.createGain();
      this.reverb = c.createConvolver();
      this.reverb.buffer = this.impulse(2.8, 2.2);
      const wet = c.createGain();
      wet.gain.value = 0.35;
      this.reverb.connect(wet).connect(this.master);
      for (const b of [this.ambientBus, this.musicBus, this.fxBus]) b.connect(this.master);
      this.noise = { white: this.noiseBuffer("white"), pink: this.noiseBuffer("pink"), brown: this.noiseBuffer("brown") };
      this.applyVolumes();
    }
    if (this.ctx.state !== "running") await this.ctx.resume();
  }

  async stop() {
    if (!this.ctx) return;
    for (const k of [...this.layers.keys()]) this.removeLayer(k, 0.3);
    if (this.music) this.fadeOut(this.music.handle, 0.3);
    this.music = null;
    const c = this.ctx;
    this.ctx = null;
    setTimeout(() => void c.close(), 500);
  }

  setVolumes(v: Volumes) {
    this.volumes = v;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const curve = (x: number) => Math.pow(Math.max(0, Math.min(100, x)) / 100, 2);
    this.master.gain.setTargetAtTime(curve(this.volumes.master), t, 0.1);
    this.ambientBus.gain.setTargetAtTime(curve(this.volumes.ambient), t, 0.1);
    this.musicBus.gain.setTargetAtTime(curve(this.volumes.music) * 0.6, t, 0.1);
    this.fxBus.gain.setTargetAtTime(curve(this.volumes.effects), t, 0.1);
  }

  /** Profili uygular: eksik katmanları yumuşakça ekler, fazlaları söndürür, seviyeleri ayarlar. */
  setProfile(p: SoundProfile) {
    if (!this.ctx) return;
    const want = new Map(p.layers.map((l) => [l.kind, l.volume]));
    for (const k of [...this.layers.keys()]) if (!want.has(k)) this.removeLayer(k, FADE);
    for (const [k, v] of want) {
      let h = this.layers.get(k);
      if (!h) {
        h = this.makeLayer(k);
        this.layers.set(k, h);
      }
      h.gain.gain.cancelScheduledValues(this.ctx.currentTime);
      h.gain.gain.setTargetAtTime(v, this.ctx.currentTime, FADE / 3);
    }
    if (p.music !== (this.music?.mode ?? null)) {
      if (this.music) this.fadeOut(this.music.handle, FADE);
      this.music = null;
      if (p.music) {
        const handle = this.makeMusic(p.music);
        handle.gain.gain.setTargetAtTime(1, this.ctx.currentTime, FADE / 3);
        this.music = { mode: p.music, handle };
      }
    }
  }

  /** Kısa efektler: zar, darbe, keşif. */
  effect(kind: "dice" | "hit" | "reveal") {
    const c = this.ctx;
    if (!c || c.state !== "running") return;
    const t = c.currentTime;
    if (kind === "dice") {
      for (let i = 0; i < 5; i++) this.click(t + i * rand(0.05, 0.09), rand(1800, 3200), 0.25 - i * 0.04, this.fxBus);
    } else if (kind === "hit") {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.setValueAtTime(120, t);
      o.frequency.exponentialRampToValueAtTime(40, t + 0.25);
      g.gain.setValueAtTime(0.6, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g).connect(this.fxBus);
      o.start(t);
      o.stop(t + 0.32);
      this.burst(t, 0.12, 900, 0.3, this.fxBus);
    } else {
      [0, 4, 7, 12].forEach((s, i) => this.pluck(t + i * 0.09, midiHz(72 + s), 1.4, 0.12, "sine", this.fxBus, true));
    }
  }

  // ───────────────────────────── yapı taşları ─────────────────────────────

  private noiseBuffer(color: "white" | "pink" | "brown") {
    const c = this.ctx!;
    const len = c.sampleRate * 4;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (color === "white") d[i] = w * 0.5;
      else if (color === "pink") {
        b0 = 0.99765 * b0 + w * 0.099;
        b1 = 0.963 * b1 + w * 0.2965;
        b2 = 0.57 * b2 + w * 1.0526;
        d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
      } else {
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.2;
      }
    }
    return buf;
  }

  private impulse(seconds: number, decay: number) {
    const c = this.ctx!;
    const len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return buf;
  }

  private loopNoise(color: "white" | "pink" | "brown", out: AudioNode) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise![color];
    s.loop = true;
    s.loopStart = Math.random();
    s.connect(out);
    s.start(this.ctx!.currentTime, Math.random() * 3);
    return s;
  }

  private filter(type: BiquadFilterType, freq: number, q = 0.7) {
    const f = this.ctx!.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    return f;
  }

  private lfo(target: AudioParam, rate: number, depth: number) {
    const o = this.ctx!.createOscillator();
    const g = this.ctx!.createGain();
    o.frequency.value = rate;
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
    return o;
  }

  /** Belirli aralıklarla rastgele olay tetikleyen zamanlayıcı. */
  private every(minS: number, maxS: number, fn: (t: number) => void): Stopper {
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (!alive || !this.ctx) return;
      fn(this.ctx.currentTime + 0.05);
      timer = setTimeout(tick, rand(minS, maxS) * 1000);
    };
    timer = setTimeout(tick, rand(0, maxS) * 1000);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }

  private click(t: number, freq: number, vol: number, out: AudioNode) {
    this.burst(t, 0.018, freq, vol, out, "bandpass", 8);
  }

  private burst(t: number, dur: number, freq: number, vol: number, out: AudioNode, type: BiquadFilterType = "lowpass", q = 0.7) {
    const c = this.ctx!;
    const s = c.createBufferSource();
    s.buffer = this.noise!.white;
    const f = this.filter(type, freq, q);
    const g = c.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(out);
    s.start(t, Math.random() * 3, dur + 0.05);
  }

  private pluck(t: number, freq: number, dur: number, vol: number, wave: OscillatorType, out: AudioNode, wet = false) {
    const c = this.ctx!;
    const o = c.createOscillator();
    const g = c.createGain();
    const f = this.filter("lowpass", Math.min(freq * 4, 8000));
    o.type = wave;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(f).connect(g).connect(out);
    if (wet) g.connect(this.reverb);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private chirp(t: number, out: AudioNode) {
    const c = this.ctx!;
    const n = Math.floor(rand(2, 6));
    const base = rand(2400, 4200);
    for (let i = 0; i < n; i++) {
      const o = c.createOscillator();
      const g = c.createGain();
      const s = t + i * rand(0.08, 0.14);
      o.frequency.setValueAtTime(base, s);
      o.frequency.exponentialRampToValueAtTime(base * rand(1.2, 1.6), s + 0.05);
      g.gain.setValueAtTime(0.0001, s);
      g.gain.exponentialRampToValueAtTime(0.06, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, s + 0.07);
      o.connect(g).connect(out);
      g.connect(this.reverb);
      o.start(s);
      o.stop(s + 0.1);
    }
  }

  private clang(t: number, out: AudioNode) {
    const c = this.ctx!;
    const base = rand(400, 900);
    for (const ratio of [1, 2.76, 5.4, 8.93]) {
      const o = c.createOscillator();
      const g = c.createGain();
      o.frequency.value = base * ratio;
      g.gain.setValueAtTime(0.05 / ratio, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + rand(0.4, 0.9));
      o.connect(g).connect(out);
      g.connect(this.reverb);
      o.start(t);
      o.stop(t + 1);
    }
  }

  private makeLayer(kind: SoundLayerKind): LayerHandle {
    const c = this.ctx!;
    const gain = c.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.ambientBus);
    const nodes: (AudioScheduledSourceNode | null)[] = [];
    const stops: Stopper[] = [];
    const bed = (color: "white" | "pink" | "brown", type: BiquadFilterType, freq: number, vol: number, q = 0.7) => {
      const f = this.filter(type, freq, q);
      const g = c.createGain();
      g.gain.value = vol;
      nodes.push(this.loopNoise(color, f));
      f.connect(g).connect(gain);
      return { f, g };
    };

    switch (kind) {
      case "rain": {
        const { f } = bed("pink", "highpass", 700, 0.9);
        const lp = this.filter("lowpass", 7000);
        f.disconnect();
        f.connect(lp).connect(gain);
        stops.push(this.every(0.04, 0.2, (t) => this.click(t, rand(2500, 6000), rand(0.03, 0.09), gain)));
        break;
      }
      case "wind": {
        const { f, g } = bed("brown", "bandpass", 500, 1.4, 1.2);
        nodes.push(this.lfo(f.frequency, 0.07, 260), this.lfo(g.gain, 0.11, 0.5));
        break;
      }
      case "fire": {
        bed("brown", "lowpass", 380, 1.1);
        stops.push(this.every(0.05, 0.45, (t) => this.burst(t, rand(0.01, 0.04), rand(1500, 4000), rand(0.1, 0.35), gain, "highpass")));
        break;
      }
      case "forest": {
        const { g } = bed("pink", "bandpass", 1400, 0.25, 0.5);
        nodes.push(this.lfo(g.gain, 0.05, 0.12));
        break;
      }
      case "birds":
        stops.push(this.every(1.2, 5, (t) => this.chirp(t, gain)));
        break;
      case "waves": {
        const { g } = bed("brown", "lowpass", 900, 0.8);
        nodes.push(this.lfo(g.gain, 0.09, 0.75));
        const { g: g2 } = bed("pink", "highpass", 2500, 0.15);
        nodes.push(this.lfo(g2.gain, 0.09, 0.14));
        break;
      }
      case "cave": {
        const o = c.createOscillator();
        const og = c.createGain();
        o.frequency.value = 55;
        og.gain.value = 0.05;
        o.connect(og).connect(gain);
        o.start();
        nodes.push(o);
        bed("brown", "lowpass", 160, 0.4);
        stops.push(this.every(0.8, 3.5, (t) => this.pluck(t, rand(900, 1700), 0.25, 0.18, "sine", gain, true)));
        break;
      }
      case "city": {
        bed("brown", "bandpass", 300, 0.9, 0.8);
        stops.push(this.every(2, 7, (t) => this.burst(t, rand(0.6, 1.4), rand(150, 300), 0.25, gain)));
        stops.push(this.every(3, 9, (t) => this.clang(t, gain)));
        break;
      }
      case "crowd": {
        for (const fr of [350, 650, 1100]) {
          const { g } = bed("pink", "bandpass", fr, 0.45, 3);
          nodes.push(this.lfo(g.gain, rand(0.3, 1.3), 0.3));
        }
        break;
      }
      case "battle": {
        bed("brown", "lowpass", 250, 0.6);
        stops.push(this.every(0.4, 1.6, (t) => this.clang(t, gain)));
        stops.push(this.every(0.6, 2, (t) => this.burst(t, 0.18, 180, 0.5, gain)));
        break;
      }
      case "tension": {
        for (const [fr, det] of [[55, 0], [58.3, 4]] as const) {
          const o = c.createOscillator();
          o.type = "sawtooth";
          o.frequency.value = fr;
          o.detune.value = det;
          const f = this.filter("lowpass", 220);
          const g = c.createGain();
          g.gain.value = 0.09;
          o.connect(f).connect(g).connect(gain);
          o.start();
          nodes.push(o, this.lfo(f.frequency, 0.05, 120));
        }
        break;
      }
      case "night": {
        stops.push(this.every(0.6, 2.2, (t) => {
          const o = c.createOscillator();
          const g = c.createGain();
          o.frequency.value = rand(4200, 5200);
          const n = Math.floor(rand(3, 8));
          for (let i = 0; i < n; i++) {
            const s = t + i * 0.055;
            g.gain.setValueAtTime(0.0001, s);
            g.gain.linearRampToValueAtTime(0.035, s + 0.012);
            g.gain.linearRampToValueAtTime(0.0001, s + 0.04);
          }
          o.connect(g).connect(gain);
          o.start(t);
          o.stop(t + n * 0.055 + 0.05);
        }));
        break;
      }
    }

    return {
      gain,
      stop: () => {
        stops.forEach((s) => s());
        nodes.forEach((n) => {
          try {
            n?.stop();
          } catch {
            /* zaten durdu */
          }
        });
        gain.disconnect();
      },
    };
  }

  private makeMusic(mode: MusicMode): LayerHandle {
    const c = this.ctx!;
    const m = MUSIC[mode];
    const gain = c.createGain();
    gain.gain.value = 0.0001;
    gain.connect(this.musicBus);
    // Dron: kök + beşli
    const drones: OscillatorNode[] = [];
    for (const semi of [0, 7, 12]) {
      const o = c.createOscillator();
      o.type = "sine";
      o.frequency.value = midiHz(m.root - 12 + semi);
      const g = c.createGain();
      g.gain.value = semi === 12 ? 0.025 : 0.05;
      o.connect(g).connect(gain);
      g.connect(this.reverb);
      o.start();
      drones.push(o);
    }
    let step = 0;
    let lastDegree = 0;
    const stop = this.every(m.beat, m.beat, (t) => {
      step++;
      if (m.drum && step % 2 === 0) this.burst(t, 0.15, 140, 0.35, gain);
      if (Math.random() > m.density) return;
      // Melodi: önceki notaya yakın adımlarla dolaşan ezgi
      lastDegree = Math.max(-2, Math.min(m.scale.length + 3, lastDegree + pick([-2, -1, -1, 1, 1, 2, 0])));
      const oct = Math.floor(lastDegree / m.scale.length);
      const deg = ((lastDegree % m.scale.length) + m.scale.length) % m.scale.length;
      this.pluck(t, midiHz(m.root + m.scale[deg] + 12 * oct), m.beat * rand(1.5, 3), 0.08, m.wave === "sawtooth" ? "triangle" : m.wave, gain, true);
    });
    return {
      gain,
      stop: () => {
        stop();
        drones.forEach((o) => {
          try {
            o.stop();
          } catch {
            /* zaten durdu */
          }
        });
        gain.disconnect();
      },
    };
  }

  private fadeOut(h: LayerHandle, seconds: number) {
    if (!this.ctx) return h.stop();
    h.gain.gain.cancelScheduledValues(this.ctx.currentTime);
    h.gain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, seconds / 4);
    setTimeout(h.stop, seconds * 1000 + 200);
  }

  private removeLayer(k: SoundLayerKind, seconds: number) {
    const h = this.layers.get(k);
    if (!h) return;
    this.layers.delete(k);
    this.fadeOut(h, seconds);
  }
}
