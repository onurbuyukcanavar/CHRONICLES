import { NextResponse } from "next/server";
import { z } from "zod";
import { ABILITIES, CONDITIONS, SKILL_KEYS, type Skill } from "@/content/srd/core";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import { applyDamage, grantTempHp, heal, longRest, rollDeathSave, spendHitDice, type HealthState } from "@/engine/health";
import { planLevelUp } from "@/engine/progression";
import { resolveUses } from "@/engine/character";
import { maxSpellLevel } from "@/engine/spellcasting";
import { abilityModifier, levelForXp } from "@/engine/rules";
import { scoresFromSnapshot } from "@/engine/sheet";
import { ApiError, parseBody, withUser } from "@/server/api";
import { audit, getOwnedCharacter, toSnapshot, type FullCharacter } from "@/server/characters";
import { serverRng } from "@/server/crypto";
import { db } from "@/server/db";

const id = z.string().min(1).max(40);
const amount = z.number().int().min(0).max(9999);

const actionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("damage"), amount, damageType: z.string().max(20).optional(), critical: z.boolean().optional() }),
  z.object({ type: z.literal("heal"), amount }),
  z.object({ type: z.literal("tempHp"), amount }),
  z.object({ type: z.literal("deathSave") }),
  z.object({ type: z.literal("shortRest"), hitDice: z.number().int().min(0).max(20) }),
  z.object({ type: z.literal("longRest") }),
  z.object({ type: z.literal("slot"), slotId: id, delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ type: z.literal("feature"), featureId: id, delta: z.union([z.literal(1), z.literal(-1)]) }),
  z.object({ type: z.literal("condition"), condition: z.string().max(30), active: z.boolean() }),
  z.object({ type: z.literal("exhaustion"), level: z.number().int().min(0).max(6) }),
  z.object({ type: z.literal("inspiration"), value: z.boolean() }),
  z.object({ type: z.literal("xp"), amount: z.number().int().min(-100000).max(400000) }),
  z.object({ type: z.literal("levelUp"), subclassKey: z.string().max(40).optional(), asi: z.partialRecord(z.enum(ABILITIES), z.number().int().min(1).max(2)).optional(),
    expertise: z.array(z.enum(SKILL_KEYS as [Skill, ...Skill[]])).max(4).optional(), languages: z.array(z.string().max(30)).max(4).optional() }),
  z.object({ type: z.literal("equip"), inventoryId: id, equipped: z.boolean() }),
  z.object({ type: z.literal("attune"), inventoryId: id, attuned: z.boolean() }),
  z.object({ type: z.literal("addItem"), itemId: id, quantity: z.number().int().min(1).max(999) }),
  z.object({ type: z.literal("removeItem"), inventoryId: id, quantity: z.number().int().min(1).max(999) }),
  z.object({ type: z.literal("coins"), cp: z.number().int().default(0), sp: z.number().int().default(0), ep: z.number().int().default(0), gp: z.number().int().default(0), pp: z.number().int().default(0) }),
  z.object({ type: z.literal("prepareSpell"), spellId: id, prepared: z.boolean() }),
  z.object({ type: z.literal("addToSpellbook"), spellId: id }),
]);

type Action = z.infer<typeof actionSchema>;

function health(c: FullCharacter): HealthState {
  return {
    currentHp: c.currentHp, maxHp: c.maxHp, tempHp: c.tempHp, deathSaveSuccesses: c.deathSaveSuccesses,
    deathSaveFailures: c.deathSaveFailures, isDead: c.deathSaveFailures >= 3, isStable: false,
  };
}
const hpData = (s: HealthState) => ({ currentHp: s.currentHp, tempHp: s.tempHp, deathSaveSuccesses: s.deathSaveSuccesses, deathSaveFailures: s.deathSaveFailures });

export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id: characterId } = await params;
  const action = await parseBody(req, actionSchema);
  const c = await getOwnedCharacter(characterId, user.id);
  const result = await run(action, c, user);
  await audit(user.id, `character.${action.type}`, c.id, { ...action, result: result.message });
  return NextResponse.json(result);
});

async function run(a: Action, c: FullCharacter, user: { id: string; displayName: string }): Promise<{ message: string; events?: string[]; roll?: unknown }> {
  const cls = CLASSES[c.classes[0]?.classKey ?? ""];
  const scores = scoresFromSnapshot(toSnapshot(c));
  const conMod = abilityModifier(scores.con);

  switch (a.type) {
    case "damage": {
      const species = SPECIES[c.speciesKey];
      const opt = species?.options?.choices.find((o) => o.key === c.speciesOption);
      const resistances = [...(species?.resistances ?? []), ...(opt?.resistance ? [opt.resistance] : [])];
      const r = applyDamage(health(c), a.amount, { type: a.damageType, critical: a.critical, resistances });
      await db.character.update({ where: { id: c.id }, data: hpData(r.state) });
      if (r.state.currentHp === 0 && !r.state.isDead)
        await db.characterCondition.upsert({ where: { characterId_condition: { characterId: c.id, condition: "unconscious" } }, update: {}, create: { characterId: c.id, condition: "unconscious", source: "0 CP" } });
      return { message: `${r.applied} hasar uygulandı${r.absorbedByTemp ? ` (${r.absorbedByTemp} geçici CP emdi)` : ""}${r.modifiedBy === "resistance" ? " — direnç" : ""}`, events: r.events };
    }
    case "heal": {
      const s = heal(health(c), a.amount);
      await db.character.update({ where: { id: c.id }, data: hpData(s) });
      if (s.currentHp > 0) await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } });
      return { message: `${s.currentHp - c.currentHp} CP iyileşti` };
    }
    case "tempHp": {
      const s = grantTempHp(health(c), a.amount);
      await db.character.update({ where: { id: c.id }, data: { tempHp: s.tempHp } });
      return { message: `Geçici CP: ${s.tempHp}` };
    }
    case "deathSave": {
      let r;
      try {
        r = rollDeathSave(health(c), serverRng);
      } catch (e) {
        throw new ApiError(400, (e as Error).message);
      }
      await db.character.update({ where: { id: c.id }, data: hpData(r.state) });
      if (r.state.currentHp > 0) await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } });
      const roll = await db.diceRoll.create({
        data: { userId: user.id, characterId: c.id, actor: c.name, notation: "1d20", rollType: "death", reason: "Ölüm kurtarması", rolls: [{ die: 20, results: [r.roll], kept: [r.roll] }], total: r.roll, natural: r.roll, targetDc: 10, success: r.roll >= 10 },
      });
      const labels = { success: "Başarı", failure: "Başarısızlık", "double-failure": "Doğal 1 — iki başarısızlık", revived: "Doğal 20 — 1 CP ile ayağa kalktı!", stable: "Üç başarı — dengelendi", dead: "Karakter öldü" };
      return { message: `${r.roll}: ${labels[r.outcome]}`, roll };
    }
    case "shortRest": {
      let healed = 0;
      let spent = 0;
      let rolls: number[] = [];
      const available = c.level - c.hitDiceSpent;
      if (a.hitDice > 0) {
        if (available < 1) throw new ApiError(400, "Harcanacak Hit Die kalmadı");
        const r = spendHitDice(health(c), { count: a.hitDice, hitDie: cls?.hitDie ?? 8, conMod, available }, serverRng);
        healed = r.healed;
        spent = r.spent;
        rolls = r.rolls;
        await db.diceRoll.create({
          data: { userId: user.id, characterId: c.id, actor: c.name, notation: `${spent}d${cls?.hitDie ?? 8}`, rollType: "hitdie", reason: "Kısa dinlenme", rolls: [{ die: cls?.hitDie ?? 8, results: rolls, kept: rolls }], modifier: conMod * spent, total: healed },
        });
        await db.character.update({ where: { id: c.id }, data: { ...hpData(r.state), hitDiceSpent: c.hitDiceSpent + spent } });
      }
      await db.characterFeature.updateMany({ where: { characterId: c.id, recharge: "short" }, data: { usesSpent: 0 } });
      await db.characterSpellSlot.updateMany({ where: { characterId: c.id, isPact: true }, data: { used: 0 } });
      return { message: `Kısa dinlenme tamamlandı${spent ? `: ${spent} Hit Die → ${healed} CP` : ""}` };
    }
    case "longRest": {
      const r = longRest(health(c), c.level, c.hitDiceSpent, c.exhaustion);
      await db.$transaction([
        db.character.update({ where: { id: c.id }, data: { ...hpData(r.state), hitDiceSpent: 0, exhaustion: r.exhaustion, heroicInspiration: c.speciesKey === "human" ? true : c.heroicInspiration } }),
        db.characterFeature.updateMany({ where: { characterId: c.id }, data: { usesSpent: 0 } }),
        db.characterSpellSlot.updateMany({ where: { characterId: c.id }, data: { used: 0 } }),
        db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } }),
      ]);
      return { message: "Uzun dinlenme tamamlandı: CP, Hit Die, yuvalar ve özellikler yenilendi" };
    }
    case "slot": {
      const slot = c.spellSlots.find((s) => s.id === a.slotId);
      if (!slot) throw new ApiError(404, "Yuva bulunamadı");
      const used = slot.used + a.delta;
      if (used < 0 || used > slot.max) throw new ApiError(400, a.delta > 0 ? "Bu seviyede boş yuva kalmadı" : "Yuva zaten dolu");
      await db.characterSpellSlot.update({ where: { id: slot.id }, data: { used } });
      return { message: a.delta > 0 ? `${slot.slotLevel}. seviye yuva harcandı` : `${slot.slotLevel}. seviye yuva geri kazanıldı` };
    }
    case "feature": {
      const f = c.features.find((x) => x.id === a.featureId);
      if (!f || f.usesMax == null) throw new ApiError(404, "Kullanımlı özellik bulunamadı");
      const spent = f.usesSpent + a.delta;
      if (spent < 0 || spent > f.usesMax) throw new ApiError(400, a.delta > 0 ? `${f.name}: kullanım hakkı kalmadı` : "Zaten dolu");
      await db.characterFeature.update({ where: { id: f.id }, data: { usesSpent: spent } });
      return { message: `${f.name}: ${f.usesMax - spent}/${f.usesMax}` };
    }
    case "condition": {
      if (!(a.condition in CONDITIONS)) throw new ApiError(400, "Bilinmeyen durum");
      if (a.active) await db.characterCondition.upsert({ where: { characterId_condition: { characterId: c.id, condition: a.condition } }, update: {}, create: { characterId: c.id, condition: a.condition } });
      else await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: a.condition } });
      return { message: "Durum güncellendi" };
    }
    case "exhaustion": {
      await db.character.update({ where: { id: c.id }, data: { exhaustion: a.level } });
      return { message: a.level >= 6 ? "Bitkinlik 6: karakter öldü" : `Bitkinlik seviyesi ${a.level}` };
    }
    case "inspiration": {
      await db.character.update({ where: { id: c.id }, data: { heroicInspiration: a.value } });
      return { message: a.value ? "Kahramanca İlham kazanıldı" : "Kahramanca İlham kullanıldı" };
    }
    case "xp": {
      const xp = Math.max(0, c.xp + a.amount);
      await db.character.update({ where: { id: c.id }, data: { xp } });
      const canLevel = levelForXp(xp) > c.level;
      return { message: `XP: ${xp}${canLevel ? " — seviye atlayabilirsin!" : ""}` };
    }
    case "levelUp":
      return levelUp(a, c, scores);
    case "equip": {
      const inv = c.inventory.find((i) => i.id === a.inventoryId);
      if (!inv?.item) throw new ApiError(404, "Eşya bulunamadı");
      const cat = inv.item.category;
      if (!["weapon", "armor", "shield", "magic"].includes(cat)) throw new ApiError(400, "Bu eşya kuşanılamaz");
      await db.$transaction(async (tx) => {
        if (a.equipped && (cat === "armor" || cat === "shield")) {
          // Aynı anda tek zırh ve tek kalkan
          const others = c.inventory.filter((i) => i.id !== inv.id && i.equipped && i.item?.category === cat).map((i) => i.id);
          if (others.length) await tx.characterItem.updateMany({ where: { id: { in: others } }, data: { equipped: false } });
        }
        await tx.characterItem.update({ where: { id: inv.id }, data: { equipped: a.equipped } });
      });
      return { message: `${inv.item.name} ${a.equipped ? "kuşanıldı" : "çıkarıldı"}` };
    }
    case "attune": {
      const inv = c.inventory.find((i) => i.id === a.inventoryId);
      if (!inv?.item?.requiresAttunement) throw new ApiError(400, "Bu eşya bağlanma gerektirmiyor");
      if (a.attuned && c.inventory.filter((i) => i.attuned).length >= 3) throw new ApiError(400, "En fazla 3 eşyaya bağlanabilirsin");
      await db.characterItem.update({ where: { id: inv.id }, data: { attuned: a.attuned } });
      return { message: `${inv.item.name} ${a.attuned ? "ile bağ kuruldu" : "bağı koparıldı"}` };
    }
    case "addItem": {
      const item = await db.item.findFirst({ where: { id: a.itemId, OR: [{ ownerId: null }, { ownerId: user.id }] } });
      if (!item) throw new ApiError(404, "Eşya bulunamadı");
      const existing = c.inventory.find((i) => i.itemId === item.id && !i.equipped);
      if (existing && ["ammunition", "gear", "potion"].includes(item.category))
        await db.characterItem.update({ where: { id: existing.id }, data: { quantity: existing.quantity + a.quantity } });
      else await db.characterItem.create({ data: { characterId: c.id, itemId: item.id, quantity: a.quantity } });
      return { message: `${a.quantity} × ${item.name} envantere eklendi` };
    }
    case "removeItem": {
      const inv = c.inventory.find((i) => i.id === a.inventoryId);
      if (!inv) throw new ApiError(404, "Eşya bulunamadı");
      if (a.quantity >= inv.quantity) await db.characterItem.delete({ where: { id: inv.id } });
      else await db.characterItem.update({ where: { id: inv.id }, data: { quantity: inv.quantity - a.quantity } });
      return { message: `${Math.min(a.quantity, inv.quantity)} × ${inv.item?.name ?? inv.customName} çıkarıldı` };
    }
    case "coins": {
      const next = { cp: c.cp + a.cp, sp: c.sp + a.sp, ep: c.ep + a.ep, gp: c.gp + a.gp, pp: c.pp + a.pp };
      if (Object.values(next).some((v) => v < 0)) throw new ApiError(400, "Yetersiz para");
      await db.character.update({ where: { id: c.id }, data: next });
      return { message: "Kese güncellendi" };
    }
    case "prepareSpell":
      return prepareSpell(a, c, scores);
    case "addToSpellbook": {
      if (cls?.key !== "wizard") throw new ApiError(400, "Yalnızca büyücülerin büyü kitabı vardır");
      const spell = await db.spell.findUnique({ where: { id: a.spellId } });
      if (!spell || spell.level < 1) throw new ApiError(404, "Büyü bulunamadı");
      const classes = spell.classes as string[];
      if (!classes.includes("wizard") || spell.level > maxSpellLevel("full", c.level)) throw new ApiError(400, "Bu büyü kitabına yazılamaz");
      const bookSize = c.spells.filter((s) => s.inSpellbook).length;
      const limit = 6 + 2 * (c.level - 1);
      if (bookSize >= limit) throw new ApiError(400, `Seviye atlarken kazanılan büyü sınırına ulaşıldı (${limit}). Diğer büyüleri parşömenlerden kopyalayarak ekleyebilirsin (Phase 2).`);
      await db.characterSpell.upsert({
        where: { characterId_spellId_classKey: { characterId: c.id, spellId: spell.id, classKey: "wizard" } },
        update: { inSpellbook: true },
        create: { characterId: c.id, spellId: spell.id, classKey: "wizard", inSpellbook: true, prepared: false },
      });
      return { message: `${spell.name} büyü kitabına yazıldı` };
    }
  }
}

async function prepareSpell(a: Extract<Action, { type: "prepareSpell" }>, c: FullCharacter, scores: Record<string, number>) {
  const cls = CLASSES[c.classes[0]?.classKey ?? ""];
  if (!cls || cls.casterType === "none") throw new ApiError(400, "Bu sınıf büyü kullanmaz");
  const spell = await db.spell.findUnique({ where: { id: a.spellId } });
  if (!spell) throw new ApiError(404, "Büyü bulunamadı");
  if (!(spell.classes as string[]).includes(cls.key)) throw new ApiError(400, `${spell.name} ${cls.name} listesinde değil`);
  if (spell.level > maxSpellLevel(cls.casterType, c.level)) throw new ApiError(400, "Bu seviyedeki büyüleri henüz kullanamazsın");
  const existing = c.spells.find((s) => s.spellId === spell.id && s.classKey === cls.key);
  if (existing?.alwaysPrepared && !a.prepared) throw new ApiError(400, "Bu büyü her zaman hazırdır");

  if (spell.level === 0) {
    const limit = cls.cantripsKnown?.[c.level - 1] ?? 0;
    const count = c.spells.filter((s) => s.classKey === cls.key && s.spell.level === 0).length;
    if (a.prepared) {
      if (existing) return { message: "Zaten biliniyor" };
      if (count >= limit) throw new ApiError(400, `Cantrip sınırı: ${limit}`);
      await db.characterSpell.create({ data: { characterId: c.id, spellId: spell.id, classKey: cls.key, prepared: true, alwaysPrepared: true } });
      return { message: `${spell.name} öğrenildi` };
    }
    throw new ApiError(400, "Cantripler yalnızca seviye atlarken değiştirilebilir");
  }

  const limit = cls.preparedSpells?.[c.level - 1] ?? 0;
  const prepared = c.spells.filter((s) => s.classKey === cls.key && s.prepared && !s.alwaysPrepared && s.spell.level > 0).length;
  if (a.prepared && !existing?.prepared && prepared >= limit) throw new ApiError(400, `Hazırlanan büyü sınırı: ${limit}`);

  if (cls.key === "wizard") {
    if (!existing?.inSpellbook) throw new ApiError(400, "Büyücüler yalnızca büyü kitaplarındaki büyüleri hazırlayabilir");
    await db.characterSpell.update({ where: { id: existing.id }, data: { prepared: a.prepared } });
  } else if (a.prepared) {
    await db.characterSpell.upsert({
      where: { characterId_spellId_classKey: { characterId: c.id, spellId: spell.id, classKey: cls.key } },
      update: { prepared: true },
      create: { characterId: c.id, spellId: spell.id, classKey: cls.key, prepared: true },
    });
  } else if (existing) {
    await db.characterSpell.delete({ where: { id: existing.id } });
  }
  void scores;
  return { message: `${spell.name} ${a.prepared ? "hazırlandı" : "hazırlıktan çıkarıldı"}` };
}

async function levelUp(a: Extract<Action, { type: "levelUp" }>, c: FullCharacter, scores: ReturnType<typeof scoresFromSnapshot>) {
  const primary = c.classes[0];
  if (!primary) throw new ApiError(400, "Karakterin sınıfı yok");
  const subclassKey = primary.subclassKey ?? a.subclassKey ?? null;
  const skillProfs = c.proficiencies.filter((p) => p.type === "skill");
  const plan = planLevelUp({
    classKey: primary.classKey, currentLevel: c.level, xp: c.xp, speciesKey: c.speciesKey, scores, subclassKey, asi: a.asi,
    proficientSkills: skillProfs.map((p) => p.key as Skill),
    expertSkills: skillProfs.filter((p) => p.expertise).map((p) => p.key as Skill),
    knownLanguages: c.proficiencies.filter((p) => p.type === "language").map((p) => p.key),
    expertise: a.expertise, languages: a.languages,
  });
  if (plan.errors.length) throw new ApiError(422, "Seviye atlanamıyor", plan.errors);
  const cls = CLASSES[primary.classKey];
  const newScores = { ...scores };
  for (const [ab, v] of Object.entries(plan.asiApplied)) newScores[ab as keyof typeof newScores] += v ?? 0;

  await db.$transaction(async (tx) => {
    await tx.character.update({
      where: { id: c.id },
      data: { level: plan.newLevel, maxHp: c.maxHp + plan.hpGain, currentHp: c.currentHp + plan.hpGain },
    });
    await tx.characterClass.update({ where: { id: primary.id }, data: { level: plan.newLevel, subclassKey } });
    if (a.expertise?.length) {
      await tx.characterProficiency.updateMany({ where: { characterId: c.id, type: "skill", key: { in: a.expertise } }, data: { expertise: true } });
    }
    for (const l of a.languages ?? []) {
      await tx.characterProficiency.create({ data: { characterId: c.id, type: "language", key: l, source: `class:${primary.classKey}` } });
    }
    for (const [ab, v] of Object.entries(plan.asiApplied)) {
      await tx.characterAbility.update({ where: { characterId_ability: { characterId: c.id, ability: ab } }, data: { bonus: { increment: v ?? 0 } } });
    }
    for (const f of plan.newFeatures) {
      await tx.characterFeature.upsert({
        where: { characterId_sourceType_featureKey: { characterId: c.id, sourceType: f.sourceType, featureKey: f.featureKey } },
        update: { usesMax: f.usesMax, description: f.description },
        create: { characterId: c.id, ...f },
      });
    }
    // Kullanım sayıları seviyeyle değişen mevcut özellikleri güncelle
    for (const f of c.features.filter((f) => f.sourceType === "class")) {
      const def = cls.features.find((d) => d.key === f.featureKey);
      const usesMax = def ? resolveUses(def.uses, plan.newLevel, newScores) : null;
      if (def && usesMax !== f.usesMax) await tx.characterFeature.update({ where: { id: f.id }, data: { usesMax } });
    }
    for (const s of plan.spellSlots) {
      await tx.characterSpellSlot.upsert({
        where: { characterId_slotLevel_isPact: { characterId: c.id, slotLevel: s.slotLevel, isPact: s.isPact } },
        update: { max: s.max },
        create: { characterId: c.id, ...s, used: 0 },
      });
    }
    // Anlaşma büyüsü yuva seviyesi yükselince eski seviye kaldırılır
    if (cls.casterType === "pact") {
      await tx.characterSpellSlot.deleteMany({ where: { characterId: c.id, isPact: true, slotLevel: { notIn: plan.spellSlots.map((s) => s.slotLevel) } } });
    }
  });
  return { message: `${plan.newLevel}. seviyeye ulaşıldı! +${plan.hpGain} CP`, events: plan.newFeatures.map((f) => `Yeni özellik: ${f.name}`) };
}
