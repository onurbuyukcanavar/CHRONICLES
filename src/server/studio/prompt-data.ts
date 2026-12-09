import "server-only";
// Kampanyayı AI DM sistem istemine dönüştürmek için yükler (yalnızca sahibine; aksi 404).
import { ATTITUDE_LABELS, isAttitude } from "@/engine/npc";
import { notFound } from "@/server/api";
import { db } from "@/server/db";
import type { PromptCampaign } from "@/server/dm/prompt";

const ENDING_LABELS: Record<string, string> = { victory: "zafer", defeat: "yenilgi", neutral: "nötr" };

export async function promptCampaign(userId: string, campaignId: string): Promise<{ campaign: PromptCampaign; worldId: string | null }> {
  const c = await db.campaign.findFirst({
    where: { id: campaignId, ownerId: userId },
    include: {
      scenes: {
        orderBy: { createdAt: "asc" },
        include: { location: { select: { name: true } }, choices: { orderBy: { order: "asc" }, include: { outcomes: { include: { toScene: { select: { name: true } } } } } } },
      },
      npcs: { orderBy: { name: "asc" }, include: { location: { select: { name: true } } } },
      quests: { orderBy: { name: "asc" }, include: { objectives: { orderBy: { order: "asc" } }, giver: { select: { name: true } }, parent: { select: { name: true } } } },
    },
  });
  if (!c) throw notFound("Kampanya");
  return {
    worldId: c.worldId,
    campaign: {
      name: c.name, summary: c.summary, mainStory: c.mainStory, mainConflict: c.mainConflict, antagonist: c.antagonist, turningPoints: c.turningPoints, secrets: c.secrets,
      scenes: c.scenes.map((s) => ({
        name: s.name, location: s.location?.name ?? null, description: s.description, isStart: s.isStart, dmNotes: s.dmNotes, hiddenInfo: s.hiddenInfo,
        successConditions: s.successConditions, failureConditions: s.failureConditions,
        ending: s.endingKind ? `${ENDING_LABELS[s.endingKind] ?? s.endingKind}${s.endingTitle ? ` — ${s.endingTitle}` : ""}` : null,
        exits: s.choices.flatMap((ch) => ch.outcomes.filter((o) => o.toScene).map((o) => `"${ch.label}" → ${o.toScene!.name}`)),
      })),
      npcs: c.npcs.map((n) => ({
        name: n.name, occupation: n.occupation, personality: n.personality, speechStyle: n.speechStyle, motivation: n.motivation, secrets: n.secrets, knowledge: n.knowledge,
        attitude: isAttitude(n.defaultAttitude) ? ATTITUDE_LABELS[n.defaultAttitude] : n.defaultAttitude, location: n.location?.name ?? null,
      })),
      quests: c.quests.map((q) => ({
        name: q.name, kind: q.kind, summary: q.summary, description: q.description, giver: q.giver?.name ?? null, parent: q.parent?.name ?? null, xp: q.xpReward,
        objectives: q.objectives.map((o) => `${o.description}${o.isOptional ? " (isteğe bağlı)" : ""}${o.isHidden ? " (gizli)" : ""}`),
      })),
    },
  };
}
