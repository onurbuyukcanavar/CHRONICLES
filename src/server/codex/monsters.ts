import "server-only";
// Bestiary: SRD canavarları koddan, kullanıcının kendi (homebrew) canavarları veritabanından gelir.
// Homebrew canavarlar aynı MonsterDef biçimine çevrilir; savaş motoru ve karşılaşma oluşturucu ikisini ayırt etmez.
import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import { rowToDef } from "./monster-row";
import { inputToDef, monsterInputSchema, type MonsterInput } from "./monster-input";
export { inputToDef, monsterInputSchema, rowToDef, type MonsterInput };

import { MONSTERS, type MonsterDef } from "@/content/srd/monsters";
import { validateMonsterDef } from "@/engine/codex";
import { MONSTER_BY_KEY, xpForCr, type MonsterLookup } from "@/engine/encounter";
import { ApiError, notFound } from "@/server/api";
import { db } from "@/server/db";

export const HOMEBREW_PREFIX = "hb-";
export const isHomebrewKey = (k: string) => k.startsWith(HOMEBREW_PREFIX);
export const MAX_HOMEBREW_MONSTERS = 200;


function toData(input: MonsterInput) {
  // Boş bırakılan isteğe bağlı alanlar güncellemede temizlenir (undefined eski değeri korurdu).
  const j = <T>(v: T | undefined) => (v === undefined ? Prisma.DbNull : (v as unknown as Prisma.InputJsonValue));
  return {
    name: input.name, nameEn: input.nameEn || null, type: input.type, size: input.size, alignment: input.alignment,
    ac: input.ac, hp: input.hp, hitDice: input.hitDice, speed: input.speed as Prisma.InputJsonValue,
    str: input.str, dex: input.dex, con: input.con, int: input.int, wis: input.wis, cha: input.cha,
    savingThrows: j(input.savingThrows), skills: j(input.skills), resistances: j(input.resistances), immunities: j(input.immunities),
    vulnerabilities: j(input.vulnerabilities), conditionImmunities: j(input.conditionImmunities),
    senses: input.senses, languages: input.languages, cr: input.cr, xp: xpForCr(input.cr) ?? 0,
    traits: j(input.traits), actions: input.actions as unknown as Prisma.InputJsonValue, bonusActions: j(input.bonusActions),
    reactions: j(input.reactions), legendaryActions: j(input.legendaryActions),
    description: input.description, habitat: input.habitat, behavior: input.behavior, lore: input.lore ?? null,
  };
}

function assertValid(key: string, input: MonsterInput) {
  const errors = validateMonsterDef(inputToDef(key, input));
  if (errors.length) throw new ApiError(422, "Canavar doğrulanamadı", errors);
}

/**
 * Canavar sözlüğü: SRD + kullanıcının homebrew canavarları. `keys` verilirse yalnızca o homebrew anahtarları yüklenir.
 * Başkasına ait homebrew canavar asla yüklenmez.
 */
export async function monsterLookup(userId: string, keys?: string[]): Promise<MonsterLookup> {
  const wanted = keys?.filter(isHomebrewKey);
  if (keys && !wanted?.length) return MONSTER_BY_KEY;
  const rows = await db.monster.findMany({ where: { ownerId: userId, ...(wanted ? { key: { in: wanted } } : {}) } });
  return { ...MONSTER_BY_KEY, ...Object.fromEntries(rows.map((r) => [r.key!, rowToDef(r)])) };
}

/** Kullanıcının seçebileceği tüm canavarlar (SRD + kendi homebrew'u), Meydan Okuma'ya göre. */
export async function monsterCatalog(userId: string): Promise<MonsterDef[]> {
  const rows = await db.monster.findMany({ where: { ownerId: userId }, orderBy: [{ cr: "asc" }, { name: "asc" }] });
  return [...MONSTERS, ...rows.map(rowToDef)].sort((a, b) => a.cr - b.cr || a.name.localeCompare(b.name, "tr"));
}

async function audit(userId: string, action: string, entityId: string, data?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { userId, action: `monster.${action}`, entityType: "Monster", entityId, data } });
}

async function ownedMonster(userId: string, key: string) {
  const m = await db.monster.findFirst({ where: { key, ownerId: userId } });
  if (!m) throw notFound("Canavar");
  return m;
}

export async function createMonster(userId: string, input: MonsterInput) {
  const count = await db.monster.count({ where: { ownerId: userId } });
  if (count >= MAX_HOMEBREW_MONSTERS) throw new ApiError(409, `En fazla ${MAX_HOMEBREW_MONSTERS} özel canavar oluşturabilirsin.`);
  const key = HOMEBREW_PREFIX + randomBytes(6).toString("hex");
  assertValid(key, input);
  const m = await db.monster.create({ data: { key, ownerId: userId, ...toData(input) } });
  await audit(userId, "create", m.id, { key, name: input.name });
  return rowToDef(m);
}

export async function updateMonster(userId: string, key: string, input: MonsterInput) {
  const m = await ownedMonster(userId, key);
  assertValid(key, input);
  const updated = await db.monster.update({ where: { id: m.id }, data: toData(input) });
  await audit(userId, "update", m.id, { key });
  return rowToDef(updated);
}

export async function deleteMonster(userId: string, key: string) {
  const m = await ownedMonster(userId, key);
  const used = await db.encounterMonster.count({ where: { monsterId: m.id } });
  if (used) throw new ApiError(409, `Bu canavar ${used} karşılaşmada kullanılıyor; önce karşılaşmalardan çıkar.`);
  await db.monster.delete({ where: { id: m.id } });
  await audit(userId, "delete", m.id, { key, name: m.name });
}
