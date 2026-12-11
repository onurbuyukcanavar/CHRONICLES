// Hazır dünya şablonları — hazır maceraların geçtiği, CHRONICLES için yazılmış özgün bölgeler.
// Veritabanı dünyalarıyla aynı harita biçimine (WorldMapData) dönüştürülür; keşif kayıtları mekân anahtarıyla tutulur.
// Şablonlar DM sırları içerebildiği için oyuncuya yalnızca keşif filtresinden (playerMapView) geçerek gösterilir.
import type { WorldMapData } from "@/engine/map";
import { KARACAM_VADISI } from "./karacam-vadisi";
import { VELHAN } from "./velhan";

export interface WorldTemplate {
  key: string;
  name: string;
  summary: string;
  map: { name: string; kind: string; width: number; height: number };
  locations: {
    key: string;
    name: string;
    kind: string;
    x: number;
    y: number;
    summary: string;
    description?: string;
    history?: string;
    secrets?: string;
    hidden?: boolean;
  }[];
  links: { from: string; to: string; kind: string; hidden?: boolean; travelDays?: number }[];
}

export const WORLD_TEMPLATES: Record<string, WorldTemplate> = { [KARACAM_VADISI.key]: KARACAM_VADISI, [VELHAN.key]: VELHAN };

export function templateMapData(t: WorldTemplate): WorldMapData {
  return {
    id: `template:${t.key}`,
    name: t.map.name,
    kind: t.map.kind,
    width: t.map.width,
    height: t.map.height,
    locations: t.locations.map((l) => ({
      id: l.key, name: l.name, kind: l.kind, x: l.x, y: l.y, summary: l.summary, description: l.description ?? null,
      history: l.history ?? null, secrets: l.secrets ?? null, hidden: !!l.hidden,
    })),
    links: t.links.map((k, i) => ({ id: `${k.from}~${k.to}~${i}`, from: k.from, to: k.to, kind: k.kind, hidden: !!k.hidden, travelDays: k.travelDays ?? null })),
  };
}
