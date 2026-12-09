import "server-only";
// Kampanya oturum durumu: görev ilerlemesi (QuestProgress) ve NPC tutumları (NpcRelationship).
// Hazır macera motoru, AI DM araçları ve Canlı DM paneli aynı fonksiyonları kullanır.
import type { Prisma } from "@prisma/client";
import { attitudeOf, ATTITUDE_LABELS, baseAttitude, clampAttitude } from "@/engine/npc";
import type { QuestStatus } from "@/engine/gamebook";
import { db } from "@/server/db";

export const QUEST_STATUS_LABELS: Record<QuestStatus, string> = { unknown: "Bilinmiyor", active: "Aktif", completed: "Tamamlandı", failed: "Başarısız" };

async function sessionQuest(sessionId: string, questId: string) {
  const s = await db.gameSession.findUnique({ where: { id: sessionId }, select: { campaignId: true } });
  if (!s?.campaignId) return null;
  return db.quest.findFirst({ where: { id: questId, campaignId: s.campaignId }, include: { objectives: true } });
}

/** Görev durumunu yazar. Değişmediyse null; değiştiyse görev ve önceki durum. Tamamlanınca XP'yi çağıran verir. */
export async function setQuestStatus(sessionId: string, questId: string, status: Exclude<QuestStatus, "unknown">) {
  const quest = await sessionQuest(sessionId, questId);
  if (!quest) return null;
  const prev = await db.questProgress.findUnique({ where: { gameSessionId_questId: { gameSessionId: sessionId, questId } } });
  if (prev?.status === status) return null;
  await db.questProgress.upsert({
    where: { gameSessionId_questId: { gameSessionId: sessionId, questId } },
    create: { gameSessionId: sessionId, questId, status },
    update: { status },
  });
  return { quest, previous: (prev?.status ?? "unknown") as QuestStatus };
}

/** Görev hedefini tamamlar; görev bilinmiyorsa aktifleşir. Zaten tamamlanmışsa null. */
export async function completeObjective(sessionId: string, questId: string, objectiveId: string) {
  const quest = await sessionQuest(sessionId, questId);
  const objective = quest?.objectives.find((o) => o.id === objectiveId);
  if (!quest || !objective) return null;
  const prev = await db.questProgress.findUnique({ where: { gameSessionId_questId: { gameSessionId: sessionId, questId } } });
  const done = new Set(Array.isArray(prev?.completedObjectives) ? (prev!.completedObjectives as string[]) : []);
  if (done.has(objectiveId)) return null;
  done.add(objectiveId);
  const status = !prev || prev.status === "unknown" ? "active" : prev.status;
  await db.questProgress.upsert({
    where: { gameSessionId_questId: { gameSessionId: sessionId, questId } },
    create: { gameSessionId: sessionId, questId, status, completedObjectives: [...done] as Prisma.InputJsonValue },
    update: { status, completedObjectives: [...done] as Prisma.InputJsonValue },
  });
  const required = quest.objectives.filter((o) => !o.isOptional);
  return { quest, objective, allRequiredDone: required.length > 0 && required.every((o) => done.has(o.id)), activated: !prev || prev.status === "unknown" };
}

/** NPC'nin kahramana tutumunu değiştirir. */
export async function changeAttitude(sessionId: string, characterId: string, npcId: string, delta: number) {
  const s = await db.gameSession.findUnique({ where: { id: sessionId }, select: { campaignId: true } });
  const npc = s?.campaignId ? await db.npc.findFirst({ where: { id: npcId, campaignId: s.campaignId } }) : null;
  if (!npc) return null;
  const key = { npcId_gameSessionId_targetType_targetId: { npcId, gameSessionId: sessionId, targetType: "character", targetId: characterId } };
  const prev = await db.npcRelationship.findUnique({ where: key });
  const before = prev?.attitude ?? baseAttitude(npc.defaultAttitude);
  const after = clampAttitude(before + delta);
  await db.npcRelationship.upsert({
    where: key,
    create: { npcId, gameSessionId: sessionId, targetType: "character", targetId: characterId, attitude: after },
    update: { attitude: after },
  });
  return { npc, before, after, label: ATTITUDE_LABELS[attitudeOf(after)], labelChanged: attitudeOf(before) !== attitudeOf(after) };
}

/** Motor anlık görüntüsü için görev durumları. */
export async function sessionQuestStatuses(sessionId: string): Promise<Record<string, QuestStatus>> {
  const rows = await db.questProgress.findMany({ where: { gameSessionId: sessionId }, select: { questId: true, status: true } });
  return Object.fromEntries(rows.map((r) => [r.questId, r.status as QuestStatus]));
}

/**
 * Oyuncuya gösterilecek görev günlüğü: yalnızca başlamış görevler; gizli hedefler tamamlanınca görünür.
 * DM açıklaması ve gizli hedef metinleri istemciye gitmez.
 */
export async function playerQuestLog(sessionId: string) {
  const rows = await db.questProgress.findMany({
    where: { gameSessionId: sessionId, status: { not: "unknown" } },
    include: { quest: { include: { objectives: { orderBy: { order: "asc" } } } } },
    orderBy: { updatedAt: "desc" },
  });
  return rows.map((r) => {
    const done = new Set(Array.isArray(r.completedObjectives) ? (r.completedObjectives as string[]) : []);
    return {
      id: r.questId,
      name: r.quest.name,
      summary: r.quest.summary,
      kind: r.quest.kind,
      status: r.status as QuestStatus,
      objectives: r.quest.objectives.filter((o) => !o.isHidden || done.has(o.id)).map((o) => ({ id: o.id, description: o.description, optional: o.isOptional, done: done.has(o.id) })),
    };
  });
}

/** Oyuncunun tanıdığı NPC'ler (tutum kaydı olanlar) ve tutum etiketi. */
export async function playerNpcRelations(sessionId: string) {
  const rows = await db.npcRelationship.findMany({ where: { gameSessionId: sessionId, targetType: "character" }, include: { npc: { select: { name: true, occupation: true } } }, orderBy: { updatedAt: "desc" } });
  return rows.map((r) => ({ id: r.npcId, name: r.npc.name, occupation: r.npc.occupation, attitude: attitudeOf(r.attitude), label: ATTITUDE_LABELS[attitudeOf(r.attitude)] }));
}
