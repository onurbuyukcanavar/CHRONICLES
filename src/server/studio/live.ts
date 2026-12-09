import "server-only";
// Canlı DM Kontrolü: macera sürerken kampanya sahibi (DM) oyunun canlı durumunu değiştirir.
// Her müdahale motor üzerinden uygulanır (aynı kurallar), oyuncuya görünen sonuçları StoryEvent(visibility=player),
// DM'e özel kaydı StoryEvent(visibility=dm, type=dm-override) ve AuditLog'a yazılır.
// AI DM oturumlarında müdahale ayrıca "dm-directive" olarak kaydedilir; AI bir sonraki durum mesajında görür.
import { Prisma } from "@prisma/client";
import { z } from "zod";
import type { PublicEvent } from "@/ai/loop";
import { ARMOR, GEAR, WEAPONS } from "@/content/srd/equipment";
import { LOCATION_KINDS } from "@/engine/atmosphere";
import { rollNotation } from "@/engine/dice";
import { MAX_MONSTERS_PER_ENCOUNTER } from "@/engine/encounter";
import { initialState, sceneById, type GamebookState } from "@/engine/gamebook";
import { attitudeOf, ATTITUDE_LABELS, baseAttitude } from "@/engine/npc";
import { ApiError, notFound } from "@/server/api";
import { getOwnedCharacter } from "@/server/characters";
import { serverRng } from "@/server/crypto";
import { db } from "@/server/db";
import { executeTool, type DmContext } from "@/server/dm/execute";
import { loadCombat } from "@/server/dm/state";
import { DM_COMBAT, loadModule, Runner } from "@/server/gamebook/service";
import { sessionLocks } from "@/server/locks";
import { revealLocations } from "@/server/world/discovery";
import { createLocation } from "@/server/world/service";
import { changeAttitude, completeObjective, QUEST_STATUS_LABELS, sessionQuestStatuses, setQuestStatus } from "./progress";
import { effectsSchema } from "./schemas";
import { createNpc } from "./service";
import { codexEvents, revealCodex, sessionKnowledge } from "@/server/codex/discovery";
import { monsterCatalog } from "@/server/codex/monsters";
import { CODEX_LEVEL_LABELS } from "@/engine/codex";

const id = z.string().min(1).max(40);
const text = (max: number) => z.string().trim().min(1).max(max);

export const liveActionSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("goto_scene"), sceneId: id }),
  z.object({ type: z.literal("call_npc"), npcId: id }),
  z.object({ type: z.literal("dismiss_npc"), npcId: id }),
  z.object({ type: z.literal("add_npc"), name: text(80), occupation: text(80).optional(), personality: text(500).optional(), defaultAttitude: z.enum(["hostile", "unfriendly", "neutral", "friendly", "helpful"]).optional() }),
  z.object({ type: z.literal("roll"), dice: z.string().trim().regex(/^\s*\d{1,2}d(4|6|8|10|12|20|100)(\s*[+-]\s*\d{1,3})?\s*$/), label: text(80), secret: z.boolean() }),
  z.object({ type: z.literal("start_combat"), encounterId: id }),
  z.object({ type: z.literal("quest"), questId: id, status: z.enum(["active", "completed", "failed"]) }),
  z.object({ type: z.literal("objective"), questId: id, objectiveId: id }),
  z.object({ type: z.literal("attitude"), npcId: id, delta: z.number().int().min(-100).max(100).refine((v) => v !== 0) }),
  z.object({ type: z.literal("item"), itemKey: z.string().min(1).max(60), quantity: z.number().int().min(-50).max(50).refine((v) => v !== 0) }),
  z.object({ type: z.literal("gold"), amount: z.number().int().min(-1000).max(1000).refine((v) => v !== 0) }),
  z.object({ type: z.literal("private_info"), title: text(80), text: text(2000) }),
  z.object({ type: z.literal("event"), text: text(2000).optional(), effects: effectsSchema.optional() }),
  z.object({ type: z.literal("add_location"), name: text(80), kind: z.enum(LOCATION_KINDS), summary: text(300).optional(), x: z.number().finite(), y: z.number().finite(), level: z.enum(["discovered", "known"]) }),
  z.object({ type: z.literal("dm_note"), text: text(2000) }),
  z.object({ type: z.literal("flag"), flag: z.string().trim().min(1).max(60).regex(/^[\p{L}\p{N}_:.-]+$/u), value: z.boolean() }),
  z.object({ type: z.literal("directive"), text: text(1000) }),
  z.object({ type: z.literal("codex"), kind: z.enum(["monster", "entry"]), id: text(60), level: z.enum(["heard", "partial", "discovered"]) }),
  z.object({ type: z.literal("end"), kind: z.enum(["victory", "defeat", "neutral"]), title: text(80) }),
]);
export type LiveAction = z.infer<typeof liveActionSchema>;

interface PresentNpc { id: string; name: string }

/** DM yetkisi: oturum kullanıcının kampanyasına bağlı olmalı. Başkasının oturumu/kampanyası → 404. */
async function loadLive(userId: string, sessionId: string) {
  const session = await db.gameSession.findFirst({ where: { id: sessionId, campaign: { ownerId: userId } }, include: { campaign: true } });
  if (!session || !session.campaign) throw notFound("Oturum");
  if (!session.characterId) throw new ApiError(409, "Bu oturumda karakter yok.");
  return { session, campaign: session.campaign, characterId: session.characterId };
}

// ─────────────────────────────── görünüm ───────────────────────────────

export async function liveView(userId: string, sessionId: string) {
  const { session, campaign, characterId } = await loadLive(userId, sessionId);
  const [character, combat, scenes, npcs, quests, encounters, progress, relations, events, discoveries, locations, monsters, entries, known] = await Promise.all([
    getOwnedCharacter(characterId, session.ownerId),
    loadCombat(sessionId),
    db.scene.findMany({ where: { campaignId: campaign.id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, description: true, dmNotes: true, hiddenInfo: true, possibleEvents: true, successConditions: true, failureConditions: true, endingKind: true, location: { select: { name: true } }, npcs: { select: { npcId: true } } } }),
    db.npc.findMany({ where: { campaignId: campaign.id }, orderBy: { name: "asc" }, select: { id: true, name: true, occupation: true, defaultAttitude: true, secrets: true, knowledge: true, isAlive: true } }),
    db.quest.findMany({ where: { campaignId: campaign.id }, orderBy: { name: "asc" }, include: { objectives: { orderBy: { order: "asc" } } } }),
    db.encounter.findMany({ where: { campaignId: campaign.id }, orderBy: { name: "asc" }, include: { monsters: { include: { monster: { select: { key: true, name: true } } } } } }),
    db.questProgress.findMany({ where: { gameSessionId: sessionId } }),
    db.npcRelationship.findMany({ where: { gameSessionId: sessionId, targetType: "character" } }),
    db.storyEvent.findMany({ where: { gameSessionId: sessionId }, orderBy: { createdAt: "desc" }, take: 60 }),
    db.discovery.count({ where: { gameSessionId: sessionId } }),
    session.worldId ? db.location.count({ where: { worldId: session.worldId } }) : 0,
    monsterCatalog(userId),
    db.encyclopediaEntry.findMany({ where: { ownerId: userId, OR: [{ worldId: null }, ...(session.worldId ? [{ worldId: session.worldId }] : [])] }, orderBy: { title: "asc" }, select: { id: true, title: true, category: true } }),
    sessionKnowledge(sessionId),
  ]);
  const knownMap = new Map(known.map((k) => [`${k.kind}:${k.id}`, k.level]));
  const state = session.mode === "gamebook" ? (session.flags as unknown as GamebookState | null) : null;
  const sceneJson = (session.scene ?? {}) as { title?: string; npcs?: PresentNpc[] };
  const rel = new Map(relations.map((r) => [r.npcId, r.attitude]));
  const prog = new Map(progress.map((p) => [p.questId, p]));
  return {
    session: { id: session.id, title: session.title, mode: session.mode, status: session.status, currentSceneId: session.currentSceneId, sceneTitle: sceneJson.title ?? null, hasWorld: !!session.worldId, discoveries, locations },
    campaign: { id: campaign.id, name: campaign.name },
    character: {
      name: character.name, level: character.level, currentHp: character.currentHp, maxHp: character.maxHp, gp: character.gp, xp: character.xp,
      conditions: character.conditions.map((c) => c.condition),
      inventory: character.inventory.map((i) => ({ key: i.item?.key ?? null, name: i.item?.name ?? i.customName ?? "?", quantity: i.quantity, equipped: i.equipped })),
    },
    combat: combat ? { round: combat.round, combatants: combat.combatants.map((c) => ({ name: c.name, kind: c.kind, hp: c.hp, maxHp: c.maxHp, defeated: c.isDefeated })) } : null,
    presentNpcs: sceneJson.npcs ?? [],
    flags: state ? Object.entries(state.flags).map(([k, v]) => ({ key: k, value: v })) : null,
    ending: state?.ending ?? null,
    scenes: scenes.map((s) => ({ ...s, location: s.location?.name ?? null, npcIds: s.npcs.map((n) => n.npcId), npcs: undefined })),
    npcs: npcs.map((n) => {
      const v = rel.get(n.id) ?? baseAttitude(n.defaultAttitude);
      return { ...n, attitudeValue: v, attitude: ATTITUDE_LABELS[attitudeOf(v)], met: rel.has(n.id) };
    }),
    quests: quests.map((q) => {
      const p = prog.get(q.id);
      const done = new Set(Array.isArray(p?.completedObjectives) ? (p!.completedObjectives as string[]) : []);
      return { id: q.id, name: q.name, status: p?.status ?? "unknown", objectives: q.objectives.map((o) => ({ id: o.id, description: o.description, done: done.has(o.id), hidden: o.isHidden })) };
    }),
    encounters: encounters.map((e) => ({ id: e.id, name: e.name, monsters: e.monsters.map((m) => `${m.count}× ${m.monster.name}`).join(", ") })),
    log: events.map((e) => ({ id: e.id, type: e.type, visibility: e.visibility, summary: e.summary, text: (e.payload as { text?: string; detail?: string } | null)?.text ?? (e.payload as { detail?: string } | null)?.detail ?? null, at: e.createdAt })),
    codex: [
      ...monsters.map((m) => ({ kind: "monster" as const, id: m.key, name: m.name, level: knownMap.get(`monster:${m.key}`) ?? "unknown" })),
      ...entries.map((e) => ({ kind: "entry" as const, id: e.id, name: e.title, level: knownMap.get(`entry:${e.id}`) ?? "unknown" })),
    ],
    items: [...WEAPONS, ...ARMOR, ...GEAR].map((i) => ({ key: i.key, name: i.name })).sort((x, y) => x.name.localeCompare(y.name, "tr")),
  };
}

// ─────────────────────────────── eylemler ───────────────────────────────

type Loaded = Awaited<ReturnType<typeof loadLive>>;

async function playerEvent(sessionId: string, ev: PublicEvent) {
  await db.storyEvent.create({ data: { gameSessionId: sessionId, type: "engine", summary: ev.title, payload: ev as unknown as Prisma.InputJsonValue, visibility: "player" } });
}
async function playerNarration(sessionId: string, text: string, title?: string) {
  await db.storyEvent.create({ data: { gameSessionId: sessionId, type: "narration", summary: title ?? text.slice(0, 80), payload: { text, ...(title ? { title } : {}) }, visibility: "player" } });
}
async function dmLog(sessionId: string, summary: string, data: Record<string, unknown> = {}) {
  await db.storyEvent.create({ data: { gameSessionId: sessionId, type: "dm-override", summary: summary.slice(0, 160), payload: data as Prisma.InputJsonValue, visibility: "dm" } });
}
/** AI DM oturumlarında: AI bir sonraki turda bu talimatı durum mesajında görür. */
async function directive(l: Loaded, textValue: string) {
  if (l.session.mode !== "solo") return;
  await db.storyEvent.create({ data: { gameSessionId: l.session.id, type: "dm-directive", summary: textValue.slice(0, 160), payload: { text: textValue }, visibility: "dm" } });
}

/** Hazır macera oturumunda motoru (Runner) hazırlar; AI oturumunda null. */
async function gamebookRunner(l: Loaded) {
  if (l.session.mode !== "gamebook") return null;
  const state = l.session.flags as unknown as GamebookState;
  const loaded = await loadModule(state.moduleKey, l.session.ownerId);
  if (!loaded) throw new ApiError(409, "Kampanya modülü yüklenemedi.");
  const ctx: DmContext = { userId: l.session.ownerId, sessionId: l.session.id, characterId: l.characterId };
  return new Runner(ctx, loaded.mod, state, l.session.currentSceneId ?? loaded.mod.start, await sessionQuestStatuses(l.session.id));
}

async function saveRunner(sessionId: string, r: Runner) {
  await db.gameSession.update({
    where: { id: sessionId },
    data: { flags: r.state as unknown as Prisma.InputJsonValue, lastPlayedAt: new Date(), ...(r.state.ending ? { status: "completed" } : {}) },
  });
}

async function toolEvents(ctx: DmContext, out: Awaited<ReturnType<typeof executeTool>>) {
  for (const ev of out.events ?? []) await playerEvent(ctx.sessionId, ev);
  if (out.isError) throw new ApiError(409, out.content);
  return out;
}

async function setPresentNpcs(sessionId: string, update: (list: PresentNpc[]) => PresentNpc[]) {
  const s = await db.gameSession.findUniqueOrThrow({ where: { id: sessionId }, select: { scene: true } });
  const scene = (s.scene ?? {}) as Record<string, unknown> & { npcs?: PresentNpc[] };
  await db.gameSession.update({ where: { id: sessionId }, data: { scene: { ...scene, npcs: update(scene.npcs ?? []) } as unknown as Prisma.InputJsonValue } });
}

export async function liveAction(userId: string, sessionId: string, action: LiveAction) {
  const l = await loadLive(userId, sessionId);
  if (l.session.status !== "active" && action.type !== "dm_note") throw new ApiError(409, "Bu macera tamamlanmış.");
  if (sessionLocks.has(sessionId)) throw new ApiError(409, "Oyuncunun eylemi işleniyor; birazdan tekrar dene.");
  sessionLocks.add(sessionId);
  try {
    const summary = await apply(l, action);
    await dmLog(sessionId, summary, { action: action.type, ...(action.type === "dm_note" ? { text: action.text } : {}) });
    await db.auditLog.create({ data: { userId, action: `live.${action.type}`, entityType: "GameSession", entityId: sessionId, data: action as unknown as Prisma.InputJsonValue } });
    return { summary };
  } finally {
    sessionLocks.delete(sessionId);
  }
}

async function apply(l: Loaded, a: LiveAction): Promise<string> {
  const sid = l.session.id;
  const ctx: DmContext = { userId: l.session.ownerId, sessionId: sid, characterId: l.characterId };
  const inCampaign = async <T,>(row: T | null, what: string) => {
    if (!row) throw notFound(what);
    return row;
  };

  switch (a.type) {
    case "goto_scene": {
      const scene = await inCampaign(await db.scene.findFirst({ where: { id: a.sceneId, campaignId: l.campaign.id }, include: { location: true } }), "Sahne");
      if (await loadCombat(sid)) throw new ApiError(409, "Savaş sürerken sahne değiştirilemez.");
      const r = await gamebookRunner(l);
      if (r) {
        if (!sceneById(r.mod, scene.id)) throw new ApiError(409, "Sahne derlenemedi; kampanyayı doğrula.");
        await r.enterScene(scene.id);
        await saveRunner(sid, r);
      } else {
        const sceneData = {
          title: scene.name, location: scene.location?.name ?? scene.name, mood: scene.mood ?? "calm", lighting: scene.lightLevel ?? "dim", timeOfDay: scene.timeOfDay ?? "noon",
          weather: scene.weather, temperature: scene.temperature, visibility: scene.visibility, locationKind: scene.location?.kind ?? scene.environmentType, sound: scene.soundKey, placeId: scene.locationId,
        };
        await db.gameSession.update({ where: { id: sid }, data: { currentSceneId: scene.id, scene: sceneData, inGameTime: sceneData.timeOfDay } });
        await playerEvent(sid, { kind: "scene", title: scene.name, detail: sceneData.location, tone: "neutral" });
        if (scene.locationId) await revealLocations(sid, [{ id: scene.locationId, level: "known" }]);
        await directive(l, `Sahne "${scene.name}" sahnesine geçti (kampanyadaki tanımı izle). Anlatıma bu sahneden devam et.`);
      }
      return `Sahne değişti: ${scene.name}`;
    }
    case "call_npc":
    case "dismiss_npc": {
      const npc = await inCampaign(await db.npc.findFirst({ where: { id: a.npcId, campaignId: l.campaign.id } }), "NPC");
      if (a.type === "call_npc") {
        await setPresentNpcs(sid, (list) => (list.some((n) => n.id === npc.id) ? list : [...list, { id: npc.id, name: npc.name }]));
        await playerEvent(sid, { kind: "info", title: `${npc.name} sahneye geldi`, detail: npc.occupation ?? undefined, tone: "neutral" });
        // Tanışma: tutum kaydı yoksa varsayılan tutumla açılır (oyuncu tanıdıklar listesinde görür)
        if (!(await db.npcRelationship.findFirst({ where: { npcId: npc.id, gameSessionId: sid, targetType: "character" } })))
          await db.npcRelationship.create({ data: { npcId: npc.id, gameSessionId: sid, targetType: "character", targetId: l.characterId, attitude: baseAttitude(npc.defaultAttitude) } });
        await directive(l, `${npc.name} sahneye girdi; onu kişiliğine uygun biçimde canlandır.`);
        return `${npc.name} sahneye çağrıldı`;
      }
      await setPresentNpcs(sid, (list) => list.filter((n) => n.id !== npc.id));
      await directive(l, `${npc.name} sahneden ayrıldı.`);
      return `${npc.name} sahneden çıkarıldı`;
    }
    case "add_npc": {
      const npc = await createNpc(l.campaign.ownerId, l.campaign.id, { name: a.name, occupation: a.occupation ?? null, personality: a.personality ?? null, defaultAttitude: a.defaultAttitude }, { live: true });
      return apply(l, { type: "call_npc", npcId: npc.id }).then(() => `Yeni NPC eklendi ve sahneye çağrıldı: ${npc.name}`);
    }
    case "roll": {
      const r = rollNotation(a.dice, serverRng);
      const detail = `${a.dice} → ${r.total}`;
      if (!a.secret) await playerEvent(sid, { kind: "roll", title: `DM zarı: ${a.label}`, detail, tone: "neutral" });
      return `${a.secret ? "Gizli zar" : "Açık zar"} — ${a.label}: ${detail}`;
    }
    case "start_combat": {
      const enc = await inCampaign(await db.encounter.findFirst({ where: { id: a.encounterId, campaignId: l.campaign.id }, include: { monsters: { include: { monster: true } } } }), "Karşılaşma");
      if (await loadCombat(sid)) throw new ApiError(409, "Zaten bir savaş sürüyor.");
      const monsters = enc.monsters.filter((m) => m.monster.key).map((m) => ({ key: m.monster.key!, count: m.count }));
      if (!monsters.length || monsters.reduce((s, m) => s + m.count, 0) > MAX_MONSTERS_PER_ENCOUNTER) throw new ApiError(409, "Karşılaşmadaki canavarlar geçersiz.");
      const r = await gamebookRunner(l);
      if (r) {
        await r.narrate(enc.description || `${enc.name}! Silahlara!`);
        r.state.combat = { sceneId: r.sceneId, choiceId: DM_COMBAT };
        await r.tool("start_combat", { monsters });
        await r.afterPlayerAction(false);
        await saveRunner(sid, r);
      } else {
        await toolEvents(ctx, await executeTool(ctx, "start_combat", { monsters }));
        await directive(l, `DM "${enc.name}" savaşını başlattı (savaş durumu aşağıda). Savaşı kurallara göre yönet.`);
      }
      return `Savaş başladı: ${enc.name}`;
    }
    case "quest": {
      const r = await setQuestStatus(sid, a.questId, a.status);
      if (!r) {
        await inCampaign(await db.quest.findFirst({ where: { id: a.questId, campaignId: l.campaign.id } }), "Görev");
        return "Görev zaten bu durumda";
      }
      await playerEvent(sid, a.status === "active"
        ? { kind: "journal", title: `Yeni görev: ${r.quest.name}`, detail: r.quest.summary ?? undefined, tone: "neutral" }
        : { kind: "info", title: `Görev ${QUEST_STATUS_LABELS[a.status].toLocaleLowerCase("tr")}: ${r.quest.name}`, tone: a.status === "completed" ? "good" : "bad" });
      if (a.status === "completed" && r.quest.xpReward > 0) await toolEvents(ctx, await executeTool(ctx, "award_xp", { amount: r.quest.xpReward, reason: r.quest.name }));
      await directive(l, `Görev "${r.quest.name}" durumu DM tarafından "${a.status}" yapıldı.`);
      return `Görev ${r.quest.name} → ${QUEST_STATUS_LABELS[a.status]}`;
    }
    case "objective": {
      const r = await completeObjective(sid, a.questId, a.objectiveId);
      if (!r) return "Hedef zaten tamamlanmış ya da bulunamadı";
      if (r.activated) await playerEvent(sid, { kind: "journal", title: `Yeni görev: ${r.quest.name}`, tone: "neutral" });
      await playerEvent(sid, { kind: "info", title: `Hedef tamamlandı: ${r.objective.description}`, detail: r.quest.name, tone: "good" });
      await directive(l, `"${r.quest.name}" görevinin "${r.objective.description}" hedefi tamamlandı.`);
      return `Hedef tamamlandı: ${r.objective.description}`;
    }
    case "attitude": {
      const r = await changeAttitude(sid, l.characterId, a.npcId, a.delta);
      if (!r) throw notFound("NPC");
      await playerEvent(sid, { kind: "info", title: `${r.npc.name}: ${r.label}`, detail: a.delta > 0 ? "Sana karşı tutumu yumuşadı." : "Sana karşı tutumu sertleşti.", tone: a.delta > 0 ? "good" : "bad" });
      return `${r.npc.name} tutumu ${r.before} → ${r.after} (${r.label})`;
    }
    case "item": {
      if (a.quantity > 0) {
        await toolEvents(ctx, await executeTool(ctx, "give_item", { item_key: a.itemKey, quantity: a.quantity, reason: "DM" }));
        return `${a.quantity} × ${a.itemKey} verildi`;
      }
      const c = await getOwnedCharacter(l.characterId, l.session.ownerId);
      const row = c.inventory.find((i) => i.item?.key === a.itemKey && !i.equipped) ?? c.inventory.find((i) => i.item?.key === a.itemKey);
      if (!row) throw new ApiError(409, "Kahramanın envanterinde bu eşya yok.");
      const remove = Math.min(row.quantity, -a.quantity);
      if (row.quantity > remove) await db.characterItem.update({ where: { id: row.id }, data: { quantity: row.quantity - remove } });
      else await db.characterItem.delete({ where: { id: row.id } });
      await playerEvent(sid, { kind: "item", title: `${remove} × ${row.item?.name ?? a.itemKey} envanterden çıktı`, tone: "neutral" });
      await directive(l, `DM kahramanın envanterinden ${remove} × ${row.item?.name ?? a.itemKey} çıkardı.`);
      return `${remove} × ${a.itemKey} alındı`;
    }
    case "gold":
      await toolEvents(ctx, await executeTool(ctx, "change_gold", { gp: a.amount, reason: "DM" }));
      return `Altın ${a.amount > 0 ? "+" : ""}${a.amount}`;
    case "private_info":
      // Solo oyunda oyuncu tek kişidir; bilgi yalnızca bu oyuncunun akışında ve günlüğünde görünür.
      await playerNarration(sid, a.text, `🔒 ${a.title}`);
      await db.journalEntry.create({ data: { characterId: l.characterId, gameSessionId: sid, kind: "auto", category: "discovery", title: a.title, content: a.text } });
      await directive(l, `DM oyuncuya özel bilgi verdi — "${a.title}": ${a.text}`);
      return `Özel bilgi gönderildi: ${a.title}`;
    case "event": {
      if (!a.text && !a.effects?.length) throw new ApiError(400, "Olayın metni ya da etkisi olmalı.");
      const r = await gamebookRunner(l);
      if (r) {
        await r.applyOutcome({ text: a.text, effects: a.effects });
        await saveRunner(sid, r);
      } else {
        if (a.effects?.some((e) => e.type === "flag" || e.type === "reveal")) throw new ApiError(400, "AI DM oturumunda bayrak/şablon mekânı etkisi kullanılamaz.");
        if (a.text) await playerNarration(sid, a.text);
        const loaded = await loadModule(`campaign:${l.campaign.id}`, l.campaign.ownerId);
        const runner = new Runner(ctx, loaded!.mod, initialState(loaded!.mod), "");
        await runner.applyEffects(a.effects);
        await directive(l, `DM bir olay tetikledi${a.text ? `: ${a.text}` : ""}. Sonuçlarını hikâyeye işle.`);
      }
      return `Olay tetiklendi${a.text ? `: ${a.text.slice(0, 60)}` : ""}`;
    }
    case "add_location": {
      if (!l.session.worldId) throw new ApiError(409, "Bu oturumun bir dünyası yok; kampanyaya dünya bağla.");
      const loc = await createLocation(l.campaign.ownerId, l.session.worldId, { name: a.name, kind: a.kind, summary: a.summary ?? null, x: a.x, y: a.y });
      await revealLocations(sid, [{ id: loc.id, level: a.level }]);
      await playerEvent(sid, { kind: "info", title: `Haritaya eklendi: ${loc.name}`, tone: "neutral" });
      await directive(l, `DM dünyaya yeni bir mekân ekledi: ${loc.name} (${a.kind})${a.summary ? ` — ${a.summary}` : ""}.`);
      return `Yeni mekân: ${loc.name}`;
    }
    case "dm_note":
      return `Not: ${a.text}`;
    case "codex": {
      let name: string | undefined;
      if (a.kind === "monster") name = (await monsterCatalog(l.campaign.ownerId)).find((m) => m.key === a.id)?.name;
      else name = (await db.encyclopediaEntry.findFirst({ where: { id: a.id, ownerId: l.campaign.ownerId, OR: [{ worldId: null }, ...(l.session.worldId ? [{ worldId: l.session.worldId }] : [])] }, select: { title: true } }))?.title;
      if (!name) throw notFound(a.kind === "monster" ? "Canavar" : "Ansiklopedi kaydı");
      const changed = await revealCodex(sid, [{ kind: a.kind, id: a.id, name, level: a.level }]);
      if (!changed.length) throw new ApiError(409, `"${name}" zaten bu düzeyde ya da daha iyi biliniyor.`);
      for (const ev of codexEvents(changed)) await playerEvent(sid, ev);
      await directive(l, `Oyuncu artık "${name}" hakkında bilgi sahibi (${CODEX_LEVEL_LABELS[a.level]}).`);
      return `Kodeks: ${name} → ${CODEX_LEVEL_LABELS[a.level]}`;
    }
    case "flag": {
      const r = await gamebookRunner(l);
      if (!r) throw new ApiError(409, "Bayraklar yalnızca hazır macera modunda kullanılır.");
      if (a.value) r.state.flags[a.flag] = true;
      else delete r.state.flags[a.flag];
      if (!(await loadCombat(sid))) await r.checkTriggers();
      await saveRunner(sid, r);
      return `Bayrak ${a.flag} = ${a.value}`;
    }
    case "directive":
      if (l.session.mode !== "solo") throw new ApiError(409, "Hikâye talimatı AI DM oturumları içindir; hazır macerada sahne/olay/bayrak kullan.");
      await directive(l, a.text);
      return `Talimat: ${a.text}`;
    case "end": {
      if (await loadCombat(sid)) throw new ApiError(409, "Önce savaşı bitir.");
      await playerNarration(sid, `Hikâye burada sona eriyor: ${a.title}.`, "Son");
      await playerEvent(sid, { kind: "info", title: `Macera sona erdi: ${a.title}`, tone: a.kind === "victory" ? "good" : a.kind === "defeat" ? "bad" : "neutral" });
      const r = await gamebookRunner(l);
      if (r) {
        r.state.ending = { kind: a.kind, title: a.title };
        await saveRunner(sid, r);
      } else await db.gameSession.update({ where: { id: sid }, data: { status: "completed" } });
      return `Macera bitirildi: ${a.title}`;
    }
  }
}

