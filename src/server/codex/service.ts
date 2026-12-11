import "server-only";
import { ADVENTURE_MODULES } from "@/content/adventures";
// Dünya Ansiklopedisi ve kodeks favorileri. DM (sahibi) her şeyi görür; oyuncu görünümü bir karakterin
// maceralarında öğrendikleriyle sınırlıdır ve sunucuda filtrelenir (sırlar istemciye hiç gitmez).
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { MONSTERS } from "@/content/srd/monsters";
import { ENCYCLOPEDIA_CATEGORY_KEYS, playerEntryView, playerMonsterView, type PlayerEntryView, type PlayerMonsterView } from "@/engine/codex";
import { ApiError, notFound } from "@/server/api";
import { db } from "@/server/db";
import { characterKnowledge } from "./discovery";
import { monsterCatalog } from "./monsters";

export const MAX_ENTRIES = 500;
const text = (max: number) => z.string().trim().max(max);
const optText = (max: number) => text(max).nullable().optional().transform((v) => (v ? v : null));

export const entrySchema = z
  .object({
    worldId: z.string().max(40).nullable().optional(),
    category: z.enum(ENCYCLOPEDIA_CATEGORY_KEYS),
    title: text(120).min(1),
    summary: optText(600),
    content: optText(6000),
    deepContent: optText(6000),
    secretContent: optText(6000),
    tags: z.array(text(30).min(1)).max(10).optional(),
  })
  .strict();
export const patchEntrySchema = entrySchema.partial().strict();

async function audit(userId: string, action: string, entityId: string, data?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { userId, action: `encyclopedia.${action}`, entityType: "EncyclopediaEntry", entityId, data } });
}

async function assertWorld(userId: string, worldId: string | null | undefined) {
  if (!worldId) return;
  const w = await db.world.findFirst({ where: { id: worldId, ownerId: userId }, select: { id: true } });
  if (!w) throw new ApiError(400, "Dünya bulunamadı.");
}

async function ownedEntry(userId: string, id: string) {
  const e = await db.encyclopediaEntry.findFirst({ where: { id, ownerId: userId } });
  if (!e) throw notFound("Ansiklopedi kaydı");
  return e;
}

export async function listEntries(userId: string) {
  return db.encyclopediaEntry.findMany({ where: { ownerId: userId }, orderBy: [{ category: "asc" }, { title: "asc" }], include: { world: { select: { name: true } } } });
}

export async function createEntry(userId: string, input: z.infer<typeof entrySchema>) {
  if ((await db.encyclopediaEntry.count({ where: { ownerId: userId } })) >= MAX_ENTRIES) throw new ApiError(409, `En fazla ${MAX_ENTRIES} ansiklopedi kaydı oluşturabilirsin.`);
  await assertWorld(userId, input.worldId);
  const { tags, ...rest } = input;
  const e = await db.encyclopediaEntry.create({ data: { ownerId: userId, ...rest, worldId: rest.worldId ?? null, tags: tags ?? undefined } });
  await audit(userId, "create", e.id, { title: e.title, category: e.category });
  return e;
}

export async function updateEntry(userId: string, id: string, input: z.infer<typeof patchEntrySchema>) {
  await ownedEntry(userId, id);
  if (input.worldId !== undefined) await assertWorld(userId, input.worldId);
  const { tags, ...rest } = input;
  const e = await db.encyclopediaEntry.update({ where: { id }, data: { ...rest, ...(tags ? { tags } : {}) } });
  await audit(userId, "update", id, { fields: Object.keys(input) });
  return e;
}

export async function deleteEntry(userId: string, id: string) {
  const e = await ownedEntry(userId, id);
  await db.$transaction([
    db.discovery.deleteMany({ where: { entityType: "entry", entityId: id } }),
    db.favorite.deleteMany({ where: { kind: "entry", ref: id } }),
    db.encyclopediaEntry.delete({ where: { id } }),
  ]);
  await audit(userId, "delete", id, { title: e.title });
}

// ─────────────────────────────── oyuncu (karakter) görünümü ───────────────────────────────

export interface CharacterCodex {
  character: { id: string; name: string };
  monsters: PlayerMonsterView[];
  entries: (PlayerEntryView & { world: string | null })[];
  /** Henüz hiç duyulmamış kayıt sayıları (adlar gizli) */
  hidden: { monsters: number; entries: number };
}

/** Bir karakterin bildiği kadarıyla kodeks. Karakter kullanıcıya ait olmalı. */
export async function characterCodex(userId: string, characterId: string): Promise<CharacterCodex> {
  const character = await db.character.findFirst({ where: { id: characterId, ownerId: userId }, select: { id: true, name: true } });
  if (!character) throw notFound("Karakter");
  const [known, monsters, entries] = await Promise.all([
    characterKnowledge(userId, characterId),
    monsterCatalog(userId),
    db.encyclopediaEntry.findMany({ where: { ownerId: userId }, include: { world: { select: { name: true } } }, orderBy: { title: "asc" } }),
  ]);
  // Hazır maceraların kendi canavarları yalnızca karşılaşıldıysa listeye girer.
  const moduleMonsters = ADVENTURE_MODULES.flatMap((m) => Object.values(m.monsters ?? {})).filter((m) => known.has(`monster:${m.key}`));
  const mv = [...monsters, ...moduleMonsters].map((m) => playerMonsterView(m, known.get(`monster:${m.key}`) ?? "unknown")).filter((v): v is PlayerMonsterView => !!v);
  const ev = entries
    .map((e) => {
      const v = playerEntryView(e, known.get(`entry:${e.id}`) ?? "unknown");
      return v ? { ...v, world: e.world?.name ?? null } : null;
    })
    .filter((v): v is PlayerEntryView & { world: string | null } => !!v);
  return { character, monsters: mv, entries: ev, hidden: { monsters: monsters.length - mv.length, entries: entries.length - ev.length } };
}

// ─────────────────────────────── favoriler ───────────────────────────────

export const FAVORITE_KINDS = ["monster", "spell", "item", "entry"] as const;
export type FavoriteKind = (typeof FAVORITE_KINDS)[number];
export const favoriteSchema = z.object({ kind: z.enum(FAVORITE_KINDS), ref: z.string().min(1).max(80) }).strict();

async function favoriteExists(userId: string, kind: FavoriteKind, ref: string) {
  switch (kind) {
    case "monster":
      return MONSTERS.some((m) => m.key === ref) || !!(await db.monster.findFirst({ where: { key: ref, ownerId: userId }, select: { id: true } }));
    case "spell":
      return !!(await db.spell.findFirst({ where: { key: ref, OR: [{ ownerId: null }, { ownerId: userId }] }, select: { id: true } }));
    case "item":
      return !!(await db.item.findFirst({ where: { key: ref, OR: [{ ownerId: null }, { ownerId: userId }] }, select: { id: true } }));
    case "entry":
      return !!(await db.encyclopediaEntry.findFirst({ where: { id: ref, ownerId: userId }, select: { id: true } }));
  }
}

/** Favoriyi ekler/kaldırır; yeni durumu döndürür. */
export async function toggleFavorite(userId: string, kind: FavoriteKind, ref: string): Promise<boolean> {
  const where = { userId_kind_ref: { userId, kind, ref } };
  if (await db.favorite.findUnique({ where })) {
    await db.favorite.delete({ where });
    return false;
  }
  if (!(await favoriteExists(userId, kind, ref))) throw notFound("Kayıt");
  await db.favorite.create({ data: { userId, kind, ref } });
  return true;
}

export async function favoriteRefs(userId: string, kind: FavoriteKind): Promise<string[]> {
  return (await db.favorite.findMany({ where: { userId, kind }, select: { ref: true } })).map((f) => f.ref);
}
