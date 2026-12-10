// Kampanya derleyicisinin saf çekirdeği (veritabanı ve sunucu bağımlılığı yok; test edilebilir).
// DM Stüdyosu kayıtlarını (Scene, SceneChoice, ChoiceOutcome, SceneObject, Encounter, Quest, Npc) hazır macera motorunun
// AdventureModule biçimine çevirir: kullanıcının kampanyası AI olmadan, aynı kural motoru ve doğrulayıcıyla oynanır.
import { isSceneSketch } from "@/content/sketches";
import type { Prisma } from "@prisma/client";
import { normalizeAtmosphere, SOUND_PROFILES } from "@/engine/atmosphere";
import { rowToDef } from "@/server/codex/monster-row";
import type { MonsterDef } from "@/content/srd/monsters";
import type { AdventureModule, Check, Choice, CombatSpec, Effect, Outcome, Requirement, Scene, Trigger } from "@/engine/gamebook";

export const CAMPAIGN_INCLUDE = {
  scenes: {
    orderBy: { createdAt: "asc" },
    include: {
      location: { select: { id: true, name: true, kind: true } },
      choices: { orderBy: { order: "asc" }, include: { outcomes: true, encounter: { include: { monsters: { include: { monster: true } } } } } },
      objects: { include: { item: { select: { key: true } } } },
      npcs: { include: { npc: { select: { id: true, name: true } } } },
    },
  },
  quests: { include: { objectives: true } },
  npcs: { select: { id: true, name: true } },
  world: { select: { id: true, locations: { select: { id: true, name: true, kind: true } } } },
  owner: { select: { encyclopedia: { select: { id: true, title: true, worldId: true } } } },
} satisfies Prisma.CampaignInclude;
export type LoadedCampaign = Prisma.CampaignGetPayload<{ include: typeof CAMPAIGN_INCLUDE }>;

export const campaignModuleKey = (id: string) => `campaign:${id}`;
export const campaignIdFromKey = (key: string) => (key.startsWith("campaign:") ? key.slice(9) : null);

/** Hazır macerada gizli nesne bulunduğunda / incelendiğinde kurulan bayraklar */
export const objectFoundFlag = (objectId: string) => `obj:${objectId}`;

const asEffects = (v: unknown): Effect[] | undefined => (Array.isArray(v) && v.length ? (v as Effect[]) : undefined);

function outcome(o: { text: string | null; effects: unknown; toSceneId: string | null } | undefined): Outcome {
  if (!o) return {};
  return { ...(o.text ? { text: o.text } : {}), ...(asEffects(o.effects) ? { effects: asEffects(o.effects) } : {}), ...(o.toSceneId ? { goto: o.toSceneId } : {}) };
}

/** Saf derleme: veritabanı kaydından modüle (test edilebilir). */
export function compileCampaign(c: LoadedCampaign): AdventureModule {
  const start = c.scenes.find((s) => s.isStart) ?? c.scenes[0];
  const places = c.world ? Object.fromEntries(c.world.locations.map((l) => [l.id, { name: l.name, kind: l.kind }])) : undefined;

  const scenes: Scene[] = c.scenes.map((s) => {
    const a = normalizeAtmosphere({ mood: s.mood ?? "calm", lighting: s.lightLevel ?? "dim", timeOfDay: s.timeOfDay ?? "noon", weather: s.weather, temperature: s.temperature, visibility: s.visibility });
    const choices: Choice[] = s.choices.map((ch) => {
      const by = Object.fromEntries(ch.outcomes.map((o) => [o.kind, o]));
      const base: Choice = { id: ch.id, label: ch.label, ...(ch.hint ? { hint: ch.hint } : {}), ...(ch.once ? { once: true } : {}), ...(ch.requires ? { requires: ch.requires as Requirement } : {}) };
      if (ch.kind === "check") {
        const check: Check = {
          kind: ch.checkKind === "save" ? "save" : "check",
          ...(ch.skill ? { skill: ch.skill as Check["skill"] } : {}),
          ...(ch.ability ? { ability: ch.ability as Check["ability"] } : {}),
          dc: ch.dc ?? 10,
          success: outcome(by.success),
          failure: outcome(by.failure),
        };
        return { ...base, check };
      }
      if (ch.kind === "combat") {
        const combat: CombatSpec = {
          monsters: (ch.encounter?.monsters ?? []).filter((m) => m.monster.key).map((m) => ({ key: m.monster.key!, count: m.count })),
          victory: outcome(by.victory),
          ...(by.defeat ? { defeat: outcome(by.defeat) } : {}),
          ...(by.flee ? { flee: outcome(by.flee) } : {}),
        };
        return { ...base, combat };
      }
      return { ...base, ...outcome(by.default) };
    });

    // Gizli nesneler: tek bir "Etrafı ara" kontrolü (en düşük KS); başarıda hepsi bulunur.
    const hidden = s.objects.filter((o) => o.isHidden);
    if (hidden.length && !s.endingKind) {
      const easiest = hidden.reduce((m, o) => ((o.discoveryDc ?? 12) < (m.discoveryDc ?? 12) ? o : m));
      const found: Effect[] = hidden.flatMap((o): Effect[] => [
        { type: "flag", flag: objectFoundFlag(o.id) },
        ...(o.item?.key && !o.isInteractive ? [{ type: "item" as const, key: o.item.key }] : []),
      ]);
      choices.push({
        id: `ara-${s.id}`,
        label: "Etrafı dikkatle ara",
        once: true,
        check: {
          kind: "check",
          skill: (easiest.discoverySkill ?? "perception") as Check["skill"],
          dc: easiest.discoveryDc ?? 12,
          success: { text: `Dikkatli bakınca fark ediyorsun: ${hidden.map((o) => o.name).join(", ")}.`, effects: found },
          failure: { text: "Etrafı aradın ama gözüne çarpan bir şey olmadı." },
        },
      });
    }
    // Etkileşimli nesneler: bir kez incelenebilir (gizliyse önce bulunmalı)
    for (const o of s.objects.filter((x) => x.isInteractive)) {
      if (s.endingKind) break;
      const effects = [...(asEffects(o.onInteract) ?? []), ...(o.item?.key ? [{ type: "item" as const, key: o.item.key }] : [])];
      choices.push({
        id: `nesne-${o.id}`,
        label: `İncele: ${o.name}`,
        once: true,
        ...(o.isHidden ? { requires: { flag: objectFoundFlag(o.id) } } : {}),
        text: o.description ?? `${o.name} üzerinde bir süre duruyorsun.`,
        effects: [{ type: "flag", flag: `used:${o.id}` }, ...effects],
      });
    }

    return {
      id: s.id,
      title: s.name,
      location: s.location?.name ?? s.name,
      ...(s.locationId && places?.[s.locationId] ? { place: s.locationId } : {}),
      mood: a.mood, lighting: a.lighting, timeOfDay: a.timeOfDay,
      ...(s.weather ? { weather: a.weather } : {}),
      ...(s.temperature ? { temperature: a.temperature } : {}),
      ...(s.visibility ? { visibility: a.visibility } : {}),
      ...(s.soundKey && SOUND_PROFILES[s.soundKey] ? { sound: s.soundKey } : {}),
      ...(isSceneSketch(s.sketchKey) ? { illustration: s.sketchKey } : {}),
      ...(s.isCheckpoint && !s.endingKind ? { checkpoint: true } : {}),
      text: s.description || s.name,
      ...(s.npcs?.length ? { npcs: s.npcs.map((n) => ({ id: n.npc.id, name: n.npc.name })) } : {}),
      ...(asEffects(s.onEnter) ? { onEnter: asEffects(s.onEnter) } : {}),
      ...(Array.isArray(s.triggers) && s.triggers.length ? { triggers: s.triggers as unknown as Trigger[] } : {}),
      choices: s.endingKind ? [] : choices,
      ...(s.endingKind ? { ending: { kind: s.endingKind as "victory" | "defeat" | "neutral", title: s.endingTitle || s.name } } : {}),
    };
  });

  // Homebrew canavarlar modüle gömülür (motor anahtardan tanıma ulaşır); SRD canavarları her zaman bilinir.
  const monsters: Record<string, MonsterDef> = {};
  for (const s of c.scenes) for (const ch of s.choices) for (const em of ch.encounter?.monsters ?? []) if (em.monster.ownerId && em.monster.key) monsters[em.monster.key] = rowToDef(em.monster);
  const codex = Object.fromEntries((c.owner?.encyclopedia ?? []).filter((e) => !e.worldId || e.worldId === c.worldId).map((e) => [e.id, { name: e.title }]));

  return {
    key: campaignModuleKey(c.id),
    title: c.name,
    summary: c.playerIntro || c.summary || "",
    levelRange: [c.recommendedLevel, Math.min(20, c.recommendedLevel + 2)],
    estimatedMinutes: Math.max(10, c.scenes.length * 4),
    start: start?.id ?? "",
    ...(places ? { places } : {}),
    quests: Object.fromEntries(c.quests.map((q) => [q.id, { name: q.name, xp: q.xpReward, objectives: Object.fromEntries(q.objectives.map((o) => [o.id, o.description])) }])),
    npcs: Object.fromEntries(c.npcs.map((n) => [n.id, { name: n.name }])),
    ...(Object.keys(monsters).length ? { monsters } : {}),
    ...(Object.keys(codex).length ? { codex } : {}),
    scenes,
  };
}

