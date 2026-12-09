// Atmosfer motoru — saf fonksiyonlar. Bir sahnenin parametrelerinden (zaman, hava, ışık, ruh hâli, mekân türü)
// görsel temayı ve ses profilini türetir. Arayüz ve ses motoru yalnızca bu çıktıları uygular.

export const MOODS = ["calm", "mysterious", "tense", "dangerous", "combat", "festive", "somber", "eerie"] as const;
export const LIGHTINGS = ["bright", "dim", "dark"] as const;
export const TIMES = ["dawn", "morning", "noon", "afternoon", "dusk", "night", "midnight"] as const;
export const WEATHERS = ["clear", "cloudy", "rain", "storm", "fog", "snow", "wind"] as const;
export const TEMPERATURES = ["freezing", "cold", "mild", "warm", "hot"] as const;
export const VISIBILITIES = ["clear", "limited", "poor"] as const;

export type Mood = (typeof MOODS)[number];
export type Lighting = (typeof LIGHTINGS)[number];
export type TimeOfDay = (typeof TIMES)[number];
export type Weather = (typeof WEATHERS)[number];
export type Temperature = (typeof TEMPERATURES)[number];
export type Visibility = (typeof VISIBILITIES)[number];

export const MOOD_LABELS: Record<Mood, string> = { calm: "Sakin", mysterious: "Gizemli", tense: "Gergin", dangerous: "Tehlikeli", combat: "Savaş", festive: "Şenlikli", somber: "Kasvetli", eerie: "Ürkütücü" };
export const LIGHT_LABELS: Record<Lighting, string> = { bright: "Aydınlık", dim: "Loş", dark: "Karanlık" };
export const TIME_LABELS: Record<TimeOfDay, string> = { dawn: "Şafak", morning: "Sabah", noon: "Öğle", afternoon: "İkindi", dusk: "Alacakaranlık", night: "Gece", midnight: "Gece yarısı" };
export const WEATHER_LABELS: Record<Weather, string> = { clear: "Açık", cloudy: "Bulutlu", rain: "Yağmurlu", storm: "Fırtınalı", fog: "Sisli", snow: "Karlı", wind: "Rüzgârlı" };
export const TEMPERATURE_LABELS: Record<Temperature, string> = { freezing: "Dondurucu", cold: "Soğuk", mild: "Ilık", warm: "Sıcak", hot: "Kavurucu" };
export const VISIBILITY_LABELS: Record<Visibility, string> = { clear: "Görüş açık", limited: "Görüş kısıtlı", poor: "Görüş çok zayıf" };

/** Mekân türleri (harita ve sahne için ortak). */
export const LOCATION_KINDS = ["city", "village", "castle", "inn", "temple", "dungeon", "forest", "mountain", "river", "port", "cave", "landmark", "ruin", "camp", "secret"] as const;
export type LocationKind = (typeof LOCATION_KINDS)[number];
export const LOCATION_KIND_LABELS: Record<LocationKind, string> = {
  city: "Şehir", village: "Köy", castle: "Kale", inn: "Han", temple: "Tapınak", dungeon: "Zindan", forest: "Orman", mountain: "Dağ",
  river: "Nehir", port: "Liman", cave: "Mağara", landmark: "Önemli yapı", ruin: "Harabe", camp: "Kamp", secret: "Gizli mekân",
};

export interface SceneAtmosphere {
  mood: string;
  lighting: string;
  timeOfDay: string;
  weather?: string | null;
  temperature?: string | null;
  visibility?: string | null;
  locationKind?: string | null;
  /** İçerikte açıkça seçilmiş ses profili anahtarı (yoksa türetilir) */
  sound?: string | null;
}

const pick = <T extends string>(list: readonly T[], v: string | null | undefined, fallback: T): T => (list as readonly string[]).includes(v ?? "") ? (v as T) : fallback;

/** Bilinmeyen/serbest metin değerleri güvenli varsayılanlara indirger (AI'dan gelen eski kayıtlar dahil). */
export function normalizeAtmosphere(a: SceneAtmosphere) {
  return {
    mood: pick(MOODS, a.mood, "calm"),
    lighting: pick(LIGHTINGS, a.lighting, "dim"),
    timeOfDay: pick(TIMES, a.timeOfDay, "noon"),
    weather: pick(WEATHERS, a.weather, "clear"),
    temperature: pick(TEMPERATURES, a.temperature, "mild"),
    visibility: pick(VISIBILITIES, a.visibility, a.weather === "fog" ? "limited" : "clear"),
    locationKind: a.locationKind && (LOCATION_KINDS as readonly string[]).includes(a.locationKind) ? (a.locationKind as LocationKind) : null,
    sound: a.sound ?? null,
  };
}

// ─────────────────────────────── görsel tema ───────────────────────────────

export type Particles = "none" | "rain" | "storm" | "snow" | "fog" | "embers" | "fireflies" | "dust" | "motes";

export interface VisualTheme {
  /** Arka plan degradesinin üst/alt renkleri ve vurgu rengi (hex) */
  sky: string;
  ground: string;
  accent: string;
  /** 0–1: kenar karartması */
  vignette: number;
  particles: Particles;
  /** 0–1 */
  intensity: number;
  /** Ateş/meşale titreşimi */
  flicker: boolean;
  /** Şimşek çakması */
  lightning: boolean;
}

const SKY: Record<TimeOfDay, [string, string]> = {
  dawn: ["#3b2a3f", "#8a5a4a"],
  morning: ["#2f4a5c", "#6b7d6a"],
  noon: ["#3e5a6e", "#7d8a6a"],
  afternoon: ["#4a4a5e", "#8a7350"],
  dusk: ["#2a1f33", "#8a4a35"],
  night: ["#0d1220", "#1c1a26"],
  midnight: ["#07080f", "#121018"],
};

const MOOD_ACCENT: Record<Mood, string> = {
  calm: "#c9a45c", mysterious: "#7b6bb5", tense: "#b5823a", dangerous: "#b5443a", combat: "#c4362b", festive: "#e0b04a", somber: "#6b7380", eerie: "#4fa37a",
};

function mix(a: string, b: string, t: number) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  return "#" + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, "0")).join("");
}

export function visualTheme(input: SceneAtmosphere): VisualTheme {
  const a = normalizeAtmosphere(input);
  let [sky, ground] = SKY[a.timeOfDay];
  // Kötü hava ve karanlık renkleri griye/siyaha çeker
  if (a.weather === "rain" || a.weather === "storm") [sky, ground] = [mix(sky, "#1a1f26", 0.5), mix(ground, "#1a1f26", 0.5)];
  if (a.weather === "fog") [sky, ground] = [mix(sky, "#5a5f63", 0.45), mix(ground, "#4a4e50", 0.45)];
  if (a.weather === "snow") [sky, ground] = [mix(sky, "#9aa4ad", 0.35), mix(ground, "#c8ced3", 0.3)];
  if (a.lighting === "dark") [sky, ground] = [mix(sky, "#000000", 0.45), mix(ground, "#000000", 0.5)];
  if (a.locationKind === "cave" || a.locationKind === "dungeon") [sky, ground] = [mix(sky, "#0b0908", 0.7), mix(ground, "#1a1410", 0.6)];

  let particles: Particles = "none";
  if (a.weather === "rain") particles = "rain";
  else if (a.weather === "storm") particles = "storm";
  else if (a.weather === "snow") particles = "snow";
  else if (a.weather === "fog" || a.visibility === "poor") particles = "fog";
  else if (a.mood === "combat" || a.locationKind === "inn" || a.mood === "festive") particles = "embers";
  else if ((a.timeOfDay === "night" || a.timeOfDay === "dusk") && (a.locationKind === "forest" || a.mood === "eerie")) particles = "fireflies";
  else if (a.locationKind === "cave" || a.locationKind === "dungeon" || a.locationKind === "ruin") particles = "dust";
  else if (a.lighting === "bright") particles = "motes";

  const intensity = a.weather === "storm" ? 1 : a.mood === "combat" ? 0.8 : a.weather === "rain" || a.weather === "snow" ? 0.65 : 0.45;
  return {
    sky, ground,
    accent: MOOD_ACCENT[a.mood],
    vignette: a.lighting === "dark" ? 0.85 : a.lighting === "dim" ? 0.6 : 0.35,
    particles, intensity,
    flicker: a.locationKind === "inn" || a.locationKind === "dungeon" || ((a.lighting === "dim" || a.lighting === "dark") && (a.locationKind === "cave" || a.locationKind === "temple")),
    lightning: a.weather === "storm",
  };
}

// ─────────────────────────────── ses profili ───────────────────────────────

/** Tarayıcıda Web Audio ile üretilen özgün ses katmanları (dosya/telif yok). */
export const SOUND_LAYERS = ["rain", "wind", "fire", "forest", "birds", "waves", "cave", "city", "crowd", "battle", "tension", "night"] as const;
export type SoundLayerKind = (typeof SOUND_LAYERS)[number];
export const SOUND_LAYER_LABELS: Record<SoundLayerKind, string> = {
  rain: "Yağmur", wind: "Rüzgâr", fire: "Şömine / ateş", forest: "Orman", birds: "Kuşlar", waves: "Deniz dalgaları", cave: "Mağara yankısı",
  city: "Şehir uğultusu", crowd: "Kalabalık", battle: "Savaş", tension: "Gerilim", night: "Gece böcekleri",
};
export const MUSIC_MODES = ["serene", "mystery", "dark", "heroic", "festive", "battle"] as const;
export type MusicMode = (typeof MUSIC_MODES)[number];
export const MUSIC_LABELS: Record<MusicMode, string> = { serene: "Huzurlu", mystery: "Gizemli", dark: "Karanlık", heroic: "Kahramanca", festive: "Şenlikli", battle: "Savaş" };

export interface SoundLayer {
  kind: SoundLayerKind;
  /** 0–1 göreli katman seviyesi */
  volume: number;
}
export interface SoundProfile {
  key: string;
  name: string;
  layers: SoundLayer[];
  music: MusicMode | null;
}

/** İçerikte isimle seçilebilen hazır profiller. */
export const SOUND_PROFILES: Record<string, Omit<SoundProfile, "key">> = {
  tavern: { name: "Meyhane", layers: [{ kind: "fire", volume: 0.6 }, { kind: "crowd", volume: 0.5 }], music: "festive" },
  "village-evening": { name: "Köy akşamı", layers: [{ kind: "wind", volume: 0.3 }, { kind: "night", volume: 0.4 }], music: "serene" },
  "forest-night": { name: "Gece ormanı", layers: [{ kind: "forest", volume: 0.5 }, { kind: "night", volume: 0.5 }, { kind: "wind", volume: 0.3 }], music: "mystery" },
  "forest-day": { name: "Gündüz ormanı", layers: [{ kind: "forest", volume: 0.5 }, { kind: "birds", volume: 0.6 }], music: "serene" },
  crypt: { name: "Mahzen", layers: [{ kind: "cave", volume: 0.7 }, { kind: "tension", volume: 0.5 }], music: "dark" },
  harbor: { name: "Liman", layers: [{ kind: "waves", volume: 0.7 }, { kind: "city", volume: 0.3 }, { kind: "wind", volume: 0.3 }], music: "serene" },
  city: { name: "Şehir", layers: [{ kind: "city", volume: 0.6 }, { kind: "crowd", volume: 0.4 }], music: "heroic" },
  battle: { name: "Savaş", layers: [{ kind: "battle", volume: 0.7 }, { kind: "tension", volume: 0.4 }], music: "battle" },
  storm: { name: "Fırtına", layers: [{ kind: "rain", volume: 0.9 }, { kind: "wind", volume: 0.7 }], music: "dark" },
};

/** Sahneden ses profili türetir: açık seçim > savaş > hava > mekân türü > ruh hâli. */
export function soundProfileFor(input: SceneAtmosphere): SoundProfile {
  const a = normalizeAtmosphere(input);
  if (a.sound && SOUND_PROFILES[a.sound]) return { key: a.sound, ...SOUND_PROFILES[a.sound] };
  if (a.mood === "combat") return { key: "battle", ...SOUND_PROFILES.battle };

  const layers = new Map<SoundLayerKind, number>();
  const add = (k: SoundLayerKind, v: number) => layers.set(k, Math.max(layers.get(k) ?? 0, v));
  const night = a.timeOfDay === "night" || a.timeOfDay === "midnight" || a.timeOfDay === "dusk";

  switch (a.locationKind) {
    case "forest": add("forest", 0.5); add(night ? "night" : "birds", 0.5); break;
    case "cave": case "dungeon": case "ruin": add("cave", 0.7); break;
    case "port": case "river": add("waves", a.locationKind === "port" ? 0.7 : 0.4); break;
    case "city": add("city", 0.6); add("crowd", 0.35); break;
    case "village": case "camp": add(night ? "night" : "birds", 0.4); add("wind", 0.2); break;
    case "inn": add("fire", 0.6); add("crowd", 0.45); break;
    case "temple": add("cave", 0.3); break;
    case "mountain": add("wind", 0.7); break;
    case "castle": add("wind", 0.35); add("fire", 0.3); break;
    default: add("wind", 0.25);
  }
  if (a.weather === "rain") add("rain", 0.7);
  if (a.weather === "storm") { add("rain", 0.9); add("wind", 0.7); }
  if (a.weather === "wind" || a.weather === "snow") add("wind", 0.6);
  if (a.mood === "tense" || a.mood === "dangerous" || a.mood === "eerie") add("tension", a.mood === "dangerous" ? 0.5 : 0.35);

  const music: MusicMode =
    a.mood === "festive" ? "festive" : a.mood === "dangerous" || a.mood === "somber" ? "dark" : a.mood === "mysterious" || a.mood === "eerie" || a.mood === "tense" ? "mystery" : a.locationKind === "city" || a.locationKind === "castle" ? "heroic" : "serene";

  const ordered = [...layers.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([kind, volume]) => ({ kind, volume }));
  return { key: `auto:${ordered.map((l) => l.kind).join("+")}:${music}`, name: "Sahneye göre", layers: ordered, music };
}
