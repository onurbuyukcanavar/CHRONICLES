"use client";
// Sahne atmosferi paneli: atmosfer motorunun ürettiği görsel tema (renk paleti, ışık, parçacıklar, şimşek, titreşen ışık)
// ve kullanıcı kontrollü üretken ses (ortam katmanları + müzik). Ses yalnızca kullanıcı "Sesi aç" dediğinde başlar.
import { useEffect, useMemo, useRef, useState } from "react";
import { CloudFog, Eye, MapPin, Moon, Music, SlidersHorizontal, Sun, Thermometer, Volume2, VolumeX } from "lucide-react";
import { Badge, Panel, cx } from "@/components/ui";
import {
  LIGHT_LABELS, MOOD_LABELS, MUSIC_LABELS, SOUND_LAYER_LABELS, TEMPERATURE_LABELS, TIME_LABELS, VISIBILITY_LABELS, WEATHER_LABELS,
  normalizeAtmosphere, soundProfileFor, visualTheme, type Particles,
} from "@/engine/atmosphere";
import type { PublicScene } from "@/server/dm/state";
import { AmbienceEngine, type Volumes } from "@/audio/ambience";

let engine: AmbienceEngine | null = null;
const getEngine = () => (engine ??= new AmbienceEngine());

export function SceneAtmosphere({ scene, volumes: initialVolumes, effect }: { scene: PublicScene; volumes: Volumes; effect?: { id: string; kind: "dice" | "hit" | "reveal" } | null }) {
  const a = normalizeAtmosphere(scene);
  const theme = useMemo(() => visualTheme(scene), [scene]);
  const profile = useMemo(() => soundProfileFor(scene), [scene]);
  const [on, setOn] = useState(false);
  const [mixer, setMixer] = useState(false);
  const [volumes, setVolumes] = useState(initialVolumes);
  const [audioError, setAudioError] = useState<string | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Profil değişince sesi yumuşak geçişle güncelle
  useEffect(() => {
    if (on) getEngine().setProfile(profile);
  }, [on, profile]);

  useEffect(() => {
    getEngine().setVolumes(volumes);
  }, [volumes]);

  useEffect(() => {
    if (on && effect) getEngine().effect(effect.kind);
  }, [on, effect]);

  // Sayfadan çıkınca sesi kapat
  useEffect(() => () => void engine?.stop(), []);

  async function toggle() {
    setAudioError(null);
    if (on) {
      await getEngine().stop();
      setOn(false);
      return;
    }
    try {
      const e = getEngine();
      await e.start();
      e.setVolumes(volumes);
      e.setProfile(profile);
      setOn(true);
    } catch {
      setAudioError("Tarayıcın sesi başlatmaya izin vermedi.");
    }
  }

  function setVol(k: keyof Volumes, v: number) {
    const next = { ...volumes, [k]: v };
    setVolumes(next);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    const body = { masterVolume: next.master, musicVolume: next.music, ambientVolume: next.ambient, effectsVolume: next.effects };
    saveTimer.current = setTimeout(() => void fetch("/api/settings", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }), 700);
  }

  return (
    <Panel className="overflow-hidden">
      <div
        className="relative h-36 overflow-hidden transition-[background] duration-[2000ms]"
        style={{ background: `linear-gradient(180deg, ${theme.sky} 0%, ${theme.ground} 100%)` }}
        aria-hidden="true"
      >
        <div className="absolute inset-0 transition-opacity duration-[2000ms]" style={{ background: `radial-gradient(ellipse at 50% 110%, ${theme.accent}55 0%, transparent 65%)` }} />
        <ParticleCanvas kind={theme.particles} intensity={theme.intensity} />
        {theme.flicker && <div className="atmo-flicker absolute inset-0" style={{ background: `radial-gradient(ellipse at 50% 100%, #e0903a33 0%, transparent 60%)` }} />}
        {theme.lightning && <div className="atmo-lightning absolute inset-0 bg-white" />}
        <div className="absolute inset-0" style={{ boxShadow: `inset 0 0 70px 20px rgba(0,0,0,${theme.vignette})` }} />
      </div>
      <div className="relative -mt-12 px-4 pb-4">
        <p className="font-display text-lg leading-tight text-parchment drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">{scene.title}</p>
        <p className="flex items-center gap-1 text-sm text-text-muted drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]"><MapPin size={12} />{scene.location}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge tone={a.mood === "combat" || a.mood === "dangerous" ? "bordo" : a.mood === "mysterious" || a.mood === "eerie" ? "arcane" : "default"}>{MOOD_LABELS[a.mood]}</Badge>
          <Badge>{a.lighting === "dark" ? <Moon size={11} /> : <Sun size={11} />} {LIGHT_LABELS[a.lighting]}</Badge>
          <Badge>{TIME_LABELS[a.timeOfDay]}</Badge>
          {scene.weather && <Badge><CloudFog size={11} /> {WEATHER_LABELS[a.weather]}</Badge>}
          {scene.temperature && <Badge><Thermometer size={11} /> {TEMPERATURE_LABELS[a.temperature]}</Badge>}
          {scene.visibility && a.visibility !== "clear" && <Badge><Eye size={11} /> {VISIBILITY_LABELS[a.visibility]}</Badge>}
        </div>

        <div className="mt-3 flex items-center gap-2 border-t border-line pt-3">
          <button
            onClick={toggle}
            aria-pressed={on}
            className={cx("inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors", on ? "border-gold-dim bg-gold/10 text-gold-bright" : "border-line text-text-muted hover:text-parchment")}
          >
            {on ? <Volume2 size={13} /> : <VolumeX size={13} />}{on ? "Sesi kapat" : "Sesi aç"}
          </button>
          <span className="min-w-0 flex-1 truncate text-[11px] text-text-faint" title={profile.layers.map((l) => SOUND_LAYER_LABELS[l.kind]).join(", ")}>
            {profile.layers.map((l) => SOUND_LAYER_LABELS[l.kind]).join(" · ")}
            {profile.music && <> · <Music size={10} className="inline" /> {MUSIC_LABELS[profile.music]}</>}
          </span>
          <button onClick={() => setMixer(!mixer)} aria-expanded={mixer} aria-label="Ses seviyeleri" className="text-text-muted hover:text-gold-bright"><SlidersHorizontal size={14} /></button>
        </div>
        {audioError && <p className="mt-1 text-xs text-danger">{audioError}</p>}
        {mixer && (
          <div className="mt-2 space-y-1.5">
            {([["master", "Ana ses"], ["ambient", "Ortam"], ["music", "Müzik"], ["effects", "Efektler"]] as const).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-xs text-text-muted">
                <span className="w-16 shrink-0">{label}</span>
                <input type="range" min={0} max={100} value={volumes[k]} onChange={(e) => setVol(k, Number(e.target.value))} className="flex-1 accent-[var(--color-gold)]" aria-label={`${label} seviyesi`} />
                <span className="w-7 text-right tabular-nums">{volumes[k]}</span>
              </label>
            ))}
            <p className="text-[10px] text-text-faint">Tüm sesler tarayıcında anlık üretilir; ses dosyası kullanılmaz.</p>
          </div>
        )}
      </div>
    </Panel>
  );
}

/** Hafif parçacık katmanı (canvas). "Hareketi azalt" tercihinde çizilmez. */
function ParticleCanvas({ kind, intensity }: { kind: Particles; intensity: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    if (!cv || kind === "none") return;
    const reduce = !!document.querySelector('[data-reduce-motion="true"]') || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) return;
    const ctx = cv.getContext("2d")!;
    let w = (cv.width = cv.offsetWidth * devicePixelRatio);
    let h = (cv.height = cv.offsetHeight * devicePixelRatio);
    const count = Math.round((kind === "rain" || kind === "storm" ? 90 : kind === "fog" ? 7 : 40) * (0.5 + intensity));
    const P = Array.from({ length: count }, () => ({ x: Math.random() * w, y: Math.random() * h, v: Math.random(), r: Math.random(), p: Math.random() * Math.PI * 2 }));
    let raf = 0;
    let last = performance.now();
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (cv.offsetWidth * devicePixelRatio !== w) {
        w = cv.width = cv.offsetWidth * devicePixelRatio;
        h = cv.height = cv.offsetHeight * devicePixelRatio;
      }
      ctx.clearRect(0, 0, w, h);
      const d = devicePixelRatio;
      for (const p of P) {
        switch (kind) {
          case "rain":
          case "storm": {
            const sp = (kind === "storm" ? 900 : 650) * (0.7 + p.v * 0.6) * d;
            p.y += sp * dt;
            p.x += (kind === "storm" ? -220 : -60) * dt * d;
            if (p.y > h) { p.y = -10; p.x = Math.random() * w * 1.2; }
            ctx.strokeStyle = `rgba(180,200,220,${0.25 + p.r * 0.3})`;
            ctx.lineWidth = d;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p.x + (kind === "storm" ? -5 : -1.5) * d, p.y + 11 * d);
            ctx.stroke();
            break;
          }
          case "snow":
            p.y += (20 + p.v * 30) * dt * d;
            p.p += dt;
            p.x += Math.sin(p.p) * 12 * dt * d;
            if (p.y > h) { p.y = -4; p.x = Math.random() * w; }
            ctx.fillStyle = `rgba(240,245,250,${0.5 + p.r * 0.4})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, (1 + p.r * 1.8) * d, 0, Math.PI * 2);
            ctx.fill();
            break;
          case "fog": {
            p.x += (6 + p.v * 10) * dt * d;
            if (p.x - 200 * d > w) p.x = -200 * d;
            const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 130 * d);
            g.addColorStop(0, "rgba(190,195,200,0.16)");
            g.addColorStop(1, "rgba(190,195,200,0)");
            ctx.fillStyle = g;
            ctx.fillRect(p.x - 130 * d, p.y - 130 * d, 260 * d, 260 * d);
            break;
          }
          case "embers":
            p.y -= (25 + p.v * 45) * dt * d;
            p.p += dt * 2;
            p.x += Math.sin(p.p) * 10 * dt * d;
            if (p.y < -5) { p.y = h + 5; p.x = Math.random() * w; }
            ctx.fillStyle = `rgba(255,${140 + Math.round(p.r * 80)},60,${0.35 + 0.5 * Math.abs(Math.sin(p.p))})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, (0.8 + p.r * 1.4) * d, 0, Math.PI * 2);
            ctx.fill();
            break;
          case "fireflies":
            p.p += dt * (0.8 + p.v);
            p.x += Math.cos(p.p * 0.7) * 14 * dt * d;
            p.y += Math.sin(p.p) * 10 * dt * d;
            ctx.fillStyle = `rgba(210,240,120,${0.15 + 0.75 * Math.max(0, Math.sin(p.p * 1.7))})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, 1.6 * d, 0, Math.PI * 2);
            ctx.fill();
            break;
          case "dust":
          case "motes":
            p.p += dt * 0.5;
            p.x += (4 + Math.cos(p.p) * 6) * dt * d;
            p.y += Math.sin(p.p) * 5 * dt * d;
            if (p.x > w) p.x = 0;
            ctx.fillStyle = kind === "motes" ? `rgba(255,240,200,${0.2 + p.r * 0.35})` : `rgba(200,180,150,${0.12 + p.r * 0.25})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, (0.6 + p.r) * d, 0, Math.PI * 2);
            ctx.fill();
            break;
        }
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [kind, intensity]);
  return <canvas ref={ref} className="absolute inset-0 h-full w-full" />;
}
