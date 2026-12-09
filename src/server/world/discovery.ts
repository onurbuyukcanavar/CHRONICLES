import "server-only";
// Keşif (fog of war) kayıtları ve oturum haritası. Keşif düzeyi oturuma özgüdür (Discovery tablosu) ve asla geri gitmez.
// Harita kaynağı: hazır macera → dünya şablonu (mekân anahtarları); serbest macera/DB dünyası → Location kayıtları.
import { MODULE_BY_KEY } from "@/content/adventures";
import { WORLD_TEMPLATES, templateMapData } from "@/content/worlds";
import { isDiscoveryLevel, playerMapView, raiseLevel, type DiscoveryLevel, type PlayerMapData, type WorldMapData } from "@/engine/map";
import { db } from "@/server/db";

type Tx = Pick<typeof db, "discovery">;

export async function sessionDiscoveries(sessionId: string, tx: Tx = db): Promise<Record<string, DiscoveryLevel>> {
  const rows = await tx.discovery.findMany({ where: { gameSessionId: sessionId, entityType: "location" }, select: { entityId: true, level: true } });
  const out: Record<string, DiscoveryLevel> = {};
  for (const r of rows) if (isDiscoveryLevel(r.level)) out[r.entityId] = r.level;
  return out;
}

/** Mekânları verilen düzeye yükseltir. Yalnızca gerçekten değişenleri döndürür. */
export async function revealLocations(sessionId: string, entries: { id: string; level: Exclude<DiscoveryLevel, "unknown"> }[], tx: Tx = db) {
  if (!entries.length) return [];
  const current = await sessionDiscoveries(sessionId, tx);
  const changed: { id: string; level: DiscoveryLevel; previous: DiscoveryLevel }[] = [];
  for (const e of entries) {
    const prev = current[e.id] ?? "unknown";
    const next = raiseLevel(prev, e.level);
    if (next === prev) continue;
    current[e.id] = next;
    await tx.discovery.upsert({
      where: { gameSessionId_entityType_entityId: { gameSessionId: sessionId, entityType: "location", entityId: e.id } },
      create: { gameSessionId: sessionId, entityType: "location", entityId: e.id, level: next },
      update: { level: next },
    });
    changed.push({ id: e.id, level: next, previous: prev });
  }
  return changed;
}

/** Veritabanındaki bir dünyanın tam (DM) harita verisi. Harita yoksa mekânlar varsayılan 1000x700 tuvale yerleşir. */
export async function worldMapData(worldId: string): Promise<WorldMapData | null> {
  const world = await db.world.findUnique({
    where: { id: worldId },
    select: {
      id: true, name: true,
      maps: { where: { parentMapId: null }, orderBy: { id: "asc" }, take: 1, select: { id: true, name: true, kind: true, width: true, height: true, markers: { select: { locationId: true, x: true, y: true } } } },
      locations: { select: { id: true, name: true, kind: true, summary: true, description: true, history: true, secrets: true, isHidden: true, linksFrom: { select: { id: true, toId: true, kind: true, isHidden: true, travelDays: true } } } },
    },
  });
  if (!world) return null;
  const map = world.maps[0];
  const pos = new Map((map?.markers ?? []).filter((m) => m.locationId).map((m) => [m.locationId!, { x: m.x, y: m.y }]));
  return {
    id: map?.id ?? `world:${world.id}`,
    name: map?.name ?? world.name,
    kind: map?.kind ?? "world",
    width: map?.width ?? 1000,
    height: map?.height ?? 700,
    // Haritada konumu olmayan mekân haritaya çizilmez (ama mekân listesinde görünür).
    locations: world.locations.filter((l) => pos.has(l.id)).map((l) => ({
      id: l.id, name: l.name, kind: l.kind, ...pos.get(l.id)!, summary: l.summary, description: l.description, history: l.history, secrets: l.secrets, hidden: l.isHidden,
    })),
    links: world.locations.flatMap((l) => l.linksFrom.map((k) => ({ id: k.id, from: l.id, to: k.toId, kind: k.kind, hidden: k.isHidden, travelDays: k.travelDays }))),
  };
}

/** Oturumun tam harita verisi (sunucu içi kullanım; istemciye asla doğrudan gönderilmez). */
export async function sessionWorldMap(session: { mode: string; worldId: string | null; flags: unknown }): Promise<WorldMapData | null> {
  const moduleKey = (session.flags as { moduleKey?: string } | null)?.moduleKey;
  // Hazır macera şablon dünyası kullanır; DM Stüdyosu kampanyası (campaign:…) oturumun gerçek dünyasını.
  if (session.mode === "gamebook" && !moduleKey?.startsWith("campaign:")) {
    const worldKey = moduleKey ? MODULE_BY_KEY[moduleKey]?.world : undefined;
    const t = worldKey ? WORLD_TEMPLATES[worldKey] : undefined;
    return t ? templateMapData(t) : null;
  }
  return session.worldId ? worldMapData(session.worldId) : null;
}

/** Oyuncuya gönderilecek harita: keşif filtresinden geçmiş, sırlar ve gizli bağlantılar ayıklanmış. */
export async function playerSessionMap(session: { id: string; mode: string; worldId: string | null; flags: unknown }): Promise<PlayerMapData | null> {
  const full = await sessionWorldMap(session);
  if (!full) return null;
  return playerMapView(full, await sessionDiscoveries(session.id));
}
