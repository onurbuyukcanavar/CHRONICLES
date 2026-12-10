import "server-only";
// Oyun kitabı kayıt noktaları: ilerlemenin anlık kopyasını alır ve yenilgide (ya da oyuncu isteyince) geri yükler.
// Kurallar saf modülde (src/engine/checkpoint.ts); burada yalnızca veritabanı işleri ve yetki kontrolü var.
// Geri yükleme tek bir transaction içinde yapılır: karakter, eşyalar, yuvalar, durumlar, görevler, NPC tutumları ve
// oturum birlikte döner ya da hiçbiri dönmez. Keşifler (harita, kodeks) ve günlük kayıtları korunur: oyuncunun
// öğrendiği bilgi geri alınmaz.
import { Prisma } from "@prisma/client";
import { checkpointsToPrune, restoreBlocker, restoredSlotUse, restoredVitals, saveBlocker, type CheckpointKind } from "@/engine/checkpoint";
import { sceneById, type AdventureModule, type GamebookState } from "@/engine/gamebook";
import { ApiError, notFound } from "@/server/api";
import { db } from "@/server/db";
import { sessionLocks } from "@/server/locks";

type Tx = Prisma.TransactionClient;

/** Motor durumunun kayda giren kısmı: savaş ve son her zaman boş saklanır. */
function engineSnapshot(state: GamebookState): GamebookState {
  return { moduleKey: state.moduleKey, flags: { ...state.flags }, visited: [...state.visited], usedChoices: [...state.usedChoices], combat: null, ending: null };
}

/** Kayıt alır ve eski kayıtları budar. Engel varsa ApiError fırlatır. */
export async function createCheckpoint(sessionId: string, kind: CheckpointKind, label: string, state: GamebookState) {
  const session = await db.gameSession.findUnique({ where: { id: sessionId } });
  if (!session?.characterId || !session.currentSceneId) throw notFound("Macera");
  const c = await db.character.findUnique({ where: { id: session.characterId }, include: { inventory: true, spellSlots: true, conditions: true } });
  if (!c) throw notFound("Karakter");
  const inCombat = !!(await db.combatSession.findFirst({ where: { gameSessionId: sessionId, status: "active" }, select: { id: true } }));
  const blocked = saveBlocker({ status: session.status, ending: state.ending?.kind ?? null, inCombat, currentHp: c.currentHp, dead: c.deathSaveFailures >= 3 });
  if (blocked) throw new ApiError(409, blocked);

  const [quests, relations] = await Promise.all([
    db.questProgress.findMany({ where: { gameSessionId: sessionId } }),
    db.npcRelationship.findMany({ where: { gameSessionId: sessionId } }),
  ]);
  const cp = await db.gameCheckpoint.create({
    data: {
      gameSessionId: sessionId, characterId: c.id, kind, label: label.slice(0, 120), sceneId: session.currentSceneId,
      engineState: engineSnapshot(state) as unknown as Prisma.InputJsonValue,
      level: c.level, xp: c.xp, maxHp: c.maxHp, currentHp: c.currentHp, tempHp: c.tempHp, hitDiceSpent: c.hitDiceSpent,
      deathSaveSuccesses: c.deathSaveSuccesses, deathSaveFailures: c.deathSaveFailures, exhaustion: c.exhaustion, heroicInspiration: c.heroicInspiration,
      cp: c.cp, sp: c.sp, ep: c.ep, gp: c.gp, pp: c.pp,
      items: { create: c.inventory.map((i) => ({ itemId: i.itemId, customName: i.customName, quantity: i.quantity, equipped: i.equipped, attuned: i.attuned, slot: i.slot, notes: i.notes })) },
      spellSlots: { create: c.spellSlots.map((s) => ({ slotLevel: s.slotLevel, max: s.max, used: s.used, isPact: s.isPact })) },
      conditions: { create: c.conditions.map((x) => ({ condition: x.condition, source: x.source, expiresAt: x.expiresAt })) },
      quests: { create: quests.map((q) => ({ questId: q.questId, status: q.status, completedObjectives: q.completedObjectives ?? Prisma.JsonNull })) },
      relations: { create: relations.map((r) => ({ npcId: r.npcId, targetType: r.targetType, targetId: r.targetId, attitude: r.attitude, notes: r.notes })) },
    },
  });
  const all = await db.gameCheckpoint.findMany({ where: { gameSessionId: sessionId }, select: { id: true, kind: true, createdAt: true } });
  const prune = checkpointsToPrune(all);
  if (prune.length) await db.gameCheckpoint.deleteMany({ where: { id: { in: prune } } });
  return cp;
}

/** Oturumun kayıtları (yeniden eskiye) ve her biri için dönmeyi engelleyen durum. */
export async function listCheckpoints(sessionId: string, characterId: string, ending: GamebookState["ending"]) {
  const [rows, otherLast, otherCombat] = await Promise.all([
    db.gameCheckpoint.findMany({ where: { gameSessionId: sessionId }, orderBy: { createdAt: "desc" }, select: { id: true, kind: true, label: true, createdAt: true } }),
    db.gameSession.findFirst({ where: { characterId, id: { not: sessionId } }, orderBy: { lastPlayedAt: "desc" }, select: { lastPlayedAt: true } }),
    db.combatSession.findFirst({ where: { status: "active", gameSessionId: { not: sessionId }, combatants: { some: { kind: "character", refId: characterId } } }, select: { id: true } }),
  ]);
  return rows.map((r) => ({
    id: r.id, kind: r.kind as CheckpointKind, label: r.label, createdAt: r.createdAt.toISOString(),
    blocked: restoreBlocker({ ending: ending?.kind ?? null, playedElsewhere: !!otherLast && otherLast.lastPlayedAt > r.createdAt, inCombatElsewhere: !!otherCombat }),
  }));
}

export type CheckpointSummary = Awaited<ReturnType<typeof listCheckpoints>>[number];

/** Elle kayıt (oyuncu isteği). */
export async function saveCheckpoint(userId: string, sessionId: string, mod: AdventureModule, state: GamebookState) {
  const session = await db.gameSession.findFirst({ where: { id: sessionId, ownerId: userId }, select: { currentSceneId: true } });
  if (!session) throw notFound("Macera");
  if (sessionLocks.has(sessionId)) throw new ApiError(409, "Önceki eylem hâlâ işleniyor.");
  sessionLocks.add(sessionId);
  try {
    const scene = sceneById(mod, session.currentSceneId ?? "");
    const cp = await createCheckpoint(sessionId, "manual", scene?.title ?? "Kayıt", state);
    await db.auditLog.create({ data: { userId, action: "gamebook.checkpoint.save", entityType: "GameSession", entityId: sessionId, data: { checkpointId: cp.id, sceneId: cp.sceneId } } });
  } finally {
    sessionLocks.delete(sessionId);
  }
}

/**
 * Kayda döner. Karakteri, envanteri, büyü yuvalarını, durumları, görev ilerlemesini, NPC tutumlarını ve oturumu kayıttaki
 * hâline getirir; süren savaş biter. Seviye düşürülmez (bkz. restoredVitals).
 */
export async function restoreCheckpoint(userId: string, sessionId: string, checkpointId: string, mod: AdventureModule, sceneJsonFor: (sceneId: string) => Prisma.InputJsonValue) {
  const session = await db.gameSession.findFirst({ where: { id: sessionId, ownerId: userId } });
  if (!session?.characterId) throw notFound("Macera");
  const cp = await db.gameCheckpoint.findFirst({ where: { id: checkpointId, gameSessionId: sessionId }, include: { items: true, spellSlots: true, conditions: true, quests: true, relations: true } });
  if (!cp) throw notFound("Kayıt");
  const state = session.flags as unknown as GamebookState | null;
  const summary = (await listCheckpoints(sessionId, session.characterId, state?.ending ?? null)).find((x) => x.id === cp.id);
  if (summary?.blocked) throw new ApiError(409, summary.blocked);
  const scene = sceneById(mod, cp.sceneId);
  if (!scene) throw new ApiError(409, "Bu kaydın sahnesi kampanyadan silinmiş.");
  if (sessionLocks.has(sessionId)) throw new ApiError(409, "Önceki eylem hâlâ işleniyor.");
  sessionLocks.add(sessionId);
  try {
    await db.$transaction(async (tx) => {
      await restoreCharacter(tx, session.characterId!, cp);
      await restoreProgress(tx, sessionId, cp);
      await tx.combatSession.updateMany({ where: { gameSessionId: sessionId, status: "active" }, data: { status: "ended" } });
      const engine = cp.engineState as unknown as GamebookState;
      await tx.gameSession.update({
        where: { id: sessionId },
        data: {
          status: "active", currentSceneId: cp.sceneId, inGameTime: scene.timeOfDay, scene: sceneJsonFor(cp.sceneId),
          flags: { ...engine, combat: null, ending: null } as unknown as Prisma.InputJsonValue, lastPlayedAt: new Date(),
        },
      });
      const detail = cp.kind === "auto" ? "Otomatik kayıt noktası" : "Elle alınan kayıt";
      await tx.storyEvent.create({ data: { gameSessionId: sessionId, type: "engine", summary: `Kayda dönüldü: ${cp.label}`, payload: { kind: "info", title: `Kayda dönüldü: ${cp.label}`, detail, tone: "neutral" }, visibility: "player" } });
      await tx.storyEvent.create({ data: { gameSessionId: sessionId, type: "narration", summary: scene.title, payload: { text: scene.text, title: scene.title, ...(scene.illustration ? { illustration: scene.illustration } : {}) }, visibility: "player" } });
      await tx.auditLog.create({ data: { userId, action: "gamebook.checkpoint.restore", entityType: "GameSession", entityId: sessionId, data: { checkpointId: cp.id, sceneId: cp.sceneId, kind: cp.kind } } });
    });
  } finally {
    sessionLocks.delete(sessionId);
  }
}

type FullCheckpoint = Prisma.GameCheckpointGetPayload<{ include: { items: true; spellSlots: true; conditions: true; quests: true; relations: true } }>;

async function restoreCharacter(tx: Tx, characterId: string, cp: FullCheckpoint) {
  const c = await tx.character.findUniqueOrThrow({ where: { id: characterId }, include: { spellSlots: true } });
  const vitals = restoredVitals(cp, c);
  await tx.character.update({
    where: { id: characterId },
    data: {
      ...vitals, tempHp: cp.tempHp, hitDiceSpent: Math.min(cp.hitDiceSpent, vitals.level), deathSaveSuccesses: 0, deathSaveFailures: 0,
      exhaustion: cp.exhaustion, heroicInspiration: cp.heroicInspiration, cp: cp.cp, sp: cp.sp, ep: cp.ep, gp: cp.gp, pp: cp.pp,
    },
  });
  // Eşyalar: katalogdan silinmiş bir eşyaya bağlı satır, bağı olmadan (özel adıyla) geri gelir.
  const ids = [...new Set(cp.items.map((i) => i.itemId).filter((x): x is string => !!x))];
  const alive = new Set((await tx.item.findMany({ where: { id: { in: ids } }, select: { id: true } })).map((i) => i.id));
  await tx.characterItem.deleteMany({ where: { characterId } });
  if (cp.items.length) {
    await tx.characterItem.createMany({
      data: cp.items.map((i) => ({ characterId, itemId: i.itemId && alive.has(i.itemId) ? i.itemId : null, customName: i.customName, quantity: i.quantity, equipped: i.equipped, attuned: i.attuned, slot: i.slot, notes: i.notes })),
    });
  }
  for (const s of restoredSlotUse(c.spellSlots, cp.spellSlots)) {
    await tx.characterSpellSlot.updateMany({ where: { characterId, slotLevel: s.slotLevel, isPact: s.isPact }, data: { used: s.used } });
  }
  await tx.characterCondition.deleteMany({ where: { characterId } });
  const conditions = cp.conditions.filter((x) => x.condition !== "unconscious");
  if (conditions.length) await tx.characterCondition.createMany({ data: conditions.map((x) => ({ characterId, condition: x.condition, source: x.source, expiresAt: x.expiresAt })) });
}

async function restoreProgress(tx: Tx, sessionId: string, cp: FullCheckpoint) {
  const questIds = [...new Set(cp.quests.map((q) => q.questId))];
  const npcIds = [...new Set(cp.relations.map((r) => r.npcId))];
  const [quests, npcs] = await Promise.all([
    tx.quest.findMany({ where: { id: { in: questIds } }, select: { id: true } }),
    tx.npc.findMany({ where: { id: { in: npcIds } }, select: { id: true } }),
  ]);
  const okQuest = new Set(quests.map((q) => q.id));
  const okNpc = new Set(npcs.map((n) => n.id));
  await tx.questProgress.deleteMany({ where: { gameSessionId: sessionId } });
  const qs = cp.quests.filter((q) => okQuest.has(q.questId));
  if (qs.length) {
    await tx.questProgress.createMany({ data: qs.map((q) => ({ gameSessionId: sessionId, questId: q.questId, status: q.status, completedObjectives: q.completedObjectives ?? Prisma.JsonNull })) });
  }
  await tx.npcRelationship.deleteMany({ where: { gameSessionId: sessionId } });
  const rs = cp.relations.filter((r) => okNpc.has(r.npcId));
  if (rs.length) {
    await tx.npcRelationship.createMany({ data: rs.map((r) => ({ gameSessionId: sessionId, npcId: r.npcId, targetType: r.targetType, targetId: r.targetId, attitude: r.attitude, notes: r.notes })) });
  }
}
