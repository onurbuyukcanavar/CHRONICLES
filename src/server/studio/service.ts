import "server-only";
// DM Stüdyosu servisi — kampanya, sahne, seçim, NPC, görev ve karşılaşma CRUD'u.
// Her işlem kampanya sahipliğini doğrular; çapraz kampanya referansları (başka kampanyanın sahnesi/NPC'si) reddedilir.
import { Prisma } from "@prisma/client";
import type { z } from "zod";
import { ApiError, notFound } from "@/server/api";
import { db } from "@/server/db";
import { monsterCatalog } from "@/server/codex/monsters";
import { MAX_CHOICES } from "./schemas";
import type {
  choicesSchema, connectSchema, createCampaignSchema, encounterSchema, npcSchema, patchCampaignSchema, patchEncounterSchema, patchNpcSchema,
  patchQuestSchema, patchSceneSchema, questSchema, sceneSchema,
} from "./schemas";

const json = (v: unknown) => (v == null ? undefined : (v as Prisma.InputJsonValue));
/** Json sütunu: undefined → dokunma, null → temizle (DbNull) */
const jsonOrClear = (v: unknown) => (v === undefined ? undefined : v === null ? Prisma.DbNull : (v as Prisma.InputJsonValue));
export const LIMITS = { campaigns: 50, scenes: 120, npcs: 100, quests: 60, encounters: 60 };

export async function auditStudio(userId: string, action: string, entityId: string, data?: Prisma.InputJsonValue) {
  await db.auditLog.create({ data: { userId, action, entityType: "Campaign", entityId, data } });
}

export async function getOwnedCampaign(campaignId: string, userId: string) {
  const c = await db.campaign.findFirst({ where: { id: campaignId, ownerId: userId } });
  if (!c) throw notFound("Kampanya");
  return c;
}

async function assertWorld(userId: string, worldId: string | null | undefined) {
  if (!worldId) return;
  if (!(await db.world.findFirst({ where: { id: worldId, ownerId: userId }, select: { id: true } }))) throw notFound("Dünya");
}

/** Mekân kampanyanın dünyasına ait olmalı. */
async function assertLocation(campaign: { worldId: string | null }, locationId: string | null | undefined) {
  if (!locationId) return;
  if (!campaign.worldId) throw new ApiError(400, "Mekân seçmek için kampanyaya önce bir dünya bağla.");
  if (!(await db.location.findFirst({ where: { id: locationId, worldId: campaign.worldId }, select: { id: true } }))) throw notFound("Mekân");
}

async function assertInCampaign(model: "scene" | "npc" | "quest" | "encounter", campaignId: string, ids: (string | null | undefined)[]) {
  const list = [...new Set(ids.filter((x): x is string => !!x))];
  if (!list.length) return;
  const where = { id: { in: list }, campaignId };
  const n =
    model === "scene" ? await db.scene.count({ where }) : model === "npc" ? await db.npc.count({ where }) : model === "quest" ? await db.quest.count({ where }) : await db.encounter.count({ where });
  if (n !== list.length) throw new ApiError(400, "Başka bir kampanyaya ait ya da var olmayan bir kayda başvuruldu.");
}

// ─────────────────────────────── kampanya ───────────────────────────────

export async function listCampaigns(userId: string) {
  return db.campaign.findMany({
    where: { ownerId: userId },
    orderBy: { updatedAt: "desc" },
    select: { id: true, name: true, summary: true, status: true, recommendedLevel: true, updatedAt: true, world: { select: { name: true } }, _count: { select: { scenes: true, npcs: true, quests: true, gameSessions: true } } },
  });
}

export async function createCampaign(userId: string, input: z.infer<typeof createCampaignSchema>) {
  if ((await db.campaign.count({ where: { ownerId: userId } })) >= LIMITS.campaigns) throw new ApiError(409, `En fazla ${LIMITS.campaigns} kampanya oluşturabilirsin`);
  await assertWorld(userId, input.worldId);
  const c = await db.$transaction(async (tx) => {
    const camp = await tx.campaign.create({ data: { ownerId: userId, ...input } });
    // Boş kampanya bile oynanabilir iskeletle başlar: başlangıç sahnesi → son
    const end = await tx.scene.create({ data: { campaignId: camp.id, name: "Son", description: "Hikâye burada sona eriyor.", endingKind: "victory", endingTitle: "Son", nodeX: 420, nodeY: 80 } });
    const start = await tx.scene.create({ data: { campaignId: camp.id, name: "Başlangıç", description: "Maceranın ilk sahnesi. Burayı düzenle.", isStart: true, nodeX: 80, nodeY: 80 } });
    const ch = await tx.sceneChoice.create({ data: { sceneId: start.id, label: "Devam et", kind: "plain" } });
    await tx.choiceOutcome.create({ data: { choiceId: ch.id, kind: "default", toSceneId: end.id } });
    return camp;
  });
  await auditStudio(userId, "campaign.create", c.id);
  return c;
}

export async function updateCampaign(userId: string, id: string, data: z.infer<typeof patchCampaignSchema>) {
  const c = await getOwnedCampaign(id, userId);
  if (data.worldId !== undefined && data.worldId !== c.worldId) {
    await assertWorld(userId, data.worldId);
    // Dünya değişince eski dünyanın mekân bağlantıları geçersizdir
    await db.scene.updateMany({ where: { campaignId: id }, data: { locationId: null } });
    await db.npc.updateMany({ where: { campaignId: id }, data: { locationId: null } });
  }
  // İçerik değişince yayın durumu taslağa döner; yeniden doğrulama gerekir
  await db.campaign.update({ where: { id }, data: { ...data, status: c.status === "published" ? "draft" : c.status } });
  await auditStudio(userId, "campaign.update", id, Object.keys(data));
}

export async function deleteCampaign(userId: string, id: string) {
  const c = await getOwnedCampaign(id, userId);
  await db.campaign.delete({ where: { id } });
  await auditStudio(userId, "campaign.delete", id, { name: c.name });
}

async function touch(campaignId: string) {
  await db.campaign.updateMany({ where: { id: campaignId, status: "published" }, data: { status: "draft" } });
  await db.campaign.update({ where: { id: campaignId }, data: { updatedAt: new Date() } });
}

/** Stüdyo editörü için tam (DM) görünüm: sırlar dahil. Yalnızca sahibine. */
export async function campaignDmView(userId: string, id: string) {
  const c = await getOwnedCampaign(id, userId);
  const [scenes, npcs, quests, encounters, locations, worlds, sessions, catalog, entries] = await Promise.all([
    db.scene.findMany({
      where: { campaignId: id },
      orderBy: { createdAt: "asc" },
      include: {
        choices: { orderBy: { order: "asc" }, include: { outcomes: true } },
        objects: { include: { item: { select: { key: true } } } },
        npcs: { select: { npcId: true } },
      },
    }),
    db.npc.findMany({ where: { campaignId: id }, orderBy: { name: "asc" } }),
    db.quest.findMany({ where: { campaignId: id }, orderBy: { name: "asc" }, include: { objectives: { orderBy: { order: "asc" } } } }),
    db.encounter.findMany({ where: { campaignId: id }, orderBy: { name: "asc" }, include: { monsters: { include: { monster: { select: { key: true, name: true } } } } } }),
    c.worldId ? db.location.findMany({ where: { worldId: c.worldId }, orderBy: { name: "asc" }, select: { id: true, name: true, kind: true } }) : [],
    db.world.findMany({ where: { ownerId: userId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.gameSession.findMany({ where: { campaignId: id, ownerId: userId }, orderBy: { lastPlayedAt: "desc" }, take: 10, select: { id: true, title: true, mode: true, status: true, lastPlayedAt: true, character: { select: { name: true } } } }),
    monsterCatalog(userId),
    db.encyclopediaEntry.findMany({ where: { ownerId: userId, OR: [{ worldId: null }, ...(c.worldId ? [{ worldId: c.worldId }] : [])] }, orderBy: { title: "asc" }, select: { id: true, title: true } }),
  ]);
  const monsters = catalog.map((m) => ({ key: m.key, name: m.name, cr: m.cr, xp: m.xp, homebrew: !!m.homebrew }));
  return { campaign: c, scenes, npcs, quests, encounters, locations, worlds, sessions, monsters, entries };
}

// ─────────────────────────────── sahne ───────────────────────────────

type SceneInput = z.infer<typeof patchSceneSchema>;

async function writeSceneRelations(tx: Prisma.TransactionClient, sceneId: string, input: SceneInput) {
  if (input.npcIds) {
    await tx.sceneNpc.deleteMany({ where: { sceneId } });
    for (const npcId of input.npcIds) await tx.sceneNpc.create({ data: { sceneId, npcId } });
  }
  if (input.objects) {
    const keys = [...new Set(input.objects.map((o) => o.itemKey).filter((k): k is string => !!k))];
    const items = keys.length ? await tx.item.findMany({ where: { key: { in: keys }, ownerId: null }, select: { id: true, key: true } }) : [];
    const byKey = new Map(items.map((i) => [i.key!, i.id]));
    for (const k of keys) if (!byKey.has(k)) throw new ApiError(400, `Bilinmeyen eşya: ${k}`);
    const keep = input.objects.map((o) => o.id).filter((x): x is string => !!x);
    await tx.sceneObject.deleteMany({ where: { sceneId, id: { notIn: keep } } });
    for (const o of input.objects) {
      const data = {
        name: o.name, description: o.description ?? null, itemId: o.itemKey ? byKey.get(o.itemKey)! : null, isHidden: !!o.isHidden, isInteractive: !!o.isInteractive,
        discoveryDc: o.isHidden ? o.discoveryDc ?? 12 : null, discoverySkill: o.isHidden ? o.discoverySkill ?? "perception" : null, onInteract: o.onInteract?.length ? (o.onInteract as Prisma.InputJsonValue) : Prisma.DbNull,
      };
      const existing = o.id ? await tx.sceneObject.findFirst({ where: { id: o.id, sceneId } }) : null;
      if (existing) await tx.sceneObject.update({ where: { id: existing.id }, data });
      else await tx.sceneObject.create({ data: { sceneId, ...data } });
    }
  }
}

function sceneData(input: SceneInput) {
  const { npcIds: _n, objects: _o, onEnter, triggers, ...rest } = input;
  return { ...rest, onEnter: jsonOrClear(onEnter), triggers: jsonOrClear(triggers) };
}

async function checkSceneRefs(campaign: { id: string; worldId: string | null }, input: SceneInput) {
  await assertLocation(campaign, input.locationId);
  await assertInCampaign("npc", campaign.id, input.npcIds ?? []);
  await assertInCampaign("scene", campaign.id, (input.triggers ?? []).map((t) => t.goto));
}

export async function createScene(userId: string, campaignId: string, input: z.infer<typeof sceneSchema>) {
  const c = await getOwnedCampaign(campaignId, userId);
  if ((await db.scene.count({ where: { campaignId } })) >= LIMITS.scenes) throw new ApiError(409, `Bir kampanyada en fazla ${LIMITS.scenes} sahne olabilir`);
  await checkSceneRefs(c, input);
  const scene = await db.$transaction(async (tx) => {
    if (input.isStart) await tx.scene.updateMany({ where: { campaignId }, data: { isStart: false } });
    const s = await tx.scene.create({ data: { campaignId, ...sceneData(input), name: input.name, description: input.description } });
    await writeSceneRelations(tx, s.id, input);
    return s;
  });
  await touch(campaignId);
  await auditStudio(userId, "scene.create", scene.id, { campaignId });
  return scene;
}

export async function updateScene(userId: string, campaignId: string, sceneId: string, input: SceneInput) {
  const c = await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("scene", campaignId, [sceneId]);
  await checkSceneRefs(c, input);
  await db.$transaction(async (tx) => {
    if (input.isStart) await tx.scene.updateMany({ where: { campaignId }, data: { isStart: false } });
    await tx.scene.update({ where: { id: sceneId }, data: sceneData(input) });
    await writeSceneRelations(tx, sceneId, input);
  });
  // Yalnızca konum taşıma (graf) yayın durumunu bozmaz
  const layoutOnly = Object.keys(input).every((k) => k === "nodeX" || k === "nodeY");
  if (!layoutOnly) {
    await touch(campaignId);
    await auditStudio(userId, "scene.update", sceneId, Object.keys(input));
  }
}

export async function deleteScene(userId: string, campaignId: string, sceneId: string) {
  await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("scene", campaignId, [sceneId]);
  if ((await db.scene.count({ where: { campaignId } })) <= 1) throw new ApiError(409, "Kampanyada en az bir sahne kalmalı.");
  await db.scene.delete({ where: { id: sceneId } });
  await touch(campaignId);
  await auditStudio(userId, "scene.delete", sceneId, { campaignId });
}

/** Sahnenin seçimlerini toptan yazar. Kimliği verilen seçimler korunur (süren oyunlardaki "bir kez" kayıtları bozulmasın). */
export async function replaceChoices(userId: string, campaignId: string, sceneId: string, input: z.infer<typeof choicesSchema>) {
  await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("scene", campaignId, [sceneId]);
  const targets = input.choices.flatMap((c) => Object.values(c.outcomes).map((o) => o?.toSceneId));
  await assertInCampaign("scene", campaignId, targets);
  await assertInCampaign("encounter", campaignId, input.choices.map((c) => c.encounterId));
  for (const c of input.choices) {
    if (c.kind === "check" && (!c.checkKind || c.dc == null || (!c.skill && !c.ability))) throw new ApiError(400, `"${c.label}": kontrol için tür, KS ve beceri/yetenek gerekli`);
    if (c.kind === "combat" && !c.encounterId) throw new ApiError(400, `"${c.label}": savaş için bir karşılaşma seç`);
  }
  await db.$transaction(async (tx) => {
    const keep = input.choices.map((c) => c.id).filter((x): x is string => !!x);
    await tx.sceneChoice.deleteMany({ where: { sceneId, id: { notIn: keep } } });
    for (const [order, c] of input.choices.entries()) {
      const data = {
        order, label: c.label, hint: c.hint ?? null, kind: c.kind, once: !!c.once, requires: c.requires ? (c.requires as Prisma.InputJsonValue) : Prisma.DbNull,
        checkKind: c.kind === "check" ? c.checkKind ?? "check" : null, skill: c.kind === "check" ? c.skill ?? null : null,
        ability: c.kind === "check" ? c.ability ?? null : null, dc: c.kind === "check" ? c.dc ?? null : null, encounterId: c.kind === "combat" ? c.encounterId ?? null : null,
      };
      const existing = c.id ? await tx.sceneChoice.findFirst({ where: { id: c.id, sceneId } }) : null;
      const row = existing ? await tx.sceneChoice.update({ where: { id: existing.id }, data }) : await tx.sceneChoice.create({ data: { sceneId, ...data } });
      await tx.choiceOutcome.deleteMany({ where: { choiceId: row.id } });
      const kinds = c.kind === "plain" ? ["default"] : c.kind === "check" ? ["success", "failure"] : ["victory", "defeat", "flee"];
      for (const kind of kinds) {
        const o = c.outcomes[kind as keyof typeof c.outcomes];
        if (!o) continue;
        await tx.choiceOutcome.create({ data: { choiceId: row.id, kind, text: o.text ?? null, effects: json(o.effects?.length ? o.effects : null), toSceneId: o.toSceneId ?? null } });
      }
    }
  });
  await touch(campaignId);
  await auditStudio(userId, "scene.choices", sceneId, { count: input.choices.length });
}

/** Düğüm düzenleyici: kaynak sahnenin sonuna hedef sahneye giden düz bir seçim ekler (var olan seçimlere dokunmaz). */
export async function connectScenes(userId: string, campaignId: string, input: z.infer<typeof connectSchema>) {
  await getOwnedCampaign(campaignId, userId);
  const [from, to] = await Promise.all([
    db.scene.findFirst({ where: { id: input.fromId, campaignId }, include: { choices: { select: { order: true, outcomes: { select: { toSceneId: true } } } } } }),
    db.scene.findFirst({ where: { id: input.toId, campaignId }, select: { id: true } }),
  ]);
  if (!from || !to) throw notFound("Sahne");
  if (from.endingKind) throw new ApiError(409, "Son sahnesinden çıkış olmaz; önce sahnenin son işaretini kaldır.");
  if (from.choices.length >= MAX_CHOICES) throw new ApiError(409, `Bir sahnede en fazla ${MAX_CHOICES} seçenek olabilir.`);
  if (from.choices.some((c) => c.outcomes.some((o) => o.toSceneId === to.id))) throw new ApiError(409, "Bu iki sahne zaten bağlı; seçeneği sahne düzenleyicisinden değiştir.");
  const order = Math.max(-1, ...from.choices.map((c) => c.order)) + 1;
  const choice = await db.$transaction((tx) =>
    tx.sceneChoice.create({ data: { sceneId: from.id, order, label: input.label, kind: "plain", outcomes: { create: [{ kind: "default", toSceneId: to.id }] } } }),
  );
  await touch(campaignId);
  await auditStudio(userId, "scene.connect", from.id, { campaignId, toSceneId: to.id, choiceId: choice.id });
  return choice.id;
}

// ─────────────────────────────── NPC ───────────────────────────────

/** live: Canlı DM sırasında eklenen NPC yayın durumunu bozmaz (doğrulamayı etkilemez). */
export async function createNpc(userId: string, campaignId: string, input: z.infer<typeof npcSchema>, opts: { live?: boolean } = {}) {
  const c = await getOwnedCampaign(campaignId, userId);
  if ((await db.npc.count({ where: { campaignId } })) >= LIMITS.npcs) throw new ApiError(409, `Bir kampanyada en fazla ${LIMITS.npcs} NPC olabilir`);
  await assertLocation(c, input.locationId);
  const npc = await db.npc.create({ data: { ownerId: userId, campaignId, worldId: c.worldId, ...input } });
  if (!opts.live) await touch(campaignId);
  await auditStudio(userId, "npc.create", npc.id, { campaignId });
  return npc;
}

export async function updateNpc(userId: string, campaignId: string, npcId: string, input: z.infer<typeof patchNpcSchema>) {
  const c = await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("npc", campaignId, [npcId]);
  await assertLocation(c, input.locationId);
  await db.npc.update({ where: { id: npcId }, data: input });
  await touch(campaignId);
  await auditStudio(userId, "npc.update", npcId, Object.keys(input));
}

export async function deleteNpc(userId: string, campaignId: string, npcId: string) {
  await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("npc", campaignId, [npcId]);
  await db.npc.delete({ where: { id: npcId } });
  await touch(campaignId);
  await auditStudio(userId, "npc.delete", npcId, { campaignId });
}

// ─────────────────────────────── görev ───────────────────────────────

async function writeObjectives(tx: Prisma.TransactionClient, questId: string, objectives: NonNullable<z.infer<typeof questSchema>["objectives"]>) {
  const keep = objectives.map((o) => o.id).filter((x): x is string => !!x);
  await tx.questObjective.deleteMany({ where: { questId, id: { notIn: keep } } });
  for (const [order, o] of objectives.entries()) {
    const data = { order, description: o.description, isOptional: !!o.isOptional, isHidden: !!o.isHidden };
    const existing = o.id ? await tx.questObjective.findFirst({ where: { id: o.id, questId } }) : null;
    if (existing) await tx.questObjective.update({ where: { id: existing.id }, data });
    else await tx.questObjective.create({ data: { questId, ...data } });
  }
}

export async function createQuest(userId: string, campaignId: string, input: z.infer<typeof questSchema>) {
  await getOwnedCampaign(campaignId, userId);
  if ((await db.quest.count({ where: { campaignId } })) >= LIMITS.quests) throw new ApiError(409, `Bir kampanyada en fazla ${LIMITS.quests} görev olabilir`);
  await assertInCampaign("npc", campaignId, [input.giverNpcId]);
  await assertInCampaign("quest", campaignId, [input.parentQuestId]);
  const { objectives, ...data } = input;
  const q = await db.$transaction(async (tx) => {
    const q = await tx.quest.create({ data: { campaignId, ...data } });
    if (objectives) await writeObjectives(tx, q.id, objectives);
    return q;
  });
  await touch(campaignId);
  await auditStudio(userId, "quest.create", q.id, { campaignId });
  return q;
}

export async function updateQuest(userId: string, campaignId: string, questId: string, input: z.infer<typeof patchQuestSchema>) {
  await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("quest", campaignId, [questId, input.parentQuestId]);
  await assertInCampaign("npc", campaignId, [input.giverNpcId]);
  if (input.parentQuestId === questId) throw new ApiError(400, "Görev kendisinin devamı olamaz.");
  const { objectives, ...data } = input;
  await db.$transaction(async (tx) => {
    await tx.quest.update({ where: { id: questId }, data });
    if (objectives) await writeObjectives(tx, questId, objectives);
  });
  await touch(campaignId);
  await auditStudio(userId, "quest.update", questId, Object.keys(input));
}

export async function deleteQuest(userId: string, campaignId: string, questId: string) {
  await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("quest", campaignId, [questId]);
  await db.quest.delete({ where: { id: questId } });
  await touch(campaignId);
  await auditStudio(userId, "quest.delete", questId, { campaignId });
}

// ─────────────────────────────── karşılaşma ───────────────────────────────

/** SRD canavarları ya da kullanıcının kendi homebrew canavarları; başkasının canavarı kullanılamaz. */
async function writeMonsters(tx: Prisma.TransactionClient, userId: string, encounterId: string, monsters: { key: string; count: number }[]) {
  const rows = await tx.monster.findMany({ where: { key: { in: monsters.map((m) => m.key) }, OR: [{ ownerId: null }, { ownerId: userId }] }, select: { id: true, key: true } });
  for (const m of monsters) if (!rows.some((r) => r.key === m.key)) throw new ApiError(400, `Bilinmeyen canavar: ${m.key}`);
  const byKey = new Map(rows.map((r) => [r.key!, r.id]));
  await tx.encounterMonster.deleteMany({ where: { encounterId } });
  for (const m of monsters) {
    const monsterId = byKey.get(m.key);
    if (!monsterId) throw new ApiError(500, `Canavar veritabanında yok (seed çalıştırıldı mı?): ${m.key}`);
    await tx.encounterMonster.create({ data: { encounterId, monsterId, count: m.count } });
  }
}

export async function createEncounter(userId: string, campaignId: string, input: z.infer<typeof encounterSchema>) {
  await getOwnedCampaign(campaignId, userId);
  if ((await db.encounter.count({ where: { campaignId } })) >= LIMITS.encounters) throw new ApiError(409, `Bir kampanyada en fazla ${LIMITS.encounters} karşılaşma olabilir`);
  await assertInCampaign("scene", campaignId, [input.sceneId]);
  const { monsters, ...data } = input;
  if (!monsters?.length) throw new ApiError(400, "Karşılaşmada en az bir canavar olmalı.");
  const e = await db.$transaction(async (tx) => {
    const e = await tx.encounter.create({ data: { campaignId, ...data } });
    await writeMonsters(tx, userId, e.id, monsters);
    return e;
  });
  await touch(campaignId);
  await auditStudio(userId, "encounter.create", e.id, { campaignId });
  return e;
}

export async function updateEncounter(userId: string, campaignId: string, encounterId: string, input: z.infer<typeof patchEncounterSchema>) {
  await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("encounter", campaignId, [encounterId]);
  await assertInCampaign("scene", campaignId, [input.sceneId]);
  const { monsters, ...data } = input;
  await db.$transaction(async (tx) => {
    await tx.encounter.update({ where: { id: encounterId }, data });
    if (monsters) await writeMonsters(tx, userId, encounterId, monsters);
  });
  await touch(campaignId);
  await auditStudio(userId, "encounter.update", encounterId, Object.keys(input));
}

export async function deleteEncounter(userId: string, campaignId: string, encounterId: string) {
  await getOwnedCampaign(campaignId, userId);
  await assertInCampaign("encounter", campaignId, [encounterId]);
  if (await db.sceneChoice.findFirst({ where: { encounterId } })) throw new ApiError(409, "Bu karşılaşma bir sahne seçiminde kullanılıyor; önce o seçimi değiştir.");
  await db.encounter.delete({ where: { id: encounterId } });
  await touch(campaignId);
  await auditStudio(userId, "encounter.delete", encounterId, { campaignId });
}
