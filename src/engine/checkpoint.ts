// Kayıt noktası kuralları (saf, test edilebilir). Veritabanı işleri src/server/gamebook/checkpoints.ts içindedir.
import { XP_THRESHOLDS } from "./rules";

/** Oturum başına saklanan en fazla otomatik ve elle alınan kayıt sayısı (eskiler silinir). */
export const MAX_AUTO_CHECKPOINTS = 3;
export const MAX_MANUAL_CHECKPOINTS = 3;

export type CheckpointKind = "auto" | "manual";
export type EndingKind = "victory" | "defeat" | "neutral";

/** Kaydetmeyi engelleyen durum; null ise kaydedilebilir. */
export function saveBlocker(s: { status: string; ending: EndingKind | null; inCombat: boolean; currentHp: number; dead: boolean }): string | null {
  if (s.ending || s.status !== "active") return "Macera sona erdi; kayıt alınamaz.";
  if (s.inCombat) return "Savaşın ortasında kayıt alınamaz.";
  if (s.dead || s.currentHp <= 0) return "Bilinçsizken kayıt alınamaz.";
  return null;
}

/**
 * Kayda dönmeyi engelleyen durum; null ise dönülebilir.
 * Zaferle biten macerada kayda dönülmez (ödüller kesinleşmiştir). Karakter bu kayıttan sonra başka bir maceraya
 * çıktıysa dönülmez: karakterin değerleri kayıttaki hâline döneceği için oradaki kazanımlar silinirdi.
 */
export function restoreBlocker(s: { ending: EndingKind | null; playedElsewhere: boolean; inCombatElsewhere: boolean }): string | null {
  if (s.ending === "victory") return "Zaferle biten bir maceradan kayda dönülmez.";
  if (s.inCombatElsewhere) return "Bu karakter başka bir maceradaki savaşın ortasında.";
  if (s.playedElsewhere) return "Bu kayıttan sonra karakter başka bir maceraya çıktı; kayda dönmek oradaki kazanımları silerdi.";
  return null;
}

/** Her türden yalnızca en yeni N kayıt kalır; silinecek kayıtların kimliklerini döndürür. */
export function checkpointsToPrune(list: readonly { id: string; kind: string; createdAt: Date }[]): string[] {
  const out: string[] = [];
  for (const [kind, max] of [["auto", MAX_AUTO_CHECKPOINTS], ["manual", MAX_MANUAL_CHECKPOINTS]] as const) {
    const ofKind = list.filter((c) => c.kind === kind).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    out.push(...ofKind.slice(max).map((c) => c.id));
  }
  return out;
}

/**
 * Kayda dönüldüğünde karakterin seviye/XP/CP değerleri. Seviye düşürülmez (seviye atlama karakter sayfasında
 * yapılır ve sınıf özelliklerini değiştirir): kayıttan sonra seviye atlandıysa XP o seviyenin alt sınırına çekilir,
 * azami CP güncel kalır ve kazanılan azami CP kayıttaki CP'ye eklenir.
 */
export function restoredVitals(snap: { level: number; xp: number; maxHp: number; currentHp: number }, current: { level: number; maxHp: number }) {
  const level = Math.max(current.level, snap.level);
  const floor = XP_THRESHOLDS[level - 1] ?? 0;
  const xp = level > snap.level ? Math.max(snap.xp, floor) : snap.xp;
  const maxHp = current.maxHp;
  const gained = Math.max(0, current.maxHp - snap.maxHp);
  const currentHp = Math.min(maxHp, Math.max(1, snap.currentHp + gained));
  return { level, xp, maxHp, currentHp };
}

/** Büyü yuvası kullanımı: kayıttaki kullanım, güncel yuva sayısıyla sınırlanır; kayıtta olmayan yuva boş sayılır. */
export function restoredSlotUse(current: readonly { slotLevel: number; isPact: boolean; max: number }[], snap: readonly { slotLevel: number; isPact: boolean; used: number }[]) {
  return current.map((c) => {
    const s = snap.find((x) => x.slotLevel === c.slotLevel && x.isPact === c.isPact);
    return { slotLevel: c.slotLevel, isPact: c.isPact, used: Math.min(c.max, Math.max(0, s?.used ?? 0)) };
  });
}
