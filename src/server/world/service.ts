import "server-only";
// Dünya servisi — sahiplik doğrulamalı CRUD. Dünya, mekânlar, bağlantılar ve harita işaretleri ayrı tablolarda tutulur:
// harita görseli (GameMap), koordinatlar (MapMarker) ve oyun verisi (Location) birbirinden bağımsızdır.
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { WORLD_TEMPLATES } from "@/content/worlds";
import { LOCATION_KINDS } from "@/engine/atmosphere";
import { clampPoint, LINK_KINDS } from "@/engine/map";
import { ApiError, notFound } from "@/server/api";
import { db } from "@/server/db";
import { worldMapData } from "./discovery";

const text = (max: number) => z.string().trim().max(max).nullable().optional();

export const worldFields = {
  name: z.string().trim().min(1).max(80),
  summary: text(300),
  description: text(4000),
  history: text(8000),
  geography: text(4000),
  mythology: text(4000),
  legends: text(4000),
  magicSystem: text(4000),
  technologyLevel: text(300),
  atmosphere: text(1000),
  politics: text(4000),
};
export const createWorldSchema = z.union([
  z.object({ template: z.enum(Object.keys(WORLD_TEMPLATES) as [string, ...string[]]) }).strict(),
  z.object(worldFields).strict(),
]);
export const patchWorldSchema = z.object(worldFields).partial().strict();

export const locationSchema = z.object({
  name: z.string().trim().min(1).max(80),
  kind: z.enum(LOCATION_KINDS),
  summary: text(300),
  description: text(4000),
  history: text(4000),
  secrets: text(4000),
  isHidden: z.boolean().optional(),
  x: z.number().finite().optional(),
  y: z.number().finite().optional(),
}).strict();
export const patchLocationSchema = locationSchema.partial().strict();

export const linkSchema = z.object({
  fromId: z.string().min(1).max(40),
  toId: z.string().min(1).max(40),
  kind: z.enum(LINK_KINDS),
  isHidden: z.boolean().optional(),
  travelDays: z.number().min(0).max(365).nullable().optional(),
}).strict();

export const MAX_LOCATIONS = 200;

async function auditWorld(userId: string, action: string, entityId: string, data?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { userId, action, entityType: "World", entityId, data } });
}

export async function getOwnedWorld(worldId: string, userId: string) {
  const w = await db.world.findFirst({ where: { id: worldId, ownerId: userId } });
  if (!w) throw notFound("Dünya");
  return w;
}

/** Dünyanın kök haritası (yoksa oluşturur). */
async function rootMap(tx: Prisma.TransactionClient, worldId: string, name: string) {
  const existing = await tx.gameMap.findFirst({ where: { worldId, parentMapId: null }, orderBy: { id: "asc" } });
  return existing ?? tx.gameMap.create({ data: { worldId, kind: "world", name, width: 1000, height: 700 } });
}

export async function listWorlds(userId: string) {
  return db.world.findMany({
    where: { ownerId: userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, summary: true, updatedAt: true, _count: { select: { locations: true, gameSessions: true } } },
  });
}

export async function createWorld(userId: string, input: z.infer<typeof createWorldSchema>) {
  const count = await db.world.count({ where: { ownerId: userId } });
  if (count >= 50) throw new ApiError(409, "En fazla 50 dünya oluşturabilirsin");

  if ("template" in input) {
    const t = WORLD_TEMPLATES[input.template];
    const world = await db.$transaction(async (tx) => {
      const w = await tx.world.create({ data: { ownerId: userId, name: t.name, summary: t.summary } });
      const map = await tx.gameMap.create({ data: { worldId: w.id, kind: t.map.kind, name: t.map.name, width: t.map.width, height: t.map.height } });
      const ids = new Map<string, string>();
      for (const l of t.locations) {
        const loc = await tx.location.create({
          data: { worldId: w.id, name: l.name, kind: l.kind, summary: l.summary, description: l.description, history: l.history, secrets: l.secrets, isHidden: !!l.hidden },
        });
        ids.set(l.key, loc.id);
        await tx.mapMarker.create({ data: { mapId: map.id, locationId: loc.id, label: l.name, icon: l.kind, x: l.x, y: l.y, isHidden: !!l.hidden } });
      }
      for (const k of t.links) {
        await tx.locationLink.create({ data: { fromId: ids.get(k.from)!, toId: ids.get(k.to)!, kind: k.kind, isHidden: !!k.hidden, travelDays: k.travelDays ?? null } });
      }
      return w;
    });
    await auditWorld(userId, "world.create", world.id, { template: input.template });
    return world;
  }

  const world = await db.$transaction(async (tx) => {
    const w = await tx.world.create({ data: { ownerId: userId, ...input } });
    await rootMap(tx, w.id, w.name);
    return w;
  });
  await auditWorld(userId, "world.create", world.id);
  return world;
}

export async function updateWorld(userId: string, worldId: string, data: z.infer<typeof patchWorldSchema>) {
  await getOwnedWorld(worldId, userId);
  await db.world.update({ where: { id: worldId }, data });
  await auditWorld(userId, "world.update", worldId, Object.keys(data));
}

export async function deleteWorld(userId: string, worldId: string) {
  const w = await getOwnedWorld(worldId, userId);
  await db.world.delete({ where: { id: worldId } });
  await auditWorld(userId, "world.delete", worldId, { name: w.name });
}

/** DM (sahip) görünümü: gizli mekânlar ve sırlar dahil her şey. Yalnızca sahibine döner. */
export async function worldDmView(userId: string, worldId: string) {
  const w = await getOwnedWorld(worldId, userId);
  const [map, locations] = await Promise.all([
    worldMapData(worldId),
    db.location.findMany({ where: { worldId }, orderBy: { name: "asc" }, select: { id: true, name: true, kind: true, summary: true, description: true, history: true, secrets: true, isHidden: true } }),
  ]);
  return { world: w, map, locations };
}

async function ownedLocation(userId: string, worldId: string, locationId: string) {
  await getOwnedWorld(worldId, userId);
  const loc = await db.location.findFirst({ where: { id: locationId, worldId } });
  if (!loc) throw notFound("Mekân");
  return loc;
}

export async function createLocation(userId: string, worldId: string, input: z.infer<typeof locationSchema>) {
  const w = await getOwnedWorld(worldId, userId);
  if ((await db.location.count({ where: { worldId } })) >= MAX_LOCATIONS) throw new ApiError(409, `Bir dünyada en fazla ${MAX_LOCATIONS} mekân olabilir`);
  const { x, y, ...data } = input;
  const loc = await db.$transaction(async (tx) => {
    const map = await rootMap(tx, worldId, w.name);
    const created = await tx.location.create({ data: { worldId, ...data } });
    if (x != null && y != null) {
      const p = clampPoint(x, y, map.width, map.height);
      await tx.mapMarker.create({ data: { mapId: map.id, locationId: created.id, label: created.name, icon: created.kind, ...p, isHidden: created.isHidden } });
    }
    return created;
  });
  await auditWorld(userId, "location.create", loc.id, { worldId });
  return loc;
}

export async function updateLocation(userId: string, worldId: string, locationId: string, input: z.infer<typeof patchLocationSchema>) {
  const w = await getOwnedWorld(worldId, userId);
  await ownedLocation(userId, worldId, locationId);
  const { x, y, ...data } = input;
  if ((x == null) !== (y == null)) throw new ApiError(400, "Konum için x ve y birlikte verilmeli");
  await db.$transaction(async (tx) => {
    const loc = Object.keys(data).length ? await tx.location.update({ where: { id: locationId }, data }) : await tx.location.findUniqueOrThrow({ where: { id: locationId } });
    const map = await rootMap(tx, worldId, w.name);
    const marker = await tx.mapMarker.findFirst({ where: { mapId: map.id, locationId } });
    const sync = { label: loc.name, icon: loc.kind, isHidden: loc.isHidden };
    if (x != null && y != null) {
      const p = clampPoint(x, y, map.width, map.height);
      if (marker) await tx.mapMarker.update({ where: { id: marker.id }, data: { ...p, ...sync } });
      else await tx.mapMarker.create({ data: { mapId: map.id, locationId, ...p, ...sync } });
    } else if (marker) {
      await tx.mapMarker.update({ where: { id: marker.id }, data: sync });
    }
  });
  await auditWorld(userId, "location.update", locationId, Object.keys(input));
}

export async function deleteLocation(userId: string, worldId: string, locationId: string) {
  const loc = await ownedLocation(userId, worldId, locationId);
  // İşaretler ve bağlantılar Location silinince temizlenir (MapMarker: SetNull → kendimiz siliyoruz)
  await db.$transaction([db.mapMarker.deleteMany({ where: { locationId } }), db.location.delete({ where: { id: locationId } })]);
  await auditWorld(userId, "location.delete", locationId, { name: loc.name });
}

export async function createLink(userId: string, worldId: string, input: z.infer<typeof linkSchema>) {
  if (input.fromId === input.toId) throw new ApiError(400, "Bir mekân kendine bağlanamaz");
  await ownedLocation(userId, worldId, input.fromId);
  await ownedLocation(userId, worldId, input.toId);
  const dup = await db.locationLink.findFirst({ where: { OR: [{ fromId: input.fromId, toId: input.toId }, { fromId: input.toId, toId: input.fromId }] } });
  if (dup) throw new ApiError(409, "Bu iki mekân zaten bağlı");
  const link = await db.locationLink.create({ data: { ...input, isHidden: !!input.isHidden } });
  await auditWorld(userId, "link.create", link.id, { worldId });
  return link;
}

export async function deleteLink(userId: string, worldId: string, linkId: string) {
  await getOwnedWorld(worldId, userId);
  const link = await db.locationLink.findFirst({ where: { id: linkId, from: { worldId } } });
  if (!link) throw notFound("Bağlantı");
  await db.locationLink.delete({ where: { id: linkId } });
  await auditWorld(userId, "link.delete", linkId, { worldId });
}
