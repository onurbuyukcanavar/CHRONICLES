// Harita ve keşif (fog of war) — saf fonksiyonlar.
// Harita verisi kaynaktan bağımsızdır (veritabanı dünyası ya da hazır dünya şablonu aynı biçime dönüştürülür).
// Görsel (arka plan), koordinatlar (işaretler) ve oyun verisi (mekân) ayrı tutulur.

export const DISCOVERY_LEVELS = ["unknown", "discovered", "known"] as const;
export type DiscoveryLevel = (typeof DISCOVERY_LEVELS)[number];
export const DISCOVERY_LABELS: Record<DiscoveryLevel, string> = { unknown: "Bilinmeyen", discovered: "Keşfedilmiş", known: "Bilinen" };

export const LINK_KINDS = ["road", "trail", "river", "sea", "secret-passage", "portal"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
export const LINK_LABELS: Record<LinkKind, string> = { road: "Yol", trail: "Patika", river: "Nehir", sea: "Deniz yolu", "secret-passage": "Gizli geçit", portal: "Geçit" };

export interface MapLocation {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  summary?: string | null;
  description?: string | null;
  history?: string | null;
  /** Yalnızca DM */
  secrets?: string | null;
  hidden: boolean;
}

export interface MapLink {
  id: string;
  from: string;
  to: string;
  kind: string;
  hidden: boolean;
  travelDays?: number | null;
}

export interface WorldMapData {
  id: string;
  name: string;
  kind: string;
  width: number;
  height: number;
  locations: MapLocation[];
  links: MapLink[];
}

export interface PlayerLocation {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  level: Exclude<DiscoveryLevel, "unknown">;
  summary: string | null;
  /** Yalnızca "Bilinen" düzeyde */
  description: string | null;
  history: string | null;
}

export interface PlayerMapData {
  id: string;
  name: string;
  kind: string;
  width: number;
  height: number;
  locations: PlayerLocation[];
  links: { id: string; from: string; to: string; kind: string; travelDays: number | null }[];
}

const RANK: Record<DiscoveryLevel, number> = { unknown: 0, discovered: 1, known: 2 };

export function isDiscoveryLevel(v: unknown): v is DiscoveryLevel {
  return typeof v === "string" && (DISCOVERY_LEVELS as readonly string[]).includes(v);
}

/** Keşif düzeyi asla geriye gitmez. */
export function raiseLevel(current: DiscoveryLevel | undefined, next: DiscoveryLevel): DiscoveryLevel {
  return RANK[next] > RANK[current ?? "unknown"] ? next : current ?? "unknown";
}

/**
 * Oyuncu görünümü: yalnızca keşfedilmiş/bilinen mekânlar. Gizli mekânlar yalnızca açıkça keşfedildiyse görünür.
 * "Keşfedilmiş" düzeyde yalnızca ad, tür ve özet; "Bilinen" düzeyde açıklama ve tarihçe de gelir.
 * DM sırları ve gizli bağlantılar oyuncuya hiçbir zaman gönderilmez.
 */
export function playerMapView(map: WorldMapData, discoveries: Record<string, DiscoveryLevel | undefined>): PlayerMapData {
  const locations: PlayerLocation[] = [];
  for (const l of map.locations) {
    const level = discoveries[l.id] ?? "unknown";
    if (level === "unknown") continue;
    const known = level === "known";
    locations.push({
      id: l.id, name: l.name, kind: l.kind, x: l.x, y: l.y, level,
      summary: l.summary ?? null,
      description: known ? l.description ?? null : null,
      history: known ? l.history ?? null : null,
    });
  }
  const visible = new Set(locations.map((l) => l.id));
  const links = map.links
    .filter((k) => !k.hidden && visible.has(k.from) && visible.has(k.to))
    .map((k) => ({ id: k.id, from: k.from, to: k.to, kind: k.kind, travelDays: k.travelDays ?? null }));
  return { id: map.id, name: map.name, kind: map.kind, width: map.width, height: map.height, locations, links };
}

/** Harita koordinatlarını sınırlar içinde tutar. */
export function clampPoint(x: number, y: number, width: number, height: number) {
  return { x: Math.min(width, Math.max(0, Math.round(x))), y: Math.min(height, Math.max(0, Math.round(y))) };
}

/** Sis perdesinde keşfedilen mekânın çevresinde açılan yarıçap (harita boyutuna göre). */
export function fogRadius(level: Exclude<DiscoveryLevel, "unknown">, width: number, height: number) {
  const base = Math.min(width, height) / 6.5;
  return Math.round(level === "known" ? base * 1.4 : base);
}
