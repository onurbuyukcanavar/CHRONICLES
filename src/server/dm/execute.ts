import "server-only";
// AI DM araçlarının sunucu tarafı yürütücüsü. Her araç: sahiplik kapsamındaki veriyi yükler, oyun motoruyla
// doğrular/çözer, veritabanına yazar. Modele dönen metin ham sayılar içerebilir (DM bilgisi); oyuncuya giden
// PublicEvent'ler canavar CP'si gibi gizli değerleri içermez.
import type { Prisma } from "@prisma/client";
import { CONDITIONS, SKILLS, ABILITY_INFO, type Ability, type Skill } from "@/content/srd/core";
import { SPELL_BY_KEY, type SpellDef } from "@/content/srd/spells";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import type { DmToolInput, DmToolName } from "@/ai/dm-tools";
import type { PendingToolResult, PublicEvent, ToolOutcome } from "@/ai/loop";
import { resolveAttack, resolveCheck } from "@/engine/checks";
import { formatModifier, rollNotation, type AdvantageMode } from "@/engine/dice";
import {
  activeCombatant, advanceTurn, damageMonster, encounterXp, HEALTH_BUCKET_LABELS, healthBucket, instantiateMonsters,
  monsterDexMod, monsterSaveModifier, resolveMonsterAttack, rollInitiativeOrder,
} from "@/engine/encounter";
import { applyDamage, heal, longRest, rollDeathSave, type HealthState } from "@/engine/health";
import { abilityModifier, levelForXp, XP_THRESHOLDS, xpForNextLevel } from "@/engine/rules";
import { scaleSpellDice } from "@/engine/spellcasting";
import { getOwnedCharacter, sheetFor, type FullCharacter } from "@/server/characters";
import { serverRng } from "@/server/crypto";
import { revealLocations } from "@/server/world/discovery";
import { changeAttitude, completeObjective, QUEST_STATUS_LABELS, setQuestStatus } from "@/server/studio/progress";
import { DISCOVERY_LABELS } from "@/engine/map";
import { db } from "@/server/db";
import { monsterLookup } from "@/server/codex/monsters";
import type { MonsterDef } from "@/content/srd/monsters";
import { codexEvents, revealCodex } from "@/server/codex/discovery";

/** Tek bir savaşçının canavar tanımı (SRD ya da oturum sahibinin homebrew canavarı). */
async function monsterDef(ctx: DmContext, key: string) {
  const def = (await lookupFor(ctx, [key]))[key];
  if (!def) reject(`Canavar tanımı bulunamadı: ${key}`);
  return def!;
}

/** SRD + kullanıcının homebrew'u + (hazır macerada) modüle gömülü canavarlar. */
async function lookupFor(ctx: DmContext, keys: string[]) {
  const base = await monsterLookup(ctx.userId, keys.filter((k) => !ctx.monsters?.[k]));
  return ctx.monsters ? { ...base, ...ctx.monsters } : base;
}

export interface DmContext {
  userId: string;
  sessionId: string;
  characterId: string;
  /** Hazır maceranın kendi canavarları (oyun kitabı modunda) */
  monsters?: Record<string, MonsterDef>;
}

class ToolRejection extends Error {}
const reject = (msg: string): never => {
  throw new ToolRejection(msg);
};

const ok = (content: string, events: PublicEvent[] = []): ToolOutcome => ({ content, events });
const withSuccess = (success: boolean, o: ToolOutcome) => ({ ...o, success });

function healthOf(c: FullCharacter): HealthState {
  return {
    currentHp: c.currentHp, maxHp: c.maxHp, tempHp: c.tempHp, deathSaveSuccesses: c.deathSaveSuccesses,
    deathSaveFailures: c.deathSaveFailures, isDead: c.deathSaveFailures >= 3, isStable: false,
  };
}
// Anında ölüm (ağır hasar) de kalıcı olsun: ölüm, 3 başarısızlık olarak saklanır.
const hpData = (s: HealthState) => ({ currentHp: s.currentHp, tempHp: s.tempHp, deathSaveSuccesses: s.deathSaveSuccesses, deathSaveFailures: s.isDead ? 3 : s.deathSaveFailures });

function playerResistances(c: FullCharacter) {
  const sp = SPECIES[c.speciesKey];
  const opt = sp?.options?.choices.find((o) => o.key === c.speciesOption);
  return [...(sp?.resistances ?? []), ...(opt?.resistance ? [opt.resistance] : [])];
}

async function activeCombat(sessionId: string) {
  return db.combatSession.findFirst({ where: { gameSessionId: sessionId, status: "active" }, include: { combatants: { orderBy: { initiativeOrder: "asc" } } } });
}
type ActiveCombat = NonNullable<Awaited<ReturnType<typeof activeCombat>>>;

function conditionsOf(json: Prisma.JsonValue | null): string[] {
  return Array.isArray(json) ? (json as string[]) : [];
}

async function recordRoll(ctx: DmContext, data: Omit<Prisma.DiceRollUncheckedCreateInput, "userId" | "gameSessionId">) {
  return db.diceRoll.create({ data: { userId: ctx.userId, gameSessionId: ctx.sessionId, ...data } });
}

/** Oyuncuya hasar uygular (direnç, geçici CP, 0 CP → bilinçsiz, ölüm başarısızlıkları). */
async function hurtPlayer(c: FullCharacter, amount: number, type: string, critical = false) {
  const r = applyDamage(healthOf(c), amount, { type, critical, resistances: playerResistances(c) });
  await db.character.update({ where: { id: c.id }, data: hpData(r.state) });
  if (r.state.currentHp === 0 && !r.state.isDead) {
    await db.characterCondition.upsert({ where: { characterId_condition: { characterId: c.id, condition: "unconscious" } }, update: {}, create: { characterId: c.id, condition: "unconscious", source: "0 CP" } });
  }
  return r;
}

function spellFor(c: FullCharacter, key: string): { def: SpellDef; known: FullCharacter["spells"][number] } {
  const def = SPELL_BY_KEY[key] as SpellDef | undefined;
  if (!def) reject(`Bilinmeyen büyü anahtarı: ${key}`);
  const known = c.spells.find((s) => s.spell.key === key);
  if (!known) reject(`${c.name} "${def!.name}" büyüsünü bilmiyor.`);
  if (def!.level > 0 && !known!.prepared && !known!.alwaysPrepared) reject(`"${def!.name}" hazırlanmamış.`);
  return { def: def!, known: known! };
}

function pickSlot(c: FullCharacter, spellLevel: number, slotLevel?: number) {
  if (spellLevel === 0) return null;
  const want = slotLevel ?? spellLevel;
  if (want < spellLevel) reject(`Bu büyü en az ${spellLevel}. seviye yuva gerektirir.`);
  const slot = c.spellSlots.find((s) => s.slotLevel === want && s.used < s.max);
  if (!slot) reject(`${want}. seviyede boş büyü yuvası yok. Boş yuvalar: ${c.spellSlots.filter((s) => s.used < s.max).map((s) => `${s.slotLevel}. sv (${s.max - s.used})`).join(", ") || "yok"}`);
  return slot!;
}

function findWeapon(c: FullCharacter, name: string) {
  const sheet = sheetFor(c);
  const n = name.toLocaleLowerCase("tr");
  const line = sheet.attacks.find((a) => a.name.toLocaleLowerCase("tr") === n) ?? sheet.attacks.find((a) => a.name.toLocaleLowerCase("tr").includes(n));
  if (!line) reject(`Kuşanılmış silah bulunamadı: "${name}". Kullanılabilir: ${sheet.attacks.map((a) => a.name).join(", ")}`);
  return { line: line!, sheet };
}

async function enemyTarget(ctx: DmContext, targetId: string | undefined) {
  const combat = await activeCombat(ctx.sessionId);
  if (!combat) reject("Aktif savaş yok. Saldırı atışları yalnızca savaşta istenebilir; önce start_combat kullan.");
  if (!targetId) reject("Saldırı için target_id gerekli.");
  const t = combat!.combatants.find((x) => x.id === targetId);
  if (!t || t.kind !== "monster") reject(`Geçersiz hedef: ${targetId}. Hedefler: ${combat!.combatants.filter((x) => x.kind === "monster" && !x.isDefeated).map((x) => `${x.name} (${x.id})`).join(", ")}`);
  if (t!.isDefeated) reject(`${t!.name} zaten yere serildi.`);
  return { combat: combat!, target: t! };
}

function bucketText(hp: number, maxHp: number) {
  return HEALTH_BUCKET_LABELS[healthBucket(hp, maxHp)];
}

function advLabel(m: AdvantageMode) {
  return m === "advantage" ? " (avantajlı)" : m === "disadvantage" ? " (dezavantajlı)" : "";
}

// ─────────────────────────────── ZAR İSTEĞİ ───────────────────────────────

type RollInput = DmToolInput<"request_roll">;

/** Zar isteğini atmadan doğrular. Sorun varsa modele dönecek hata metni. */
export async function validateRoll(ctx: DmContext, input: RollInput): Promise<string | null> {
  try {
    const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
    switch (input.kind) {
      case "check":
        if (!input.skill && !input.ability) reject("check için skill veya ability gerekli.");
        if (!input.dc) reject("check için dc gerekli.");
        break;
      case "save":
        if (!input.ability) reject("save için ability gerekli.");
        if (!input.dc) reject("save için dc gerekli.");
        break;
      case "death":
        if (c.currentHp > 0) reject("Ölüm kurtarması yalnızca 0 CP'deyken yapılır.");
        if (c.deathSaveFailures >= 3) reject("Karakter öldü.");
        break;
      case "attack": {
        await enemyTarget(ctx, input.target_id);
        if (input.spell_key) {
          const { def } = spellFor(c, input.spell_key);
          if (!def.mechanics?.attack || !def.mechanics.damage) reject(`"${def.name}" bir saldırı büyüsü değil; cast_spell kullan.`);
          pickSlot(c, def.level, input.slot_level);
        } else if (input.weapon) findWeapon(c, input.weapon);
        else reject("attack için weapon veya spell_key gerekli.");
        break;
      }
    }
    return null;
  } catch (e) {
    if (e instanceof ToolRejection) return e.message;
    throw e;
  }
}

/** Oyuncuya gösterilen zar isteği (KS gizli tutulur — masada DM'in KS'yi söylememesi gibi). */
export function describeRoll(input: RollInput, c: FullCharacter): { label: string; modifier: number | null; mode: AdvantageMode; reason: string } {
  const sheet = sheetFor(c);
  const mode = input.advantage ?? "none";
  if (input.kind === "check") {
    if (input.skill) {
      const s = sheet.skills.find((x) => x.key === input.skill)!;
      return { label: `${SKILLS[input.skill as Skill].tr} kontrolü`, modifier: s.modifier + sheet.exhaustionPenalty, mode, reason: input.reason };
    }
    const ab = input.ability as Ability;
    return { label: `${ABILITY_INFO[ab].tr} kontrolü`, modifier: sheet.mods[ab] + sheet.exhaustionPenalty, mode, reason: input.reason };
  }
  if (input.kind === "save") {
    const ab = input.ability as Ability;
    const s = sheet.savingThrows.find((x) => x.ability === ab)!;
    return { label: `${ABILITY_INFO[ab].tr} kurtarması`, modifier: s.modifier + sheet.exhaustionPenalty, mode, reason: input.reason };
  }
  if (input.kind === "death") return { label: "Ölüm kurtarması", modifier: 0, mode: "none", reason: input.reason };
  if (input.spell_key) {
    const def = SPELL_BY_KEY[input.spell_key];
    return { label: `${def?.name ?? input.spell_key} — büyü saldırısı`, modifier: (sheet.spellcasting?.attackBonus ?? 0) + sheet.exhaustionPenalty, mode, reason: input.reason };
  }
  const line = sheet.attacks.find((a) => a.name.toLocaleLowerCase("tr") === (input.weapon ?? "").toLocaleLowerCase("tr"));
  return { label: `${line?.name ?? input.weapon} ile saldırı`, modifier: line?.attackBonus ?? null, mode, reason: input.reason };
}

/** Oyuncu "Zarı At"a bastığında: sunucu RNG'siyle atar, sonucu uygular. */
export async function resolvePlayerRoll(
  ctx: DmContext,
  toolUseId: string,
  input: RollInput,
): Promise<{ result: PendingToolResult; events: PublicEvent[]; success?: boolean }> {
  try {
    const out = await resolveRollInner(ctx, input);
    return { result: { tool_use_id: toolUseId, content: out.content }, events: out.events ?? [], success: out.success };
  } catch (e) {
    if (e instanceof ToolRejection) return { result: { tool_use_id: toolUseId, content: e.message, is_error: true }, events: [] };
    throw e;
  }
}

async function resolveRollInner(ctx: DmContext, input: RollInput): Promise<ToolOutcome & { success?: boolean }> {
  const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
  const sheet = sheetFor(c);
  const mode = input.advantage ?? "none";

  if (input.kind === "check" || input.kind === "save") {
    const d = describeRoll(input, c);
    const r = resolveCheck({ modifier: d.modifier ?? 0, dc: input.dc!, mode, kind: input.kind }, serverRng);
    await recordRoll(ctx, {
      characterId: c.id, actor: c.name, notation: `1d20${formatModifier(r.modifier)}`, rollType: input.kind, reason: `${d.label}: ${input.reason}`,
      advantage: mode, rolls: [{ die: 20, results: r.rolls, kept: [r.natural] }], modifier: r.modifier, total: r.total, natural: r.natural, targetDc: r.dc, success: r.success,
    });
    const verdict = r.success ? "BAŞARILI" : "BAŞARISIZ";
    return withSuccess(r.success, ok(`${d.label}${advLabel(mode)}: d20=${r.rolls.join("/")} → ${r.natural} ${formatModifier(r.modifier)} = ${r.total} vs KS ${r.dc} → ${verdict} (fark ${r.margin >= 0 ? "+" : ""}${r.margin}).`, [
      { kind: "roll", title: `${d.label}: ${r.total} — ${r.success ? "Başarılı" : "Başarısız"}`, detail: `d20 ${r.rolls.join(" / ")}${advLabel(mode)} ${formatModifier(r.modifier)} · KS ${r.dc}`, tone: r.success ? "good" : "bad" },
    ]));
  }

  if (input.kind === "death") {
    if (c.currentHp > 0) reject("Karakter artık 0 CP'de değil.");
    const r = rollDeathSave(healthOf(c), serverRng);
    await db.character.update({ where: { id: c.id }, data: hpData(r.state) });
    if (r.state.currentHp > 0) await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } });
    await recordRoll(ctx, { characterId: c.id, actor: c.name, notation: "1d20", rollType: "death", reason: "Ölüm kurtarması", rolls: [{ die: 20, results: [r.roll], kept: [r.roll] }], total: r.roll, natural: r.roll, targetDc: 10, success: r.roll >= 10 });
    const labels = { success: "Başarı", failure: "Başarısızlık", "double-failure": "Doğal 1 — iki başarısızlık", revived: "Doğal 20 — 1 CP ile ayağa kalktı!", stable: "Üç başarı — dengelendi", dead: "Karakter öldü" };
    return ok(`Ölüm kurtarması: d20=${r.roll} → ${labels[r.outcome]}. Başarı ${r.state.deathSaveSuccesses}/3, başarısızlık ${r.state.deathSaveFailures}/3, CP ${r.state.currentHp}.`, [
      { kind: "roll", title: `Ölüm kurtarması: ${r.roll} — ${labels[r.outcome]}`, detail: `Başarı ${r.state.deathSaveSuccesses}/3 · Başarısızlık ${r.state.deathSaveFailures}/3`, tone: r.roll >= 10 ? "good" : "bad" },
    ]);
  }

  // Saldırı
  const { target } = await enemyTarget(ctx, input.target_id);
  const def = await monsterDef(ctx, target.refId);
  let attackBonus: number;
  let damage: string;
  let damageType: string;
  let label: string;
  if (input.spell_key) {
    const { def: spell } = spellFor(c, input.spell_key);
    const slot = pickSlot(c, spell.level, input.slot_level);
    if (!spell.mechanics?.attack || !spell.mechanics.damage) reject("Saldırı büyüsü değil.");
    if (slot) await db.characterSpellSlot.update({ where: { id: slot.id }, data: { used: slot.used + 1 } });
    attackBonus = (sheet.spellcasting?.attackBonus ?? 0) + sheet.exhaustionPenalty;
    damage = scaleSpellDice(spell.mechanics!.damage!, spell.mechanics!.scaling, { characterLevel: c.level, spellLevel: spell.level, slotLevel: slot?.slotLevel });
    damageType = spell.mechanics!.damageType ?? "force";
    label = spell.name + (slot ? ` (${slot.slotLevel}. sv yuva)` : "");
  } else {
    const { line } = findWeapon(c, input.weapon!);
    attackBonus = line.attackBonus;
    damage = line.damage;
    damageType = line.damageType;
    label = line.name;
  }
  const atk = resolveAttack({ attackBonus, targetAc: target.ac, damage: /d/.test(damage) ? damage : `${damage}`, mode }, serverRng);
  await recordRoll(ctx, {
    characterId: c.id, actor: c.name, notation: `1d20${formatModifier(attackBonus)}`, rollType: "attack", reason: `${label} → ${target.name}`,
    advantage: mode, rolls: [{ die: 20, results: atk.rolls, kept: [atk.natural] }], modifier: attackBonus, total: atk.attackTotal, natural: atk.natural, targetDc: target.ac, success: atk.hit,
  });
  if (!atk.hit) {
    return ok(`${label} saldırısı${advLabel(mode)}: d20=${atk.rolls.join("/")} → ${atk.attackTotal} vs ZS ${target.ac} → ISKA${atk.natural === 1 ? " (doğal 1)" : ""}.`, [
      { kind: "roll", title: `${label} → ${target.name}: Iska`, detail: `Saldırı ${atk.attackTotal}${atk.natural === 1 ? " (doğal 1)" : ""}`, tone: "bad" },
    ]);
  }
  const dmg = damageMonster(def, target.hp, atk.damage, damageType);
  await db.combatant.update({ where: { id: target.id }, data: { hp: dmg.hp, isDefeated: dmg.defeated } });
  await recordRoll(ctx, {
    characterId: c.id, actor: c.name, notation: atk.damageNotation ?? damage, rollType: "damage", reason: `${label} hasarı${atk.critical ? " (kritik)" : ""}`,
    rolls: [{ die: 0, results: atk.damageRolls ?? [], kept: atk.damageRolls ?? [] }], total: atk.damage,
  });
  const mod = dmg.modifiedBy === "immunity" ? " — BAĞIŞIK" : dmg.modifiedBy === "vulnerability" ? " — zafiyet (×2)" : "";
  return ok(
    `${label} saldırısı${advLabel(mode)}: d20=${atk.rolls.join("/")} → ${atk.attackTotal} vs ZS ${target.ac} → İSABET${atk.critical ? " (KRİTİK)" : ""}. Hasar ${atk.damageNotation}: ${atk.damage} ${damageType}${mod}; uygulanan ${dmg.applied}. ${target.name} CP ${dmg.hp}/${target.maxHp}${dmg.defeated ? " — YERE SERİLDİ" : ""}.`,
    [
      { kind: "roll", title: `${label} → ${target.name}: ${atk.critical ? "Kritik isabet!" : "İsabet"}`, detail: `Saldırı ${atk.attackTotal} · Hasar ${dmg.applied}${mod}`, tone: "good" },
      ...(dmg.defeated ? [{ kind: "combat" as const, title: `${target.name} yere serildi`, tone: "good" as const }] : []),
    ],
  );
}

// ─────────────────────────────── DİĞER ARAÇLAR ───────────────────────────────

export async function executeTool(ctx: DmContext, name: DmToolName, input: unknown): Promise<ToolOutcome> {
  try {
    return await run(ctx, name, input);
  } catch (e) {
    if (e instanceof ToolRejection) return { content: e.message, isError: true };
    throw e;
  }
}

async function run(ctx: DmContext, name: DmToolName, raw: unknown): Promise<ToolOutcome> {
  switch (name) {
    case "request_roll":
      return reject("request_roll döngü tarafından işlenir.");
    case "cast_spell":
      return castSpell(ctx, raw as DmToolInput<"cast_spell">);
    case "start_combat":
      return startCombat(ctx, raw as DmToolInput<"start_combat">);
    case "monster_attack":
      return monsterAttack(ctx, raw as DmToolInput<"monster_attack">);
    case "next_turn":
      return nextTurn(ctx);
    case "end_combat":
      return endCombat(ctx, raw as DmToolInput<"end_combat">);
    case "damage_player": {
      const a = raw as DmToolInput<"damage_player">;
      const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
      const roll = rollNotation(a.dice, serverRng);
      const total = Math.max(0, roll.total);
      const r = await hurtPlayer(c, total, a.damage_type);
      await recordRoll(ctx, { characterId: c.id, actor: "DM", notation: a.dice, rollType: "damage", reason: a.reason, rolls: roll.terms.map((t) => ({ die: t.sides, results: t.results, kept: t.kept })), modifier: roll.modifier, total });
      return ok(`${a.dice} = ${total} ${a.damage_type}; uygulanan ${r.applied}${r.modifiedBy ? ` (${r.modifiedBy})` : ""}. Oyuncu CP ${r.state.currentHp}/${c.maxHp}. ${r.events.join(" ")}`, [
        { kind: "damage", title: `${r.applied} hasar aldın`, detail: `${a.reason}${r.modifiedBy === "resistance" ? " · direnç" : ""}${r.events.length ? ` · ${r.events.join(" ")}` : ""}`, tone: "bad" },
      ]);
    }
    case "heal_player": {
      const a = raw as DmToolInput<"heal_player">;
      const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
      const roll = rollNotation(a.dice, serverRng);
      const s = heal(healthOf(c), Math.max(0, roll.total));
      await db.character.update({ where: { id: c.id }, data: hpData(s) });
      if (s.currentHp > 0) await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } });
      await recordRoll(ctx, { characterId: c.id, actor: "DM", notation: a.dice, rollType: "custom", reason: `İyileşme: ${a.reason}`, rolls: roll.terms.map((t) => ({ die: t.sides, results: t.results, kept: t.kept })), modifier: roll.modifier, total: roll.total });
      return ok(`${a.dice} = ${roll.total}; oyuncu CP ${s.currentHp}/${c.maxHp}.`, [{ kind: "heal", title: `${s.currentHp - c.currentHp} CP iyileştin`, detail: a.reason, tone: "good" }]);
    }
    case "set_condition":
      return setCondition(ctx, raw as DmToolInput<"set_condition">);
    case "award_xp": {
      const a = raw as DmToolInput<"award_xp">;
      const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
      const span = (xpForNextLevel(c.level) ?? XP_THRESHOLDS[19]) - XP_THRESHOLDS[c.level - 1];
      const cap = Math.max(50, Math.floor(span / 2));
      if (a.amount > cap) reject(`Tek seferde en fazla ${cap} XP verilebilir (seviye ${c.level}).`);
      return grantXp(c, a.amount, a.reason);
    }
    case "give_item": {
      const a = raw as DmToolInput<"give_item">;
      const item = await db.item.findFirst({ where: { key: a.item_key, ownerId: null } });
      if (!item) reject(`Katalogda olmayan eşya: ${a.item_key}`);
      const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
      const existing = c.inventory.find((i) => i.itemId === item!.id && !i.equipped);
      if (existing && ["ammunition", "gear", "potion"].includes(item!.category)) await db.characterItem.update({ where: { id: existing.id }, data: { quantity: existing.quantity + a.quantity } });
      else await db.characterItem.create({ data: { characterId: c.id, itemId: item!.id, quantity: a.quantity } });
      return ok(`${a.quantity} × ${item!.name} envantere eklendi.`, [{ kind: "item", title: `${a.quantity} × ${item!.name} kazandın`, detail: a.reason, tone: "good" }]);
    }
    case "change_gold": {
      const a = raw as DmToolInput<"change_gold">;
      const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
      if (c.gp + a.gp < 0) reject(`Yetersiz altın: ${c.gp} gp var, ${-a.gp} gp gerekiyor.`);
      await db.character.update({ where: { id: c.id }, data: { gp: c.gp + a.gp } });
      return ok(`Altın: ${c.gp} → ${c.gp + a.gp} gp.`, [{ kind: "gold", title: a.gp >= 0 ? `+${a.gp} altın` : `${a.gp} altın`, detail: a.reason, tone: a.gp >= 0 ? "good" : "neutral" }]);
    }
    case "rest":
      return rest(ctx, raw as DmToolInput<"rest">);
    case "remember":
      return remember(ctx, raw as DmToolInput<"remember">);
    case "set_scene": {
      const a = raw as DmToolInput<"set_scene">;
      // Sahne dünyadaki bir mekânda geçiyorsa o mekân haritada "Bilinen" olur ve türü görsel temayı belirler.
      const place = await findWorldLocation(ctx.sessionId, a.location);
      const scene = {
        title: a.title, location: a.location, mood: a.mood, lighting: a.lighting, weather: a.weather ?? null, timeOfDay: a.time_of_day,
        temperature: a.temperature ?? null, visibility: a.visibility ?? null, locationKind: a.location_kind ?? place?.kind ?? null, sound: a.sound ?? null, placeId: place?.id ?? null,
      };
      await db.gameSession.update({ where: { id: ctx.sessionId }, data: { scene, inGameTime: a.time_of_day } });
      const events: PublicEvent[] = [{ kind: "scene", title: a.title, detail: a.location, tone: "neutral" }];
      if (place) events.push(...(await revealEvents(ctx.sessionId, place, "known")));
      return ok("Sahne güncellendi." + (place ? ` Konum dünya haritasındaki "${place.name}" ile eşleşti.` : ""), events);
    }
    case "update_quest": {
      const a = raw as DmToolInput<"update_quest">;
      const quest = await findCampaignRecord(ctx.sessionId, "quest", a.quest);
      if (!quest) reject(`"${a.quest}" adlı bir kampanya görevi yok. Yalnızca '# Kampanya' bölümündeki görev adlarını kullan.`);
      const r = await setQuestStatus(ctx.sessionId, quest!.id, a.status);
      if (!r) return ok(`"${quest!.name}" zaten bu durumda.`);
      const events: PublicEvent[] = [
        a.status === "active"
          ? { kind: "journal", title: `Yeni görev: ${r.quest.name}`, detail: r.quest.summary ?? undefined, tone: "neutral" }
          : { kind: "info", title: `Görev ${QUEST_STATUS_LABELS[a.status].toLocaleLowerCase("tr")}: ${r.quest.name}`, tone: a.status === "completed" ? "good" : "bad" },
      ];
      let note = "";
      if (a.status === "completed" && r.quest.xpReward > 0) {
        const xp = await executeTool(ctx, "award_xp", { amount: r.quest.xpReward, reason: r.quest.name });
        events.push(...(xp.events ?? []));
        note = ` ${xp.content}`;
      }
      return ok(`Görev "${r.quest.name}" → ${a.status}.${note}`, events);
    }
    case "complete_objective": {
      const a = raw as DmToolInput<"complete_objective">;
      const quest = await findCampaignRecord(ctx.sessionId, "quest", a.quest);
      if (!quest) reject(`"${a.quest}" adlı bir kampanya görevi yok.`);
      const objectives = await db.questObjective.findMany({ where: { questId: quest!.id }, orderBy: { order: "asc" } });
      const obj = objectives[a.objective - 1];
      if (!obj) reject(`Bu görevin ${a.objective}. hedefi yok (toplam ${objectives.length}).`);
      const r = await completeObjective(ctx.sessionId, quest!.id, obj!.id);
      if (!r) return ok("Bu hedef zaten tamamlanmış.");
      const events: PublicEvent[] = [];
      if (r.activated) events.push({ kind: "journal", title: `Yeni görev: ${r.quest.name}`, tone: "neutral" });
      events.push({ kind: "info", title: `Hedef tamamlandı: ${obj!.description}`, detail: r.quest.name, tone: "good" });
      return ok(`Hedef tamamlandı.${r.allRequiredDone ? " Görevin tüm zorunlu hedefleri bitti; uygunsa update_quest ile tamamla." : ""}`, events);
    }
    case "npc_attitude": {
      const a = raw as DmToolInput<"npc_attitude">;
      const npc = await findCampaignRecord(ctx.sessionId, "npc", a.npc);
      if (!npc) reject(`"${a.npc}" adlı bir kampanya NPC'si yok.`);
      const r = await changeAttitude(ctx.sessionId, ctx.characterId, npc!.id, a.delta);
      if (!r) reject("NPC bulunamadı.");
      const events: PublicEvent[] = r!.labelChanged ? [{ kind: "info", title: `${r!.npc.name}: ${r!.label}`, detail: a.reason, tone: a.delta > 0 ? "good" : "bad" }] : [];
      return ok(`${r!.npc.name} tutumu ${r!.before} → ${r!.after} (${r!.label}).`, events);
    }
    case "reveal_lore": {
      const a = raw as DmToolInput<"reveal_lore">;
      const hit = await findLore(ctx, a.name);
      if (!hit) reject(`"${a.name}" ne canavar listesinde ne de ansiklopedide var. Yalnızca listedeki adları kullan.`);
      const changed = await revealCodex(ctx.sessionId, [{ ...hit!, level: a.level }]);
      return ok(changed.length ? `"${hit!.name}" kodekste açıldı (${a.level}).` : `"${hit!.name}" zaten bu düzeyde biliniyor.`, codexEvents(changed));
    }
    case "reveal_location": {
      const a = raw as DmToolInput<"reveal_location">;
      const place = await findWorldLocation(ctx.sessionId, a.name);
      if (!place) reject(`"${a.name}" dünya listesinde yok. Yalnızca '# Dünya' bölümündeki mekân adlarını kullan.`);
      const events = await revealEvents(ctx.sessionId, place!, a.level);
      return ok(events.length ? `"${place!.name}" haritada açıldı (${a.level}).` : `"${place!.name}" zaten bu düzeyde biliniyor.`, events);
    }
  }
}

/** Oturumun kampanyasında adı eşleşen görev/NPC (Türkçe büyük/küçük harf duyarsız). */
async function findCampaignRecord(sessionId: string, kind: "quest" | "npc", name: string) {
  const s = await db.gameSession.findUnique({ where: { id: sessionId }, select: { campaignId: true } });
  if (!s?.campaignId) return null;
  const norm = (x: string) => x.trim().toLocaleLowerCase("tr");
  const rows = kind === "quest"
    ? await db.quest.findMany({ where: { campaignId: s.campaignId }, select: { id: true, name: true } })
    : await db.npc.findMany({ where: { campaignId: s.campaignId }, select: { id: true, name: true } });
  const n = norm(name);
  return rows.find((r) => norm(r.name) === n) ?? rows.find((r) => norm(r.name).length >= 3 && (n.includes(norm(r.name)) || norm(r.name).includes(n))) ?? null;
}

/** Ad eşleşen canavar (SRD + homebrew) ya da oturumun dünyasındaki/genel ansiklopedi kaydı. */
async function findLore(ctx: DmContext, name: string): Promise<{ kind: "monster" | "entry"; id: string; name: string } | null> {
  const norm = (x: string) => x.trim().toLocaleLowerCase("tr");
  const n = norm(name);
  const s = await db.gameSession.findUnique({ where: { id: ctx.sessionId }, select: { worldId: true } });
  const entries = await db.encyclopediaEntry.findMany({ where: { ownerId: ctx.userId, OR: [{ worldId: null }, ...(s?.worldId ? [{ worldId: s.worldId }] : [])] }, select: { id: true, title: true } });
  const e = entries.find((x) => norm(x.title) === n);
  if (e) return { kind: "entry", id: e.id, name: e.title };
  const monsters = Object.values(await monsterLookup(ctx.userId));
  const m = monsters.find((x) => norm(x.name) === n || norm(x.nameEn) === n);
  if (m) return { kind: "monster", id: m.key, name: m.name };
  const loose = entries.find((x) => norm(x.title).length >= 4 && n.includes(norm(x.title)));
  return loose ? { kind: "entry", id: loose.id, name: loose.title } : null;
}

/** Oturumun dünyasında adı eşleşen mekân (büyük/küçük harf ve Türkçe i/İ duyarsız). */
async function findWorldLocation(sessionId: string, name: string) {
  const s = await db.gameSession.findUnique({ where: { id: sessionId }, select: { worldId: true } });
  if (!s?.worldId) return null;
  const norm = (x: string) => x.trim().toLocaleLowerCase("tr");
  const locs = await db.location.findMany({ where: { worldId: s.worldId }, select: { id: true, name: true, kind: true } });
  const n = norm(name);
  return locs.find((l) => norm(l.name) === n) ?? locs.find((l) => n.includes(norm(l.name)) && norm(l.name).length >= 4) ?? null;
}

async function revealEvents(sessionId: string, place: { id: string; name: string }, level: "discovered" | "known"): Promise<PublicEvent[]> {
  const changed = await revealLocations(sessionId, [{ id: place.id, level }]);
  return changed.map((c) => ({
    kind: "info" as const,
    title: c.previous === "unknown" ? `Haritaya eklendi: ${place.name}` : `Artık biliyorsun: ${place.name}`,
    detail: DISCOVERY_LABELS[c.level],
    tone: "neutral" as const,
  }));
}

async function grantXp(c: FullCharacter, amount: number, reason: string): Promise<ToolOutcome> {
  const xp = c.xp + amount;
  await db.character.update({ where: { id: c.id }, data: { xp } });
  const canLevel = levelForXp(xp) > c.level;
  return ok(`+${amount} XP (toplam ${xp}).${canLevel ? " Oyuncu seviye atlayabilir (karakter sayfasından)." : ""}`, [
    { kind: "xp", title: `+${amount} XP`, detail: `${reason}${canLevel ? " · Seviye atlayabilirsin!" : ""}`, tone: "good" },
  ]);
}

async function castSpell(ctx: DmContext, a: DmToolInput<"cast_spell">): Promise<ToolOutcome> {
  const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
  const { def } = spellFor(c, a.spell_key);
  if (def.mechanics?.attack) reject(`"${def.name}" saldırı zarı gerektirir: request_roll(kind=attack, spell_key=${def.key}) kullan.`);
  const sheet = sheetFor(c);
  const slot = pickSlot(c, def.level, a.slot_level);
  if (slot) await db.characterSpellSlot.update({ where: { id: slot.id }, data: { used: slot.used + 1 } });
  const slotText = slot ? ` (${slot.slotLevel}. sv yuva harcandı)` : "";
  const events: PublicEvent[] = [{ kind: "spell", title: `${def.name} yapıldı${slot ? ` · ${slot.slotLevel}. sv yuva` : ""}`, tone: "neutral" }];
  const lines: string[] = [`${def.name}${slotText}.`];
  const m = def.mechanics;

  if (m?.heal) {
    const castMod = sheet.spellcasting ? sheet.mods[sheet.spellcasting.ability] : 0;
    const dice = scaleSpellDice(m.heal, m.scaling, { characterLevel: c.level, spellLevel: def.level, slotLevel: slot?.slotLevel });
    const roll = rollNotation(dice, serverRng);
    const amount = Math.max(0, roll.total + castMod);
    const s = heal(healthOf(c), amount);
    await db.character.update({ where: { id: c.id }, data: hpData(s) });
    if (s.currentHp > 0) await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } });
    lines.push(`İyileşme ${dice}${formatModifier(castMod)} = ${amount}; oyuncu CP ${s.currentHp}/${c.maxHp}.`);
    events.push({ kind: "heal", title: `${s.currentHp - c.currentHp} CP iyileştin`, detail: def.name, tone: "good" });
  } else if (m?.save && a.target_ids?.length) {
    const combat = await activeCombat(ctx.sessionId);
    if (!combat) reject("Kurtarma büyüsünün hedefleri savaşçı olmalı; aktif savaş yok.");
    const dc = sheet.spellcasting?.saveDc ?? 10;
    const dice = m.damage ? scaleSpellDice(m.damage, m.scaling, { characterLevel: c.level, spellLevel: def.level, slotLevel: slot?.slotLevel }) : null;
    const dmgRoll = dice ? rollNotation(dice, serverRng) : null;
    if (dmgRoll) lines.push(`Hasar zarı ${dice} = ${dmgRoll.total} ${m.damageType}.`);
    for (const id of a.target_ids) {
      const t = combat!.combatants.find((x) => x.id === id && x.kind === "monster" && !x.isDefeated);
      if (!t) {
        lines.push(`Hedef ${id} geçersiz veya yere serilmiş; atlandı.`);
        continue;
      }
      const mdef = await monsterDef(ctx, t.refId);
      const save = resolveCheck({ modifier: monsterSaveModifier(mdef, m.save), dc, kind: "save" }, serverRng);
      await recordRoll(ctx, { actor: t.name, notation: `1d20${formatModifier(save.modifier)}`, rollType: "save", reason: `${def.name} — ${ABILITY_INFO[m.save].tr} kurtarması`, rolls: [{ die: 20, results: save.rolls, kept: [save.natural] }], modifier: save.modifier, total: save.total, natural: save.natural, targetDc: dc, success: save.success });
      let line = `${t.name}: kurtarma ${save.total} vs KS ${dc} → ${save.success ? "BAŞARILI" : "BAŞARISIZ"}`;
      if (dmgRoll) {
        const raw = save.success ? (def.level > 0 ? Math.floor(dmgRoll.total / 2) : 0) : dmgRoll.total;
        const d = damageMonster(mdef, t.hp, Math.max(0, raw), m.damageType);
        await db.combatant.update({ where: { id: t.id }, data: { hp: d.hp, isDefeated: d.defeated } });
        line += `; hasar ${d.applied}, CP ${d.hp}/${t.maxHp}${d.defeated ? " — YERE SERİLDİ" : ""}`;
        events.push({ kind: "combat", title: `${t.name}: ${save.success ? "kurtarmayı geçti" : "kurtarmada başarısız"}`, detail: `${d.applied} hasar · ${bucketText(d.hp, t.maxHp)}`, tone: save.success ? "neutral" : "good" });
      } else {
        events.push({ kind: "combat", title: `${t.name}: ${save.success ? "kurtarmayı geçti" : "kurtarmada başarısız"}`, tone: save.success ? "neutral" : "good" });
      }
      lines.push(line + ".");
    }
    if (!dmgRoll) lines.push("Başarısız olan hedeflere büyünün etkisini set_condition ile uygula ve anlat.");
  } else {
    lines.push("Mekanik çözüm gerektirmeyen etki; sonucu anlatımla yansıt.");
  }
  if (def.concentration) lines.push("Konsantrasyon gerektirir.");
  return ok(lines.join(" "), events);
}

async function startCombat(ctx: DmContext, a: DmToolInput<"start_combat">): Promise<ToolOutcome> {
  if (await activeCombat(ctx.sessionId)) reject("Zaten süren bir savaş var. Yeni canavarlar için önce end_combat kullan.");
  const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
  if (c.currentHp <= 0) reject("Oyuncu 0 CP'de; yeni savaş başlatılamaz.");
  const sheet = sheetFor(c);
  const lookup = await lookupFor(ctx, a.monsters.map((m) => m.key));
  const monsters = instantiateMonsters(a.monsters, lookup);
  const entries = [
    { id: "player", dexMod: sheet.initiative, mode: (a.player_advantage ?? "none") as AdvantageMode, name: c.name },
    ...monsters.map((m, i) => ({ id: `m${i}`, dexMod: monsterDexMod(m.def), mode: "none" as AdvantageMode, name: m.name })),
  ];
  const order = rollInitiativeOrder(entries, serverRng);
  const combat = await db.combatSession.create({
    data: {
      gameSessionId: ctx.sessionId,
      combatants: {
        create: order.map((o) => {
          if (o.id === "player") return { kind: "character", refId: c.id, name: c.name, side: "party", initiative: o.initiative, initiativeOrder: o.initiativeOrder, hp: c.currentHp, maxHp: c.maxHp, ac: sheet.armorClass };
          const m = monsters[parseInt(o.id.slice(1), 10)];
          return { kind: "monster", refId: m.key, name: m.name, side: "enemy", initiative: o.initiative, initiativeOrder: o.initiativeOrder, hp: m.def.hp, maxHp: m.def.hp, ac: m.def.ac };
        }),
      },
    },
    include: { combatants: { orderBy: { initiativeOrder: "asc" } } },
  });
  const playerInit = order.find((o) => o.id === "player")!;
  await recordRoll(ctx, { characterId: c.id, combatSessionId: combat.id, actor: c.name, notation: `1d20${formatModifier(sheet.initiative)}`, rollType: "initiative", reason: "İnisiyatif", rolls: [{ die: 20, results: [playerInit.natural], kept: [playerInit.natural] }], modifier: sheet.initiative, total: playerInit.initiative, natural: playerInit.natural });
  const lines = combat.combatants.map((x, i) => {
    if (x.kind === "character") return `${i + 1}. ${x.name} [oyuncu, id ${x.id}] inisiyatif ${x.initiative}, CP ${x.hp}/${x.maxHp}, ZS ${x.ac}`;
    const d = lookup[x.refId];
    return `${i + 1}. ${x.name} [id ${x.id}] inisiyatif ${x.initiative}, CP ${x.hp}, ZS ${x.ac}, saldırılar: ${d.actions.filter((y) => y.attack).map((y) => `${y.name} (+${y.attack!.bonus}, ${y.attack!.damage} ${y.attack!.damageType})`).join("; ")}`;
  });
  const first = combat.combatants[0];
  // Karşılaşılan canavarlar Bestiary'de "Kısmen biliniyor" olur.
  const seen = [...new Map(monsters.map((m) => [m.key, m.def])).values()];
  const codex = await revealCodex(ctx.sessionId, seen.map((d) => ({ kind: "monster" as const, id: d.key, name: d.name, level: "partial" as const })));
  return ok(`Savaş başladı (tur 1). İnisiyatif sırası:\n${lines.join("\n")}\nİlk sıra: ${first.name}${first.kind === "character" ? " (oyuncu — ne yapacağını sor)" : " — monster_attack ile davran, sonra next_turn"}.`, [
    { kind: "combat", title: "Savaş başladı!", detail: combat.combatants.map((x) => `${x.name} ${x.initiative}`).join(" · "), tone: "bad" },
    ...codexEvents(codex),
  ]);
}

async function monsterAttack(ctx: DmContext, a: DmToolInput<"monster_attack">): Promise<ToolOutcome> {
  const combat = await activeCombat(ctx.sessionId);
  if (!combat) reject("Aktif savaş yok.");
  const m = combat!.combatants.find((x) => x.id === a.combatant_id);
  if (!m || m.kind !== "monster") reject(`Geçersiz canavar kimliği: ${a.combatant_id}`);
  if (m!.isDefeated) reject(`${m!.name} yere serilmiş; saldıramaz.`);
  const active = activeCombatant(combat!.combatants, combat!.turnIndex);
  if (active?.id !== m!.id) reject(`Sıra ${active?.name ?? "?"} savaşçısında. Önce next_turn kullan.`);
  const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
  if (c.deathSaveFailures >= 3) reject("Oyuncu ölü.");
  const sheet = sheetFor(c);
  const def = await monsterDef(ctx, m!.refId);
  // 0 CP'deki hedefe 5 ft içinden isabet otomatik kritik (SRD: Bilinçsiz); burada avantaj olarak yansıtılır.
  const mode: AdvantageMode = c.currentHp === 0 ? "advantage" : a.advantage ?? "none";
  const r = resolveMonsterAttack(def, a.action, { ac: sheet.armorClass, resistances: sheet.resistances }, mode, serverRng);
  await recordRoll(ctx, { combatSessionId: combat!.id, actor: m!.name, notation: `1d20+${def.actions.find((x) => x.name === r.action)!.attack!.bonus}`, rollType: "attack", reason: `${r.action} → ${c.name}`, advantage: mode, rolls: [{ die: 20, results: r.attack.rolls, kept: [r.attack.natural] }], modifier: r.attack.attackTotal - r.attack.natural, total: r.attack.attackTotal, natural: r.attack.natural, targetDc: sheet.armorClass, success: r.attack.hit });
  if (!r.attack.hit) {
    return ok(`${m!.name} ${r.action}${advLabel(mode)}: ${r.attack.attackTotal} vs ZS ${sheet.armorClass} → ISKA.`, [
      { kind: "combat", title: `${m!.name} — ${r.action}: Iska`, detail: `Saldırı ${r.attack.attackTotal} · ZS ${sheet.armorClass}`, tone: "good" },
    ]);
  }
  const critical = r.attack.critical || c.currentHp === 0;
  const hurt = await hurtPlayer(c, r.damage, r.damageType, critical);
  return ok(
    `${m!.name} ${r.action}${advLabel(mode)}: ${r.attack.attackTotal} vs ZS ${sheet.armorClass} → İSABET${r.attack.critical ? " (KRİTİK)" : ""}. Hasar ${r.attack.damageNotation} = ${r.attack.damage} ${r.damageType}; uygulanan ${hurt.applied}${hurt.modifiedBy ? ` (${hurt.modifiedBy})` : ""}. Oyuncu CP ${hurt.state.currentHp}/${c.maxHp}. ${hurt.events.join(" ")}`,
    [{ kind: "damage", title: `${m!.name} — ${r.action}: ${hurt.applied} hasar${r.attack.critical ? " (kritik!)" : ""}`, detail: `Saldırı ${r.attack.attackTotal} · ZS ${sheet.armorClass}${hurt.events.length ? ` · ${hurt.events.join(" ")}` : ""}`, tone: "bad" }],
  );
}

async function nextTurn(ctx: DmContext): Promise<ToolOutcome> {
  const combat = await activeCombat(ctx.sessionId);
  if (!combat) reject("Aktif savaş yok.");
  const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
  // Oyuncunun güncel CP'sini savaşçı kaydına yansıt (oyuncu 0 CP'de olsa da sırası gelir: ölüm kurtarması).
  const pc = combat!.combatants.find((x) => x.kind === "character");
  if (pc) await db.combatant.update({ where: { id: pc.id }, data: { hp: c.currentHp } });
  const t = advanceTurn(combat!.combatants.map((x) => ({ ...x, isDefeated: x.kind === "character" ? c.deathSaveFailures >= 3 : x.isDefeated })), combat!.turnIndex, combat!.round);
  await db.combatSession.update({ where: { id: combat!.id }, data: { turnIndex: t.turnIndex, round: t.round } });
  const who = combat!.combatants.find((x) => x.id === t.activeId)!;
  const enemiesLeft = combat!.combatants.filter((x) => x.kind === "monster" && !x.isDefeated).length;
  let hint: string;
  if (who.kind === "character") hint = c.currentHp === 0 ? "Oyuncu 0 CP'de: request_roll(kind=death) iste." : "Oyuncunun sırası: ne yapacağını sor ve bekle.";
  else hint = "Canavarın sırası: monster_attack ile davran (veya anlatımla kaç/saklan), sonra next_turn.";
  return ok(`Tur ${t.round}, sıra: ${who.name} (id ${who.id}). Ayakta düşman: ${enemiesLeft}. ${hint}`, [
    ...(t.round !== combat!.round ? [{ kind: "combat" as const, title: `Tur ${t.round}`, tone: "neutral" as const }] : []),
  ]);
}

async function endCombat(ctx: DmContext, a: DmToolInput<"end_combat">): Promise<ToolOutcome> {
  const combat = await activeCombat(ctx.sessionId);
  if (!combat) reject("Aktif savaş yok.");
  await db.combatSession.update({ where: { id: combat!.id }, data: { status: "ended" } });
  const labels = { victory: "Zafer", fled: "Kaçış", truce: "Ateşkes", defeat: "Yenilgi" };
  const events: PublicEvent[] = [{ kind: "combat", title: `Savaş bitti: ${labels[a.outcome]}`, tone: a.outcome === "victory" ? "good" : a.outcome === "defeat" ? "bad" : "neutral" }];
  let text = `Savaş bitti (${labels[a.outcome]}).`;
  if (a.outcome === "victory") {
    const defeated = combat!.combatants.filter((x) => x.kind === "monster" && x.isDefeated);
    const lookup = await lookupFor(ctx, defeated.map((x) => x.refId));
    const xp = encounterXp(defeated, lookup);
    // Yenilen canavarlar Bestiary'de tamamen açılır.
    const kinds = [...new Set(defeated.map((x) => x.refId))].filter((k) => lookup[k]);
    const codex = await revealCodex(ctx.sessionId, kinds.map((k) => ({ kind: "monster" as const, id: k, name: lookup[k].name, level: "discovered" as const })));
    events.push(...codexEvents(codex));
    if (xp > 0) {
      const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
      const g = await grantXp(c, xp, `${defeated.length} düşman yenildi`);
      text += ` ${g.content}`;
      events.push(...(g.events ?? []));
    }
  }
  return ok(text, events);
}

async function setCondition(ctx: DmContext, a: DmToolInput<"set_condition">): Promise<ToolOutcome> {
  const label = CONDITIONS[a.condition as keyof typeof CONDITIONS];
  const name = typeof label === "object" && label && "tr" in label ? (label as { tr: string }).tr : a.condition;
  if (a.target === "player") {
    const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
    if (a.active) await db.characterCondition.upsert({ where: { characterId_condition: { characterId: c.id, condition: a.condition } }, update: {}, create: { characterId: c.id, condition: a.condition, source: "DM" } });
    else await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: a.condition } });
    return ok(`Oyuncu: ${a.condition} ${a.active ? "eklendi" : "kaldırıldı"}.`, [{ kind: "condition", title: `${name} ${a.active ? "durumuna girdin" : "durumun sona erdi"}`, tone: a.active ? "bad" : "good" }]);
  }
  const combat = await activeCombat(ctx.sessionId);
  const t = combat?.combatants.find((x) => x.id === a.target);
  if (!t) reject(`Hedef bulunamadı: ${a.target}. 'player' veya aktif savaşçı kimliği kullan.`);
  const def = t!.kind === "monster" ? await monsterDef(ctx, t!.refId) : undefined;
  if (a.active && def?.conditionImmunities?.includes(a.condition)) reject(`${t!.name} ${a.condition} durumuna bağışık.`);
  const set = new Set(conditionsOf(t!.conditions));
  if (a.active) set.add(a.condition);
  else set.delete(a.condition);
  await db.combatant.update({ where: { id: t!.id }, data: { conditions: [...set] } });
  return ok(`${t!.name}: ${a.condition} ${a.active ? "eklendi" : "kaldırıldı"}.`, [{ kind: "condition", title: `${t!.name}: ${name} ${a.active ? "" : "sona erdi"}`.trim(), tone: "neutral" }]);
}

async function rest(ctx: DmContext, a: DmToolInput<"rest">): Promise<ToolOutcome> {
  if (await activeCombat(ctx.sessionId)) reject("Savaş sürerken dinlenilemez.");
  const c = await getOwnedCharacter(ctx.characterId, ctx.userId);
  if (a.kind === "long") {
    const r = longRest(healthOf(c), c.level, c.hitDiceSpent, c.exhaustion);
    await db.$transaction([
      db.character.update({ where: { id: c.id }, data: { ...hpData(r.state), hitDiceSpent: 0, exhaustion: r.exhaustion, heroicInspiration: c.speciesKey === "human" ? true : c.heroicInspiration } }),
      db.characterFeature.updateMany({ where: { characterId: c.id }, data: { usesSpent: 0 } }),
      db.characterSpellSlot.updateMany({ where: { characterId: c.id }, data: { used: 0 } }),
      db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } }),
    ]);
    return ok(`Uzun dinlenme: CP ${r.state.currentHp}/${c.maxHp}, yuvalar ve özellikler yenilendi.`, [{ kind: "rest", title: "Uzun dinlenme", detail: "CP, büyü yuvaları ve özellikler yenilendi", tone: "good" }]);
  }
  await db.characterFeature.updateMany({ where: { characterId: c.id, recharge: "short" }, data: { usesSpent: 0 } });
  await db.characterSpellSlot.updateMany({ where: { characterId: c.id, isPact: true }, data: { used: 0 } });
  const cls = CLASSES[c.classes[0]?.classKey ?? ""];
  return ok(`Kısa dinlenme: kısa dinlenme özellikleri yenilendi. Oyuncunun ${c.level - c.hitDiceSpent} Hit Die'ı (d${cls?.hitDie ?? 8}) var; karakter sayfasından harcayabilir.`, [
    { kind: "rest", title: "Kısa dinlenme", detail: "Hit Die harcamak için karakter sayfanı kullan", tone: "good" },
  ]);
}

async function remember(ctx: DmContext, a: DmToolInput<"remember">): Promise<ToolOutcome> {
  await db.memoryRecord.create({ data: { gameSessionId: ctx.sessionId, kind: a.kind, content: a.content, importance: a.importance } });
  const events: PublicEvent[] = [];
  if (a.journal && a.kind !== "secret") {
    const session = await db.gameSession.findUnique({ where: { id: ctx.sessionId }, select: { scene: true, inGameTime: true } });
    const scene = (session?.scene ?? null) as { location?: string } | null;
    await db.journalEntry.create({
      data: { characterId: ctx.characterId, gameSessionId: ctx.sessionId, kind: "auto", category: a.journal.category, title: a.journal.title, content: a.journal.content, locationName: scene?.location ?? null, inGameDate: session?.inGameTime ?? null },
    });
    events.push({ kind: "journal", title: `Günlüğe yazıldı: ${a.journal.title}`, tone: "neutral" });
  }
  return ok(a.kind === "secret" ? "Gizli bilgi kaydedildi (oyuncuya gösterilmez)." : `Hafızaya kaydedildi${a.journal ? " ve günlüğe yazıldı" : ""}.`, events);
}
