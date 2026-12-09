import "server-only";
// Keşif temelli kodeks: canavar ve ansiklopedi bilgisi oturum başına `Discovery` tablosunda tutulur
// (entityType = monster | entry). Kodeks sayfası bir karakterin bütün maceralarındaki en yüksek düzeyi gösterir.
import type { PublicEvent } from "@/ai/loop";
import { CODEX_LEVEL_LABELS, codexRank, isCodexLevel, mergeLevels, type CodexLevel } from "@/engine/codex";
import { db } from "@/server/db";

export type CodexKind = "monster" | "entry";
export interface CodexReveal {
  kind: CodexKind;
  id: string;
  name: string;
  level: Exclude<CodexLevel, "unknown">;
}

/** Bilgi düzeylerini yükseltir (geri gitmez). Yalnızca gerçekten değişen kayıtları döndürür. */
export async function revealCodex(sessionId: string, reveals: CodexReveal[]): Promise<(CodexReveal & { from: CodexLevel })[]> {
  const changed: (CodexReveal & { from: CodexLevel })[] = [];
  for (const r of reveals) {
    const where = { gameSessionId_entityType_entityId: { gameSessionId: sessionId, entityType: r.kind, entityId: r.id } };
    const cur = await db.discovery.findUnique({ where });
    const from: CodexLevel = isCodexLevel(cur?.level) ? cur.level : "unknown";
    if (codexRank(r.level) <= codexRank(from)) continue;
    await db.discovery.upsert({ where, update: { level: r.level }, create: { gameSessionId: sessionId, entityType: r.kind, entityId: r.id, level: r.level } });
    changed.push({ ...r, from });
  }
  return changed;
}

export function codexEvents(changes: { kind: CodexKind; name: string; level: CodexLevel }[]): PublicEvent[] {
  return changes.map((c) => ({
    kind: "info" as const,
    title: `${c.kind === "monster" ? "Bestiary" : "Ansiklopedi"}: ${c.name}`,
    detail: CODEX_LEVEL_LABELS[c.level],
    tone: "good" as const,
  }));
}

/** Bir karakterin bütün maceralarındaki kodeks bilgisi: "monster:<key>" / "entry:<id>" → düzey. */
export async function characterKnowledge(userId: string, characterId: string): Promise<Map<string, CodexLevel>> {
  const rows = await db.discovery.findMany({
    where: { entityType: { in: ["monster", "entry"] }, gameSession: { ownerId: userId, characterId } },
    select: { entityType: true, entityId: true, level: true },
  });
  const grouped = new Map<string, string[]>();
  for (const r of rows) {
    const k = `${r.entityType}:${r.entityId}`;
    grouped.set(k, [...(grouped.get(k) ?? []), r.level]);
  }
  return new Map([...grouped].map(([k, ls]) => [k, mergeLevels(ls)]));
}

/** Tek bir oturumdaki kodeks bilgisi (oyun içi panel için). */
export async function sessionKnowledge(sessionId: string): Promise<{ kind: CodexKind; id: string; level: CodexLevel }[]> {
  const rows = await db.discovery.findMany({ where: { gameSessionId: sessionId, entityType: { in: ["monster", "entry"] } }, orderBy: { updatedAt: "desc" } });
  return rows.filter((r) => isCodexLevel(r.level)).map((r) => ({ kind: r.entityType as CodexKind, id: r.entityId, level: r.level as CodexLevel }));
}
