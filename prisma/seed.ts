// SRD 5.2 içerik paketini ve temel ses profillerini yükler. Tekrar çalıştırılabilir (upsert).
import { PrismaClient } from "@prisma/client";
import { ARMOR, GEAR, WEAPONS } from "../src/content/srd/equipment";
import { SPELLS } from "../src/content/srd/spells";
import { MONSTERS } from "../src/content/srd/monsters";

const db = new PrismaClient();

const ATTRIBUTION =
  "This work includes material from the System Reference Document 5.2 (\"SRD 5.2\") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.";

async function main() {
  const pack = await db.contentPack.upsert({
    where: { key: "srd-5.2" },
    update: { attribution: ATTRIBUTION },
    create: { key: "srd-5.2", name: "System Reference Document 5.2", version: "5.2", license: "CC-BY-4.0", attribution: ATTRIBUTION },
  });

  for (const w of WEAPONS) {
    const data = {
      packId: pack.id, name: w.name, nameEn: w.nameEn, category: "weapon", subcategory: `${w.category}-${w.range}`,
      costCp: w.costCp, weightLb: w.weight, damageDice: w.damage, damageType: w.damageType, versatileDice: w.versatile ?? null,
      weaponCategory: w.category, rangeType: w.range, rangeNormal: w.normalRange ?? null, rangeLong: w.longRange ?? null,
      properties: w.properties, mastery: w.mastery,
    };
    await db.item.upsert({ where: { key: w.key }, update: data, create: { key: w.key, ...data } });
  }
  for (const a of ARMOR) {
    const data = {
      packId: pack.id, name: a.name, nameEn: a.nameEn, category: a.category === "shield" ? "shield" : "armor", subcategory: a.category,
      costCp: a.costCp, weightLb: a.weight, armorCategory: a.category, baseAc: a.baseAc, dexCap: a.dexCap,
      strengthReq: a.strengthReq ?? null, stealthDisadvantage: a.stealthDisadvantage,
    };
    await db.item.upsert({ where: { key: a.key }, update: data, create: { key: a.key, ...data } });
  }
  for (const g of GEAR) {
    const data = {
      packId: pack.id, name: g.name, nameEn: g.nameEn, category: g.category, costCp: g.costCp, weightLb: g.weight,
      description: g.description ?? null, rarity: g.rarity ?? "common", requiresAttunement: g.requiresAttunement ?? false,
      effects: (g.effects ?? undefined) as object | undefined,
    };
    await db.item.upsert({ where: { key: g.key }, update: data, create: { key: g.key, ...data } });
  }
  for (const s of SPELLS) {
    const data = {
      packId: pack.id, name: s.name, nameEn: s.nameEn, level: s.level, school: s.school, castingTime: s.castingTime,
      range: s.range, components: s.components, material: s.material ?? null, duration: s.duration,
      concentration: !!s.concentration, ritual: !!s.ritual, description: s.description, higherLevels: s.higherLevels ?? null,
      classes: s.classes, mechanics: (s.mechanics ?? undefined) as object | undefined,
    };
    await db.spell.upsert({ where: { key: s.key }, update: data, create: { key: s.key, ...data } });
  }
  for (const m of MONSTERS) {
    const data = {
      packId: pack.id, name: m.name, nameEn: m.nameEn, type: m.type, size: m.size, alignment: m.alignment, ac: m.ac, hp: m.hp,
      hitDice: m.hitDice, speed: m.speed, str: m.str, dex: m.dex, con: m.con, int: m.int, wis: m.wis, cha: m.cha,
      skills: m.skills ?? undefined, vulnerabilities: m.vulnerabilities ?? undefined, immunities: m.immunities ?? undefined,
      conditionImmunities: m.conditionImmunities ?? undefined, senses: m.senses, languages: m.languages, cr: m.cr, xp: m.xp,
      traits: m.traits ?? undefined, actions: m.actions, bonusActions: m.bonusActions ?? undefined,
      description: m.description, habitat: m.habitat, behavior: m.behavior,
    };
    await db.monster.upsert({ where: { key: m.key }, update: data, create: { key: m.key, ...data } });
  }

  const profiles = [
    { key: "tavern", name: "Hanın Uğultusu", layers: [{ kind: "crowd", volume: 0.5 }, { kind: "fireplace", volume: 0.4 }], music: "tavern-lute" },
    { key: "forest-day", name: "Gündüz Ormanı", layers: [{ kind: "birds", volume: 0.6 }, { kind: "wind", volume: 0.3 }] },
    { key: "rain-night", name: "Yağmurlu Gece", layers: [{ kind: "rain", volume: 0.7 }, { kind: "wind", volume: 0.4 }] },
    { key: "cave", name: "Mağara Yankısı", layers: [{ kind: "cave-drip", volume: 0.5 }, { kind: "low-drone", volume: 0.3 }] },
    { key: "harbor", name: "Liman", layers: [{ kind: "waves", volume: 0.6 }, { kind: "gulls", volume: 0.3 }, { kind: "crowd", volume: 0.2 }] },
    { key: "battle", name: "Savaş", layers: [{ kind: "battle", volume: 0.7 }], music: "tension-drums" },
  ];
  for (const p of profiles) {
    await db.audioProfile.upsert({ where: { key: p.key }, update: { name: p.name, layers: p.layers, music: p.music ?? null }, create: { ...p, music: p.music ?? null } });
  }

  const counts = await Promise.all([db.item.count(), db.spell.count(), db.monster.count()]);
  console.log(`SRD yüklendi — eşya: ${counts[0]}, büyü: ${counts[1]}, canavar: ${counts[2]}`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
