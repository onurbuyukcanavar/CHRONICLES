import "server-only";
// Solo macera oturum servisi: macera oluşturma, oyuncu eylemi, zar atışı, sıkıştırma.
// Tüm AI çağrıları burada (sunucuda) yapılır; istemci yalnızca anlatım metni ve genel görünümü alır.
import { Prisma } from "@prisma/client";
import { DM_TOOLS, type DmToolInput } from "@/ai/dm-tools";
import {
  buildRollResultMessage, historyWeight, runLoop,
  type LoopEvent, type PendingRoll, type PublicEvent, type StoredMessage,
} from "@/ai/loop";
import { compactionThreshold, makeCaller, summarize } from "@/ai/provider";
import { AiProviderError } from "@/ai/provider-error";
import { credentialFor, isProviderId, PROVIDERS, resolveAi } from "@/ai/registry";
import type { ProviderId } from "@/ai/types";
import { ApiError, notFound } from "@/server/api";
import { getOwnedCharacter } from "@/server/characters";
import { db } from "@/server/db";
import { executeTool, resolvePlayerRoll, validateRoll, type DmContext } from "./execute";
import { promptCampaign } from "@/server/studio/prompt-data";
import { sessionLocks } from "@/server/locks";
import { monsterCatalog } from "@/server/codex/monsters";
import { buildSystemPrompt, type Difficulty, type PromptWorld, type Tone } from "./prompt";
import { dmStateText, OPENING_MARKER, publicView, SUMMARY_MARKER, type AdventureView } from "./state";

export type StreamEvent = LoopEvent | { type: "state"; view: AdventureView } | { type: "error"; message: string } | { type: "done" };

/** Aynı oturumda eşzamanlı iki tur çalışmasın (tek süreçli dağıtım için yeterli; çoklu örnekte DB kilidine taşınmalı). */
const running = sessionLocks;

async function requireAi(userId: string) {
  const ai = await resolveAi(userId);
  if (!ai) throw new ApiError(409, "Serbest macera için bir AI anlatıcı gerekli. Ayarlar'dan Claude ya da yerel model (Ollama) seç — veya AI gerektirmeyen bir Hazır Macera başlat.");
  if (!PROVIDERS[ai.provider].supported) throw new ApiError(409, `${PROVIDERS[ai.provider].label} için AI DM bağdaştırıcısı henüz yok. Ayarlar'dan Claude ya da Ollama seç.`);
  return ai;
}

/** Oturum hangi sağlayıcıyla başladıysa onunla sürer (eski oturumlar: anthropic). */
async function sessionAi(userId: string, session: { aiProvider: string | null; aiModel: string | null }) {
  const provider: ProviderId = isProviderId(session.aiProvider) ? session.aiProvider : "anthropic";
  const apiKey = await credentialFor(userId, provider);
  if (apiKey === null)
    throw new ApiError(409, `Bu macera ${PROVIDERS[provider].label} ile başlatıldı ama bu sağlayıcı artık yapılandırılmamış. Ayarlar'dan yeniden yapılandır.`);
  const model = session.aiModel ?? PROVIDERS[provider].models[0]?.id;
  if (!model) throw new ApiError(409, "Bu macera için model bilgisi eksik.");
  return { provider, apiKey, model };
}

export async function createAdventure(userId: string, input: { characterId: string; title: string; premise?: string; tone: Tone; difficulty: Difficulty; worldId?: string | null; campaignId?: string | null }) {
  const ai = await requireAi(userId);
  // Kampanya seçildiyse dünyası kampanyanınkidir (ayrı dünya seçimi yok sayılır)
  const camp = input.campaignId ? await promptCampaign(userId, input.campaignId) : null;
  const worldId = camp ? camp.worldId : input.worldId ?? null;
  const world = worldId ? await promptWorld(userId, worldId) : null;
  const character = await getOwnedCharacter(input.characterId, userId);
  if (character.deathSaveFailures >= 3) throw new ApiError(400, "Ölü bir karakterle maceraya çıkılamaz.");
  const [settings, items, monsters, lore] = await Promise.all([
    db.userSettings.findUnique({ where: { userId } }),
    db.item.findMany({ where: { ownerId: null, key: { not: null } }, select: { key: true }, orderBy: { key: "asc" } }),
    monsterCatalog(userId),
    db.encyclopediaEntry.findMany({ where: { ownerId: userId, OR: [{ worldId: null }, ...(worldId ? [{ worldId }] : [])] }, select: { title: true, category: true, summary: true }, orderBy: { title: "asc" } }),
  ]);
  const systemPrompt = buildSystemPrompt({
    character, premise: input.premise?.trim() || null, tone: input.tone, difficulty: input.difficulty,
    narrationStyle: settings?.narrationStyle ?? "balanced", itemKeys: items.map((i) => i.key!), world, campaign: camp?.campaign ?? null, monsters, lore,
  });
  const session = await db.gameSession.create({
    data: {
      ownerId: userId, characterId: character.id, mode: "solo", title: input.title.trim(), premise: input.premise?.trim() || null,
      tone: input.tone, difficulty: input.difficulty, systemPrompt, aiProvider: ai.provider, aiModel: ai.model, worldId, campaignId: input.campaignId ?? null,
    },
  });
  await db.auditLog.create({ data: { userId, action: "adventure.create", entityType: "GameSession", entityId: session.id, data: { characterId: character.id, provider: ai.provider, model: ai.model } } });
  return session;
}

/** Sahiplik doğrulanmış dünya → sistem istemi özeti. */
async function promptWorld(userId: string, worldId: string): Promise<PromptWorld> {
  const w = await db.world.findFirst({
    where: { id: worldId, ownerId: userId },
    select: {
      name: true, summary: true, description: true, atmosphere: true, history: true,
      locations: { orderBy: { name: "asc" }, select: { name: true, kind: true, summary: true, description: true, secrets: true, isHidden: true, linksFrom: { select: { kind: true, isHidden: true, to: { select: { name: true } } } } } },
    },
  });
  if (!w) throw notFound("Dünya");
  return {
    ...w,
    links: w.locations.flatMap((l) => l.linksFrom.map((k) => ({ from: l.name, to: k.to.name, kind: k.kind, isHidden: k.isHidden }))),
  };
}

type ActionKind = { kind: "opening" } | { kind: "action"; text: string } | { kind: "roll" };

/**
 * Ön kontroller (sahiplik, AI, kilit, bekleyen zar) akış başlamadan yapılır ki hatalar doğru HTTP koduyla dönsün.
 * Dönen `run` akış içinde çalışır ve kilidi her durumda bırakır.
 */
export async function prepareAction(userId: string, sessionId: string, action: ActionKind) {
  const session = await db.gameSession.findFirst({ where: { id: sessionId, ownerId: userId } });
  if (!session) throw notFound("Macera");
  if (session.mode !== "solo") throw new ApiError(409, "Bu bir AI DM macerası değil.");
  if (!session.characterId || !session.systemPrompt) throw new ApiError(409, "Bu macerada karakter yok.");
  if (session.status !== "active") throw new ApiError(409, "Bu macera tamamlanmış.");
  const ai = await sessionAi(userId, session);
  if (running.has(sessionId)) throw new ApiError(409, "Anlatıcı hâlâ önceki eylemi işliyor.");
  if (action.kind === "roll" && !session.pendingRoll) throw new ApiError(409, "Bekleyen bir zar atışı yok.");
  if (action.kind !== "roll" && session.pendingRoll) throw new ApiError(409, "Önce istenen zarı at.");
  if (action.kind === "opening" && (await db.dmMessage.count({ where: { gameSessionId: sessionId } })) > 0) throw new ApiError(409, "Macera zaten başladı.");

  running.add(sessionId);
  const characterId = session.characterId;
  const ctx: DmContext = { userId, sessionId, characterId };

  return async function run(send: (e: StreamEvent) => void) {
    try {
      let epoch = session.epoch;
      const rows = await db.dmMessage.findMany({ where: { gameSessionId: sessionId, epoch }, orderBy: { seq: "asc" } });
      let history: StoredMessage[] = rows.map((r) => ({ role: r.role as StoredMessage["role"], content: r.content as unknown as StoredMessage["content"] }));
      let seq = (await db.dmMessage.aggregate({ where: { gameSessionId: sessionId }, _max: { seq: true } }))._max.seq ?? -1;
      const append = async (m: StoredMessage) => {
        seq += 1;
        await db.dmMessage.create({ data: { gameSessionId: sessionId, epoch, seq, role: m.role, content: m.content as unknown as Prisma.InputJsonValue } });
      };
      const persistEvents = async (events: PublicEvent[] = []) => {
        for (const ev of events) {
          await db.storyEvent.create({ data: { gameSessionId: sessionId, type: "engine", summary: ev.title, payload: ev as unknown as Prisma.InputJsonValue, visibility: "player" } });
        }
      };
      const callModel = makeCaller({ provider: ai.provider, apiKey: ai.apiKey, model: ai.model, system: session.systemPrompt!, tools: DM_TOOLS });

      if (action.kind === "roll") {
        const pending = session.pendingRoll as unknown as PendingRoll;
        const { result, events } = await resolvePlayerRoll(ctx, pending.toolUseId, pending.input as DmToolInput<"request_roll">);
        await persistEvents(events);
        for (const ev of events) send({ type: "event", event: ev });
        await db.gameSession.update({ where: { id: sessionId }, data: { pendingRoll: Prisma.DbNull } });
        const msg = buildRollResultMessage(pending, result);
        await append(msg);
        history.push(msg);
      } else {
        let summary: string | null = null;
        if (action.kind === "action" && historyWeight(history) > compactionThreshold(ai.provider)) {
          send({ type: "notice", message: "Anlatıcı önceki bölümleri hafızasına işliyor…" });
          summary = await summarize(
            callModel,
            history,
            "[DM NOTU İSTEĞİ] Bu noktaya kadarki macerayı, sohbet geçmişi silinecekmiş gibi eksiksiz bir DM notu olarak özetle: önemli olaylar, NPC'ler ve ilişkiler, açık hikâye iplikleri, karakterin aldığı kararlar, bulunan eşyalar, gizli bilgiler ve şu anki sahne. Araç çağırma; yalnızca özet metni yaz.",
          );
          await db.memoryRecord.create({ data: { gameSessionId: sessionId, kind: "summary", content: summary, importance: 5 } });
          epoch += 1;
          await db.gameSession.update({ where: { id: sessionId }, data: { epoch } });
          history = [];
        }
        const character = await getOwnedCharacter(characterId, userId);
        const text = action.kind === "opening" ? `${OPENING_MARKER} Macerayı başlat.` : action.text;
        const user: StoredMessage = summary
          ? { role: "user", content: [{ type: "text", text: `${SUMMARY_MARKER}\n${summary}` }, { type: "text", text }] }
          : { role: "user", content: text };
        const state: StoredMessage = { role: "system", content: await dmStateText(sessionId, character) };
        await append(user);
        await append(state);
        history.push(user, state);
      }

      const result = await runLoop(history, {
        callModel,
        append,
        emit: send,
        validateRoll: (input) => validateRoll(ctx, input as DmToolInput<"request_roll">),
        executeTool: async (name, input) => {
          const out = await executeTool(ctx, name, input);
          await persistEvents(out.events);
          return out;
        },
      });
      await db.gameSession.update({
        where: { id: sessionId },
        data: { lastPlayedAt: new Date(), ...(result.status === "awaiting_roll" ? { pendingRoll: result.pending as unknown as Prisma.InputJsonValue } : {}) },
      });
      const view = await publicView(sessionId, userId);
      if (view) send({ type: "state", view });
      send({ type: "done" });
    } catch (e) {
      const message = e instanceof AiProviderError || e instanceof ApiError ? e.message : "Beklenmeyen bir hata oluştu.";
      if (!(e instanceof AiProviderError || e instanceof ApiError)) console.error("[dm]", e);
      send({ type: "error", message });
      const view = await publicView(sessionId, userId).catch(() => null);
      if (view) send({ type: "state", view });
    } finally {
      running.delete(sessionId);
    }
  };
}

/** NDJSON akışı: her satır bir StreamEvent. */
export function ndjsonResponse(run: (send: (e: StreamEvent) => void) => Promise<void>) {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (e: StreamEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(e) + "\n"));
        } catch {
          open = false; // istemci ayrıldı; tur sunucuda tamamlanmaya devam eder (geçmiş tutarlı kalır)
        }
      };
      await run(send);
      if (open) controller.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" } });
}
