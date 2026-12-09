import "server-only";
// Macera Atölyesi servisi: AI önerisi üretme (yalnızca DM düğmeye basınca, tek araç çağrısı), taslak saklama,
// önizleme sonrası kabul (düzenlenmiş hâliyle, Stüdyo servisleri üzerinden) ya da ret. Kabul edilmeyen öneri oyuna girmez.
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import type { DmToolDef } from "@/ai/dm-tools";
import type { ContentBlock, StoredMessage } from "@/ai/loop";
import { makeCaller } from "@/ai/provider";
import { AiProviderError } from "@/ai/provider-error";
import { PROVIDERS, resolveAi } from "@/ai/registry";
import { encounterDifficulty, ENCOUNTER_DIFFICULTY_LABELS, formatCr } from "@/engine/encounter";
import { validateMonsterDef } from "@/engine/codex";
import { ApiError, notFound } from "@/server/api";
import { db } from "@/server/db";
import { createMonster, inputToDef, monsterCatalog, monsterInputSchema, monsterLookup } from "@/server/codex/monsters";
import { auditStudio, LIMITS, createCampaign, createEncounter, createNpc, createQuest, createScene, getOwnedCampaign, updateCampaign, updateNpc, updateScene } from "@/server/studio/service";
import {
  MAX_ATTEMPTS, monsterSuggestionToInput, SKILL_KEY_SET, PAYLOAD_TOOL_SCHEMAS, parsePayload, toolNameFor, WORKSHOP_INSTRUCTIONS, WORKSHOP_KIND_INFO,
  WORKSHOP_KINDS, WORKSHOP_SYSTEM, type WorkshopKind, type WorkshopPayload,
} from "./kinds";

/** Gereksiz AI maliyetine karşı: kullanıcı başına saatlik öneri sınırı */
export const DRAFTS_PER_HOUR = 30;
const MAX_CHOICES_PER_SCENE = 12;

export const generateSchema = z
  .object({
    kind: z.enum(WORKSHOP_KINDS),
    campaignId: z.string().max(40).nullable().optional(),
    targetId: z.string().max(40).nullable().optional(),
    prompt: z.string().trim().max(1000).optional(),
  })
  .strict();

export const acceptSchema = z
  .object({
    payload: z.unknown(),
    /** idea: seçilen fikir; npc/quest/encounter/branches/endings: kabul edilen öğelerin indeksleri */
    pick: z.array(z.number().int().min(0).max(10)).max(10).optional(),
  })
  .strict();

// ─────────────────────────────── bağlam ───────────────────────────────

const clip = (s: string | null | undefined, n: number) => (s ? (s.length > n ? s.slice(0, n) + "…" : s) : "");

async function campaignContext(userId: string, campaignId: string) {
  const c = await db.campaign.findFirst({
    where: { id: campaignId, ownerId: userId },
    include: {
      scenes: { orderBy: { createdAt: "asc" }, include: { choices: { orderBy: { order: "asc" }, select: { label: true } } } },
      npcs: { orderBy: { name: "asc" } },
      quests: { include: { objectives: true } },
      encounters: { include: { monsters: { include: { monster: { select: { name: true, key: true } } } } } },
      world: { select: { name: true, summary: true, locations: { select: { name: true, kind: true }, take: 40 } } },
    },
  });
  if (!c) throw notFound("Kampanya");
  const lines = [
    `# Kampanya: ${c.name}`,
    c.genre && `Tür: ${c.genre}`,
    c.theme && `Tema: ${c.theme}`,
    c.tone && `Ton/atmosfer: ${c.tone}`,
    `Önerilen seviye: ${c.recommendedLevel} · Zorluk: ${c.difficulty}`,
    c.summary && `Özet: ${clip(c.summary, 600)}`,
    c.mainStory && `Ana hikâye: ${clip(c.mainStory, 1500)}`,
    c.mainConflict && `Ana çatışma: ${clip(c.mainConflict, 600)}`,
    c.antagonist && `Antagonist: ${clip(c.antagonist, 600)}`,
    c.turningPoints && `Dönüm noktaları: ${clip(c.turningPoints, 800)}`,
    c.secrets && `Sırlar (DM): ${clip(c.secrets, 800)}`,
    c.world && `Dünya: ${c.world.name}${c.world.summary ? ` — ${clip(c.world.summary, 300)}` : ""}${c.world.locations.length ? `\nMekânlar: ${c.world.locations.map((l) => l.name).join(", ")}` : ""}`,
    `## Sahneler`,
    ...c.scenes.map((s) => `- ${s.name}${s.isStart ? " [başlangıç]" : ""}${s.endingKind ? ` [son: ${s.endingKind}]` : ""}: ${clip(s.description, 200)}${s.choices.length ? ` (seçenekler: ${s.choices.map((x) => x.label).join(" / ")})` : ""}`),
    `## NPC'ler`,
    ...(c.npcs.length ? c.npcs.map((n) => `- ${n.name}${n.occupation ? ` (${n.occupation})` : ""}: ${clip(n.personality, 160)}`) : ["(yok)"]),
    `## Görevler`,
    ...(c.quests.length ? c.quests.map((q) => `- ${q.name} [${q.kind}]: ${clip(q.summary, 160)} — hedefler: ${q.objectives.map((o) => o.description).join("; ")}`) : ["(yok)"]),
    `## Karşılaşmalar`,
    ...(c.encounters.length ? c.encounters.map((e) => `- ${e.name}: ${e.monsters.map((m) => `${m.count}× ${m.monster.name}`).join(", ")}`) : ["(yok)"]),
  ].filter(Boolean);
  return { campaign: c, text: lines.join("\n") };
}

async function targetContext(userId: string, kind: WorkshopKind, campaignId: string | null, targetId: string | null | undefined) {
  const need = WORKSHOP_KIND_INFO[kind].target;
  if (need === "scene" || (kind === "endings" && targetId)) {
    if (!targetId) throw new ApiError(400, "Bir sahne seç.");
    const s = await db.scene.findFirst({ where: { id: targetId, campaignId: campaignId ?? undefined, campaign: { ownerId: userId } }, include: { choices: { select: { label: true } } } });
    if (!s) throw notFound("Sahne");
    return { id: s.id, text: `# Seçili sahne: ${s.name}\n${clip(s.description, 1500)}\nVar olan seçenekler: ${s.choices.map((c) => c.label).join(" / ") || "(yok)"}${s.dmNotes ? `\nDM notları: ${clip(s.dmNotes, 600)}` : ""}` };
  }
  if (need === "npc") {
    if (!targetId) throw new ApiError(400, "Bir NPC seç.");
    const n = await db.npc.findFirst({ where: { id: targetId, campaignId: campaignId ?? undefined, ownerId: userId } });
    if (!n) throw notFound("NPC");
    return {
      id: n.id,
      text: `# Seçili NPC: ${n.name}\n${[n.occupation && `Meslek: ${n.occupation}`, n.personality && `Kişilik: ${n.personality}`, n.speechStyle && `Konuşma tarzı: ${n.speechStyle}`, n.motivation && `Motivasyon: ${n.motivation}`, n.secrets && `Sırları: ${n.secrets}`, n.dialogue && `Var olan replikler: ${clip(n.dialogue, 600)}`].filter(Boolean).join("\n")}`,
    };
  }
  return null;
}

// ─────────────────────────────── üretim ───────────────────────────────

function findToolInput(content: ContentBlock[], name: string): { id: string; input: unknown } | null {
  const b = content.find((x) => x.type === "tool_use" && x.name === name);
  return b ? { id: b.id as string, input: b.input } : null;
}

export async function generateDraft(userId: string, input: z.infer<typeof generateSchema>) {
  const info = WORKSHOP_KIND_INFO[input.kind];
  const campaignId = input.campaignId ?? null;
  if (info.target !== "none" && !campaignId) throw new ApiError(400, "Bu öneri türü için bir kampanya gerekli.");
  const ai = await resolveAi(userId);
  if (!ai) throw new ApiError(409, "AI önerileri için Ayarlar'dan Claude ya da yerel model (Ollama) seç. Atölyenin geri kalanı AI olmadan da çalışır.");
  if (!PROVIDERS[ai.provider].supported) throw new ApiError(409, `${PROVIDERS[ai.provider].label} için bağdaştırıcı henüz yok.`);
  const since = new Date(Date.now() - 3600_000);
  if ((await db.workshopDraft.count({ where: { ownerId: userId, createdAt: { gte: since } } })) >= DRAFTS_PER_HOUR)
    throw new ApiError(429, `Saatte en fazla ${DRAFTS_PER_HOUR} AI önerisi üretilebilir. Biraz sonra tekrar dene.`);

  const ctx = campaignId ? await campaignContext(userId, campaignId) : null;
  const target = await targetContext(userId, input.kind, campaignId, input.targetId);
  const needsMonsters = input.kind === "encounter";
  const monsters = needsMonsters ? await monsterCatalog(userId) : [];
  const context = [
    ctx?.text,
    target?.text,
    needsMonsters && `# Canavar listesi (anahtar: ad, KD, XP)\n${monsters.map((m) => `- ${m.key}: ${m.name}, KD ${formatCr(m.cr)}, ${m.xp} XP`).join("\n")}`,
  ].filter(Boolean).join("\n\n");

  const tool = { name: toolNameFor(input.kind), description: `${info.label} önerisini bu araçla ver.`, input_schema: PAYLOAD_TOOL_SCHEMAS[input.kind] } as unknown as DmToolDef;
  const call = makeCaller({ provider: ai.provider, apiKey: ai.apiKey, model: ai.model, system: `${WORKSHOP_SYSTEM}\n\n${context || "(Henüz kampanya yok.)"}`, tools: [tool] });
  const messages: StoredMessage[] = [{ role: "user", content: `${WORKSHOP_INSTRUCTIONS[input.kind]}${input.prompt ? `\n\nDM'in isteği: ${input.prompt}` : ""}\n\nYanıtını ${tool.name} aracıyla ver.` }];

  let payload: unknown = null;
  let lastErrors: string[] = [];
  for (let attempt = 0; attempt < MAX_ATTEMPTS && payload === null; attempt++) {
    let turn;
    try {
      turn = await call(messages, () => {});
    } catch (e) {
      if (e instanceof AiProviderError) throw new ApiError(e.status && e.status >= 400 && e.status < 600 ? 502 : 502, e.message);
      throw e;
    }
    if (turn.stopReason === "refusal") throw new ApiError(422, "AI bu isteği yanıtlamayı reddetti. İsteği değiştirip tekrar dene.");
    const found = findToolInput(turn.content, tool.name);
    if (!found) {
      lastErrors = ["Model öneri aracını çağırmadı."];
      messages.push({ role: "assistant", content: turn.content }, { role: "user", content: `Lütfen yalnızca ${tool.name} aracını çağırarak yanıt ver.` });
      continue;
    }
    const parsed = parsePayload(input.kind, found.input);
    if (parsed.ok) payload = parsed.value;
    else {
      lastErrors = parsed.errors;
      messages.push(
        { role: "assistant", content: turn.content },
        { role: "user", content: [{ type: "tool_result", tool_use_id: found.id, is_error: true, content: `Geçersiz öneri: ${parsed.errors.slice(0, 8).join("; ")}. Düzeltip aracı yeniden çağır.` }] },
      );
    }
  }
  if (payload === null) throw new ApiError(502, "AI geçerli bir öneri üretemedi. Tekrar dene ya da isteği sadeleştir.", lastErrors.slice(0, 10));

  const draft = await db.workshopDraft.create({
    data: {
      ownerId: userId, campaignId, kind: input.kind, targetId: target?.id ?? null, prompt: input.prompt || null,
      payload: payload as Prisma.InputJsonValue, provider: ai.provider, model: ai.model,
    },
  });
  await db.auditLog.create({ data: { userId, action: "workshop.generate", entityType: "WorkshopDraft", entityId: draft.id, data: { kind: input.kind, campaignId, provider: ai.provider, model: ai.model } } });
  return draftView(userId, draft);
}

// ─────────────────────────────── önizleme ───────────────────────────────

type DraftRow = NonNullable<Awaited<ReturnType<typeof db.workshopDraft.findFirst>>>;

/** Öneri + motorun önizleme notları (karşılaşma zorluğu, canavar doğrulaması, bilinmeyen anahtarlar). */
export async function draftView(userId: string, d: DraftRow) {
  const notes: string[] = [];
  if (d.kind === "encounter" && d.status === "pending") {
    const p = d.payload as WorkshopPayload<"encounter">;
    const lookup = await monsterLookup(userId);
    const level = d.campaignId ? (await db.campaign.findUnique({ where: { id: d.campaignId }, select: { recommendedLevel: true } }))?.recommendedLevel ?? 1 : 1;
    p.encounters.forEach((e, i) => {
      const unknown = e.monsters.filter((m) => !lookup[m.key]).map((m) => m.key);
      if (unknown.length) notes.push(`#${i + 1} “${e.name}”: bilinmeyen canavar anahtarı (${unknown.join(", ")}) — düzenleyip düzelt.`);
      else {
        const r = encounterDifficulty(e.monsters, level, 1, lookup);
        notes.push(`#${i + 1} “${e.name}”: ${level}. seviye tek kahraman için ${ENCOUNTER_DIFFICULTY_LABELS[r.rating]} (${r.xp} XP).`);
      }
    });
  }
  if (d.kind === "monster" && d.status === "pending") {
    const input = monsterInputSchema.safeParse(monsterSuggestionToInput((d.payload as WorkshopPayload<"monster">).monster));
    if (!input.success) notes.push(...input.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
    else notes.push(...validateMonsterDef(inputToDef("hb-onizleme", input.data)));
  }
  return { id: d.id, kind: d.kind, label: WORKSHOP_KIND_INFO[d.kind as WorkshopKind]?.label ?? d.kind, campaignId: d.campaignId, targetId: d.targetId, prompt: d.prompt, status: d.status, payload: d.payload, applied: d.applied, provider: d.provider, model: d.model, createdAt: d.createdAt, notes };
}

export async function listDrafts(userId: string, opts: { campaignId?: string | null; kinds?: WorkshopKind[] }) {
  const rows = await db.workshopDraft.findMany({
    where: { ownerId: userId, ...(opts.campaignId !== undefined ? { campaignId: opts.campaignId } : {}), ...(opts.kinds ? { kind: { in: opts.kinds } } : {}) },
    orderBy: { createdAt: "desc" },
    take: 40,
  });
  return Promise.all(rows.map((r) => draftView(userId, r)));
}

async function ownedDraft(userId: string, id: string) {
  const d = await db.workshopDraft.findFirst({ where: { id, ownerId: userId } });
  if (!d) throw notFound("Öneri");
  if (d.status !== "pending") throw new ApiError(409, "Bu öneri zaten karara bağlanmış.");
  return d;
}

export async function rejectDraft(userId: string, id: string) {
  const d = await ownedDraft(userId, id);
  await db.workshopDraft.update({ where: { id }, data: { status: "rejected", decidedAt: new Date() } });
  await db.auditLog.create({ data: { userId, action: "workshop.reject", entityType: "WorkshopDraft", entityId: id, data: { kind: d.kind } } });
}

// ─────────────────────────────── kabul ───────────────────────────────

const orNull = (s: string | undefined | null) => (s && s.trim() ? s.trim() : null);
const appendText = (cur: string | null, add: string, max: number) => (cur ? `${cur}\n\n${add}` : add).slice(0, max);

/** Kabul: DM'in düzenlediği yük yeniden doğrulanır ve Stüdyo servisleriyle (sahiplik, sınırlar, denetim kaydı) uygulanır. */
export async function acceptDraft(userId: string, id: string, body: z.infer<typeof acceptSchema>) {
  const d = await ownedDraft(userId, id);
  const kind = d.kind as WorkshopKind;
  const parsed = parsePayload(kind, body.payload ?? d.payload);
  if (!parsed.ok) throw new ApiError(422, "Öneri geçersiz; alanları düzelt.", parsed.errors);
  const pickSet = body.pick ? new Set(body.pick) : null;
  const picked = <T,>(list: T[]) => list.filter((_, i) => !pickSet || pickSet.has(i));
  const cid = d.campaignId;
  const needCampaign = async () => {
    if (!cid) throw new ApiError(409, "Bu öneri bir kampanyaya bağlı değil.");
    return getOwnedCampaign(cid, userId);
  };
  await preflight(userId, kind, cid, parsed.value, picked);
  const applied: Record<string, unknown> = {};

  switch (kind) {
    case "idea": {
      const p = parsed.value as WorkshopPayload<"idea">;
      const idea = p.ideas[body.pick?.[0] ?? 0];
      if (!idea) throw new ApiError(400, "Bir fikir seç.");
      const fields = { summary: orNull(idea.pitch), mainConflict: orNull(idea.conflict), antagonist: orNull(idea.antagonist), genre: orNull(idea.genre), theme: orNull(idea.theme), playerIntro: orNull(idea.hook) };
      if (cid) {
        await needCampaign();
        await updateCampaign(userId, cid, { name: idea.name, ...fields });
        applied.campaignId = cid;
      } else {
        const c = await createCampaign(userId, { name: idea.name });
        await updateCampaign(userId, c.id, fields);
        applied.campaignId = c.id;
      }
      break;
    }
    case "story": {
      await needCampaign();
      const p = parsed.value as WorkshopPayload<"story">;
      const patch = Object.fromEntries(Object.entries(p).filter(([, v]) => v && v.trim()).map(([k, v]) => [k, v.trim()]));
      await updateCampaign(userId, cid!, patch);
      applied.fields = Object.keys(patch);
      break;
    }
    case "npc": {
      await needCampaign();
      const ids: string[] = [];
      for (const n of picked((parsed.value as WorkshopPayload<"npc">).npcs)) {
        const { dialogue, ...rest } = n;
        const data = Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, typeof v === "string" ? orNull(v) : v])) as typeof rest;
        const npc = await createNpc(userId, cid!, { ...data, name: n.name, defaultAttitude: n.defaultAttitude, dialogue: dialogue.length ? dialogue.map((l) => `• ${l}`).join("\n") : null });
        ids.push(npc.id);
      }
      applied.npcIds = ids;
      break;
    }
    case "quest": {
      await needCampaign();
      const npcs = await db.npc.findMany({ where: { campaignId: cid! }, select: { id: true, name: true } });
      const norm = (x: string) => x.trim().toLocaleLowerCase("tr");
      const ids: string[] = [];
      for (const q of picked((parsed.value as WorkshopPayload<"quest">).quests)) {
        const giver = q.giver ? npcs.find((n) => norm(n.name) === norm(q.giver)) : undefined;
        const quest = await createQuest(userId, cid!, {
          name: q.name, kind: q.kind, summary: orNull(q.summary), description: orNull(q.description), xpReward: q.xpReward, giverNpcId: giver?.id ?? null,
          objectives: q.objectives.map((o) => ({ description: o.description, isOptional: o.optional, isHidden: o.hidden })),
        });
        ids.push(quest.id);
      }
      applied.questIds = ids;
      break;
    }
    case "encounter": {
      await needCampaign();
      const ids: string[] = [];
      for (const e of picked((parsed.value as WorkshopPayload<"encounter">).encounters)) {
        const enc = await createEncounter(userId, cid!, { name: e.name, description: orNull(e.description), monsters: e.monsters });
        ids.push(enc.id);
      }
      applied.encounterIds = ids;
      break;
    }
    case "secrets": {
      const c = await needCampaign();
      const list = (parsed.value as WorkshopPayload<"secrets">).secrets;
      await updateCampaign(userId, cid!, { secrets: appendText(c.secrets, list.map((s) => `• ${s}`).join("\n"), 6000) });
      applied.count = list.length;
      break;
    }
    case "dialogue": {
      await needCampaign();
      const npc = await db.npc.findFirst({ where: { id: d.targetId ?? "", campaignId: cid! } });
      if (!npc) throw notFound("NPC");
      const lines = (parsed.value as WorkshopPayload<"dialogue">).lines.map((l) => `• (${l.situation}) “${l.line}”`).join("\n");
      await updateNpc(userId, cid!, npc.id, { dialogue: appendText(npc.dialogue, lines, 3000) });
      applied.npcId = npc.id;
      break;
    }
    case "scene": {
      await needCampaign();
      const p = parsed.value as WorkshopPayload<"scene">;
      const scene = await db.scene.findFirst({ where: { id: d.targetId ?? "", campaignId: cid! } });
      if (!scene) throw notFound("Sahne");
      await updateScene(userId, cid!, scene.id, {
        description: p.description, mood: p.mood, lightLevel: p.lightLevel, timeOfDay: p.timeOfDay, weather: p.weather || null,
        ...(p.possibleEvents ? { possibleEvents: appendText(scene.possibleEvents, p.possibleEvents, 4000) } : {}),
        ...(p.dmNotes ? { dmNotes: appendText(scene.dmNotes, p.dmNotes, 6000) } : {}),
      });
      applied.sceneId = scene.id;
      break;
    }
    case "branches":
    case "endings": {
      await needCampaign();
      applied.sceneIds = await applyBranches(userId, cid!, d.targetId, kind, parsed.value, picked);
      break;
    }
    case "review":
      applied.noted = true;
      break;
    case "monster": {
      const input = monsterInputSchema.safeParse(monsterSuggestionToInput((parsed.value as WorkshopPayload<"monster">).monster));
      if (!input.success) throw new ApiError(422, "Canavar geçersiz; alanları düzelt.", input.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`));
      const m = await createMonster(userId, input.data);
      applied.monsterKey = m.key;
      break;
    }
  }

  await db.workshopDraft.update({ where: { id }, data: { status: "accepted", decidedAt: new Date(), payload: parsed.value as Prisma.InputJsonValue, applied: applied as Prisma.InputJsonValue } });
  await db.auditLog.create({ data: { userId, action: "workshop.accept", entityType: "WorkshopDraft", entityId: id, data: { kind, applied } as Prisma.InputJsonValue } });
  return { applied };
}

/**
 * Çok öğeli kabulde yarım kalmayı önler: öğeler tek tek Stüdyo servisleriyle eklendiği için, sınırlar ve canavar
 * anahtarları önceden denetlenir; biri geçersizse hiçbiri eklenmez (öneri beklemede kalır, DM düzeltip yeniden dener).
 */
async function preflight(userId: string, kind: WorkshopKind, cid: string | null, value: unknown, picked: <T>(l: T[]) => T[]) {
  if (!cid) return;
  const room = async (what: "npcs" | "quests" | "encounters" | "scenes", n: number, label: string) => {
    const count = what === "npcs" ? await db.npc.count({ where: { campaignId: cid } })
      : what === "quests" ? await db.quest.count({ where: { campaignId: cid } })
      : what === "encounters" ? await db.encounter.count({ where: { campaignId: cid } })
      : await db.scene.count({ where: { campaignId: cid } });
    if (count + n > LIMITS[what]) throw new ApiError(409, `Bir kampanyada en fazla ${LIMITS[what]} ${label} olabilir; ${Math.max(0, LIMITS[what] - count)} yer kaldı.`);
  };
  switch (kind) {
    case "npc": return room("npcs", picked((value as WorkshopPayload<"npc">).npcs).length, "NPC");
    case "quest": return room("quests", picked((value as WorkshopPayload<"quest">).quests).length, "görev");
    case "branches": return room("scenes", picked((value as WorkshopPayload<"branches">).options).length, "sahne");
    case "endings": return room("scenes", picked((value as WorkshopPayload<"endings">).endings).length, "sahne");
    case "encounter": {
      const list = picked((value as WorkshopPayload<"encounter">).encounters);
      await room("encounters", list.length, "karşılaşma");
      const lookup = await monsterLookup(userId);
      const unknown = [...new Set(list.flatMap((e) => e.monsters.map((m) => m.key)).filter((k) => !lookup[k]))];
      if (unknown.length) throw new ApiError(400, `Bilinmeyen canavar: ${unknown.join(", ")}. Anahtarı düzelt ya da o karşılaşmayı seçimden çıkar.`);
      return;
    }
  }
}

/** Dallanan yollar / sonlar: yeni sahneleri oluşturur ve (varsa) hedef sahneye o sahnelere giden seçenekleri ekler. */
async function applyBranches(userId: string, campaignId: string, targetId: string | null, kind: "branches" | "endings", value: unknown, picked: <T>(l: T[]) => T[]) {
  const target = targetId ? await db.scene.findFirst({ where: { id: targetId, campaignId }, include: { choices: { select: { order: true } } } }) : null;
  if (kind === "branches" && !target) throw notFound("Sahne");
  if (target?.endingKind) throw new ApiError(409, "Son sahnesine seçenek eklenemez; önce sahnenin son işaretini kaldır.");
  const items =
    kind === "branches"
      ? picked((value as WorkshopPayload<"branches">).options).map((o) => ({ label: o.label, name: o.sceneName, description: o.sceneDescription, mood: o.mood, ending: null as null | { kind: "victory" | "defeat" | "neutral"; title: string }, check: o.kind === "check" ? o : null }))
      : picked((value as WorkshopPayload<"endings">).endings).map((e) => ({ label: e.label, name: e.title, description: e.description, mood: (e.kind === "defeat" ? "somber" : e.kind === "victory" ? "festive" : "calm") as "somber" | "festive" | "calm", ending: { kind: e.kind, title: e.title }, check: null }));
  if (!items.length) throw new ApiError(400, "En az bir öğe seç.");
  if (target && target.choices.length + items.length > MAX_CHOICES_PER_SCENE) throw new ApiError(409, `Sahnede en fazla ${MAX_CHOICES_PER_SCENE} seçenek olabilir.`);
  const baseX = target?.nodeX ?? 200;
  const baseY = target?.nodeY ?? 120;
  // Grafikte yeni kutuları var olanların üstüne bindirme: boş bir yer bulana dek aşağı kaydır.
  const taken = (await db.scene.findMany({ where: { campaignId }, select: { nodeX: true, nodeY: true } })).filter((p) => p.nodeX != null && p.nodeY != null) as { nodeX: number; nodeY: number }[];
  const place = (x: number, y: number) => {
    let ny = Math.max(20, Math.round(y));
    while (taken.some((p) => Math.abs(p.nodeX - x) < 180 && Math.abs(p.nodeY - ny) < 64)) ny += 70;
    taken.push({ nodeX: x, nodeY: ny });
    return ny;
  };
  const created: string[] = [];
  for (const [i, it] of items.entries()) {
    const x = baseX + 240;
    const s = await createScene(userId, campaignId, {
      name: it.name, description: it.description, mood: it.mood,
      nodeX: x, nodeY: place(x, baseY + (i - (items.length - 1) / 2) * 110),
      ...(it.ending ? { endingKind: it.ending.kind, endingTitle: it.ending.title } : {}),
    });
    created.push(s.id);
  }
  if (target) {
    let order = Math.max(-1, ...target.choices.map((c) => c.order)) + 1;
    await db.$transaction(async (tx) => {
      for (const [i, it] of items.entries()) {
        const skill = it.check?.skill && SKILL_KEY_SET.has(it.check.skill) ? it.check.skill : null;
        const isCheck = !!it.check && !!skill;
        await tx.sceneChoice.create({
          data: {
            sceneId: target.id, order: order++, label: it.label, kind: isCheck ? "check" : "plain", once: isCheck,
            ...(isCheck ? { checkKind: "check", skill, dc: it.check!.dc } : {}),
            outcomes: {
              create: isCheck
                ? [{ kind: "success", toSceneId: created[i] }, { kind: "failure", text: it.check!.failureText || "Olmadı; başka bir yol denemelisin." }]
                : [{ kind: "default", toSceneId: created[i] }],
            },
          },
        });
      }
    });
    await db.campaign.update({ where: { id: campaignId }, data: { status: "draft" } });
    await auditStudio(userId, "scene.choices", target.id, { campaignId, source: `workshop.${kind}` });
  }
  return created;
}


// ─────────────────────────────── hızlı karar (AI'sız) ───────────────────────────────

export const quickBranchSchema = z
  .object({
    sceneId: z.string().min(1).max(40),
    options: z.array(z.object({ label: z.string().trim().min(1).max(120), sceneName: z.string().trim().min(1).max(80) }).strict()).min(2).max(4),
  })
  .strict();

/** Seçili sahneye A/B/C/D kararı: her seçenek için yeni bir sahne ve ona giden seçim oluşturur. */
export async function quickBranch(userId: string, campaignId: string, input: z.infer<typeof quickBranchSchema>) {
  await getOwnedCampaign(campaignId, userId);
  const value = { options: input.options.map((o) => ({ label: o.label, sceneName: o.sceneName, sceneDescription: "", mood: "calm", kind: "plain", skill: "", dc: 12, failureText: "" })) };
  return applyBranches(userId, campaignId, input.sceneId, "branches", value, (l) => l);
}
