import "server-only";
import { isSceneSketch, type SceneSketchKey } from "@/content/sketches";
// İki görünüm: (1) DM'e her eylemden sonra giden tam durum (gizli bilgiler dahil),
// (2) oyuncuya giden genel görünüm (canavar CP'si yerine sağlık kademesi, gizli hafıza ve DM verisi yok).
import type { Prisma } from "@prisma/client";
import { CONDITIONS, type Condition } from "@/content/srd/core";
import { CLASSES } from "@/content/srd/classes";
import { SPECIES } from "@/content/srd/species";
import { activeCombatant, healthBucket, HEALTH_BUCKET_LABELS } from "@/engine/encounter";
import { visibleText, type PendingRoll, type PublicEvent, type StoredMessage } from "@/ai/loop";
import type { DmToolInput } from "@/ai/dm-tools";
import { getOwnedCharacter, sheetFor, type FullCharacter } from "@/server/characters";
import { db } from "@/server/db";
import { describeRoll } from "./execute";
import { playerSessionMap } from "@/server/world/discovery";
import { playerNpcRelations, playerQuestLog } from "@/server/studio/progress";
import { ATTITUDE_LABELS, attitudeOf } from "@/engine/npc";

export const SUMMARY_MARKER = "[ÖNCEKİ BÖLÜMLERİN ÖZETİ]";
export const OPENING_MARKER = "[OTURUM BAŞLANGICI]";

export async function loadCombat(sessionId: string) {
  return db.combatSession.findFirst({ where: { gameSessionId: sessionId, status: "active" }, include: { combatants: { orderBy: { initiativeOrder: "asc" } } } });
}

const condTr = (k: string) => CONDITIONS[k as Condition]?.tr ?? k;

/** DM'e giden güncel durum metni (her oyuncu eyleminden sonra role:"system" olarak eklenir). */
/** Kampanya oturumu: görev durumları, NPC tutumları ve son AI turundan bu yana insan DM'in müdahaleleri. */
async function campaignStateLines(sessionId: string, campaignId: string): Promise<string[]> {
  const [quests, progress, relations, lastMsg] = await Promise.all([
    db.quest.findMany({ where: { campaignId }, select: { id: true, name: true, objectives: { orderBy: { order: "asc" }, select: { id: true } } } }),
    db.questProgress.findMany({ where: { gameSessionId: sessionId } }),
    db.npcRelationship.findMany({ where: { gameSessionId: sessionId, targetType: "character" }, include: { npc: { select: { name: true } } } }),
    db.dmMessage.findFirst({ where: { gameSessionId: sessionId }, orderBy: { seq: "desc" }, select: { createdAt: true } }),
  ]);
  const lines: string[] = [];
  const byQuest = new Map(progress.map((p) => [p.questId, p]));
  const qs = quests.map((q) => {
    const p = byQuest.get(q.id);
    const done = new Set(Array.isArray(p?.completedObjectives) ? (p!.completedObjectives as string[]) : []);
    const marks = q.objectives.map((o, i) => (done.has(o.id) ? `${i + 1}✓` : `${i + 1}`)).join(" ");
    return `${q.name}: ${p?.status ?? "unknown"}${marks ? ` [${marks}]` : ""}`;
  });
  if (qs.length) lines.push(`GÖREVLER: ${qs.join("; ")}`);
  if (relations.length) lines.push(`NPC TUTUMLARI: ${relations.map((r) => `${r.npc.name} ${r.attitude} (${ATTITUDE_LABELS[attitudeOf(r.attitude)]})`).join("; ")}`);
  const directives = await db.storyEvent.findMany({
    where: { gameSessionId: sessionId, type: "dm-directive", ...(lastMsg ? { createdAt: { gt: lastMsg.createdAt } } : {}) },
    orderBy: { createdAt: "asc" },
    take: 20,
  });
  for (const d of directives) lines.push(`DM MÜDAHALESİ: ${(d.payload as { text?: string } | null)?.text ?? d.summary}`);
  return lines;
}

export async function dmStateText(sessionId: string, c: FullCharacter): Promise<string> {
  const [combat, memories, session] = await Promise.all([
    loadCombat(sessionId),
    db.memoryRecord.findMany({ where: { gameSessionId: sessionId, isActive: true, kind: { not: "summary" } }, orderBy: [{ importance: "desc" }, { createdAt: "desc" }], take: 30 }),
    db.gameSession.findUnique({ where: { id: sessionId }, select: { scene: true, campaignId: true } }),
  ]);
  const sheet = sheetFor(c);
  const cls = CLASSES[c.classes[0]?.classKey ?? ""];
  const slots = c.spellSlots.filter((s) => s.max > 0).map((s) => `${s.slotLevel}.sv ${s.max - s.used}/${s.max}${s.isPact ? " (pakt)" : ""}`);
  const spells = c.spells.filter((s) => s.spell.level === 0 || s.prepared || s.alwaysPrepared).map((s) => `${s.spell.key}${s.spell.level ? `(${s.spell.level})` : ""}`);
  const features = c.features.filter((f) => f.usesMax != null).map((f) => `${f.name} ${f.usesMax! - f.usesSpent}/${f.usesMax}`);
  const items = c.inventory.map((i) => `${i.item?.name ?? i.customName}${i.quantity > 1 ? ` ×${i.quantity}` : ""}${i.equipped ? " [kuşanılı]" : ""}`);

  const lines = [
    "GÜNCEL OYUN DURUMU (yalnızca DM görür; oyuncuya aynen aktarma).",
    `Karakter: ${c.name}, Sv ${c.level} ${SPECIES[c.speciesKey]?.name ?? ""} ${cls?.name ?? ""} · CP ${c.currentHp}/${c.maxHp}${c.tempHp ? ` (+${c.tempHp} geçici)` : ""} · ZS ${sheet.armorClass} · Hız ${sheet.speed} ft · XP ${c.xp} · ${c.gp} gp`,
    c.currentHp === 0 ? `0 CP! Ölüm kurtarmaları: ${c.deathSaveSuccesses} başarı / ${c.deathSaveFailures} başarısızlık.` : "",
    c.conditions.length ? `Durumlar: ${c.conditions.map((x) => condTr(x.condition)).join(", ")}` : "",
    c.exhaustion ? `Bitkinlik: ${c.exhaustion}` : "",
    `Saldırılar: ${sheet.attacks.map((a) => `${a.name} +${a.attackBonus} (${a.damage} ${a.damageType})`).join("; ")}`,
    sheet.spellcasting ? `Büyü: KS ${sheet.spellcasting.saveDc}, saldırı +${sheet.spellcasting.attackBonus}. Yuvalar: ${slots.join(", ") || "yok"}. Hazır büyüler: ${spells.join(", ") || "yok"}` : "",
    features.length ? `Kullanımlı özellikler: ${features.join(", ")}` : "",
    `Envanter: ${items.join(", ") || "boş"}`,
    `Pasif Algı ${sheet.passivePerception}, Pasif Sezgi ${sheet.passiveInsight}.`,
  ];

  const scene = session?.scene as { title?: string; location?: string; mood?: string } | null;
  if (scene?.title) lines.push(`Sahne: ${scene.title} — ${scene.location} (${scene.mood}).`);

  if (combat) {
    const active = activeCombatant(combat.combatants, combat.turnIndex);
    lines.push(`SAVAŞ — tur ${combat.round}, sıra: ${active?.name} (id ${active?.id}).`);
    for (const x of combat.combatants) {
      const conds = Array.isArray(x.conditions) && x.conditions.length ? ` [${(x.conditions as string[]).join(", ")}]` : "";
      if (x.kind === "character") lines.push(`- ${x.name} [oyuncu, id ${x.id}] init ${x.initiative}${conds}`);
      else lines.push(`- ${x.name} [id ${x.id}, ${x.refId}] init ${x.initiative}, CP ${x.hp}/${x.maxHp}, ZS ${x.ac}${x.isDefeated ? " — YERE SERİLDİ" : ""}${conds}`);
    }
  }

  if (session?.campaignId) lines.push(...(await campaignStateLines(sessionId, session.campaignId)));

  if (memories.length) {
    lines.push("HAFIZA (önem sırasıyla):");
    for (const m of memories) lines.push(`- [${m.kind}] ${m.content}`);
  }
  return lines.filter(Boolean).join("\n");
}

// ─────────────────────────────── OYUNCU GÖRÜNÜMÜ ───────────────────────────────

export interface TranscriptEntry {
  id: string;
  type: "player" | "narration" | "event";
  text?: string;
  /** Hazır macera sahnesinin eskizi (yalnızca bilinen anahtarlar) */
  illustration?: SceneSketchKey;
  event?: PublicEvent;
  at: string;
}

export interface PublicCombatant {
  id: string;
  name: string;
  kind: string;
  side: string;
  initiative: number;
  isActive: boolean;
  conditions: string[];
  /** Yalnızca oyuncunun kendi karakteri için sayısal CP */
  hp?: number;
  maxHp?: number;
  status: string;
  statusKey: ReturnType<typeof healthBucket>;
}

export interface PublicRollRequest {
  label: string;
  reason: string;
  modifier: number | null;
  mode: string;
  kind: string;
  target?: string;
}

function playerText(content: StoredMessage["content"]): string | null {
  if (typeof content === "string") return content.startsWith(OPENING_MARKER) ? null : content;
  const texts = content.filter((b) => b.type === "text" && typeof b.text === "string").map((b) => b.text as string);
  const shown = texts.filter((t) => !t.startsWith(SUMMARY_MARKER) && !t.startsWith(OPENING_MARKER));
  return shown.length ? shown.join("\n") : null;
}

export async function buildTranscript(sessionId: string): Promise<TranscriptEntry[]> {
  const [messages, events] = await Promise.all([
    db.dmMessage.findMany({ where: { gameSessionId: sessionId }, orderBy: { seq: "asc" } }),
    db.storyEvent.findMany({
      where: { gameSessionId: sessionId, visibility: "player", type: { in: ["engine", "narration", "player-action"] } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
  ]);
  const out: TranscriptEntry[] = [];
  for (const m of messages) {
    const content = m.content as unknown as StoredMessage["content"];
    if (m.role === "user") {
      const t = playerText(content);
      if (t) out.push({ id: m.id, type: "player", text: t, at: m.createdAt.toISOString() });
    } else if (m.role === "assistant") {
      const t = visibleText(content).trim();
      if (t) out.push({ id: m.id, type: "narration", text: t, at: m.createdAt.toISOString() });
    }
  }
  // Oyun kitabı modunda anlatım ve oyuncu seçimleri de StoryEvent olarak saklanır ({ text }).
  for (const e of events) {
    const at = e.createdAt.toISOString();
    if (e.type === "engine") out.push({ id: e.id, type: "event", event: e.payload as unknown as PublicEvent, at });
    else {
      const p = e.payload as { text?: string; illustration?: unknown } | null;
      out.push({ id: e.id, type: e.type === "narration" ? "narration" : "player", text: p?.text ?? e.summary, ...(e.type === "narration" && isSceneSketch(p?.illustration) ? { illustration: p.illustration } : {}), at });
    }
  }
  // Aynı anda oluşan kayıtlarda: oyuncu → olay → anlatım sırası korunur (kararlı sıralama).
  return out.sort((a, b) => a.at.localeCompare(b.at));
}

/** Oyuncuya görünür sahne atmosferi (AI DM set_scene veya hazır macera sahnesinden). */
export interface PublicScene {
  title: string;
  location: string;
  mood: string;
  lighting: string;
  weather: string | null;
  timeOfDay: string;
  temperature?: string | null;
  visibility?: string | null;
  locationKind?: string | null;
  sound?: string | null;
  /** Haritadaki mekân kimliği (kahramanın bulunduğu yer) */
  placeId?: string | null;
  /** Sahnedeki NPC'ler (yalnızca ad; sırlar ayrı tutulur) */
  npcs?: { id: string; name: string }[];
}

export async function publicView(sessionId: string, userId: string) {
  const session = await db.gameSession.findFirst({
    where: { id: sessionId, ownerId: userId },
    select: { id: true, mode: true, title: true, status: true, premise: true, tone: true, difficulty: true, scene: true, pendingRoll: true, characterId: true, aiModel: true, createdAt: true, worldId: true, flags: true, campaignId: true },
  });
  if (!session) return null;
  const [character, combat, transcript, map, quests, npcs] = await Promise.all([
    session.characterId ? db.character.findFirst({ where: { id: session.characterId, ownerId: userId }, include: { conditions: true, spellSlots: { orderBy: { slotLevel: "asc" } }, classes: true } }) : null,
    loadCombat(sessionId),
    buildTranscript(sessionId),
    playerSessionMap(session),
    session.campaignId ? playerQuestLog(sessionId) : [],
    session.campaignId ? playerNpcRelations(sessionId) : [],
  ]);

  let rollRequest: PublicRollRequest | null = null;
  if (session.pendingRoll && session.characterId) {
    const pending = session.pendingRoll as unknown as PendingRoll;
    const input = pending.input as DmToolInput<"request_roll">;
    const full = await getOwnedCharacter(session.characterId, userId);
    const d = describeRoll(input, full);
    const target = input.target_id ? combat?.combatants.find((x) => x.id === input.target_id)?.name : undefined;
    rollRequest = { label: d.label, reason: d.reason, modifier: d.modifier, mode: d.mode, kind: input.kind, target };
  }

  const active = combat ? activeCombatant(combat.combatants, combat.turnIndex) : undefined;
  const combatants: PublicCombatant[] | null = combat
    ? combat.combatants.map((x) => {
        const isPlayer = x.kind === "character";
        const hp = isPlayer && character ? character.currentHp : x.hp;
        const maxHp = isPlayer && character ? character.maxHp : x.maxHp;
        const bucket = healthBucket(hp, maxHp);
        return {
          id: x.id, name: x.name, kind: x.kind, side: x.side, initiative: x.initiative, isActive: x.id === active?.id,
          conditions: (Array.isArray(x.conditions) ? (x.conditions as string[]) : []).map(condTr),
          ...(isPlayer ? { hp, maxHp } : {}),
          status: HEALTH_BUCKET_LABELS[bucket], statusKey: bucket,
        };
      })
    : null;

  return {
    id: session.id,
    mode: session.mode,
    title: session.title,
    status: session.status,
    premise: session.premise,
    tone: session.tone,
    difficulty: session.difficulty,
    scene: session.scene as PublicScene | null,
    /** Keşif filtresinden geçmiş oyuncu haritası (yoksa null) */
    map,
    character: character
      ? {
          id: character.id, name: character.name, level: character.level, classKey: character.classes[0]?.classKey ?? null,
          // Portre eskizi için görünüş (oyuncunun kendi karakteri)
          portrait: {
            speciesKey: character.speciesKey, speciesOption: character.speciesOption, age: character.age, height: character.height, hair: character.hair,
            eyes: character.eyes, skin: character.skin, appearance: character.appearance, distinguishingMarks: character.distinguishingMarks, description: character.description,
          },
          currentHp: character.currentHp, maxHp: character.maxHp, tempHp: character.tempHp, xp: character.xp, gp: character.gp,
          deathSaveSuccesses: character.deathSaveSuccesses, deathSaveFailures: character.deathSaveFailures,
          conditions: character.conditions.map((x) => condTr(x.condition)),
          slots: character.spellSlots.filter((s) => s.max > 0).map((s) => ({ level: s.slotLevel, left: s.max - s.used, max: s.max })),
        }
      : null,
    combat: combat ? { round: combat.round, combatants: combatants! } : null,
    rollRequest,
    transcript,
    /** Kampanya oturumlarında: başlamış görevler ve tanınan NPC'lerin tutumu (DM sırları hariç) */
    quests,
    npcs,
    /** Kampanya oturumu: DM canlı müdahale edebilir, istemci periyodik yeniler */
    live: !!session.campaignId,
  };
}

export type AdventureView = NonNullable<Awaited<ReturnType<typeof publicView>>>;

export function jsonValue(v: unknown): Prisma.InputJsonValue {
  return v as Prisma.InputJsonValue;
}
