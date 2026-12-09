// NPC tutumu: oturum başına -100..100 arası sayı. Tasarımdaki varsayılan tutum başlangıç değerini belirler;
// oyuncunun eylemleri (attitude etkisi, canlı DM) değeri değiştirir, etiket değerden türetilir.

export const ATTITUDES = ["hostile", "unfriendly", "neutral", "friendly", "helpful"] as const;
export type Attitude = (typeof ATTITUDES)[number];

export const ATTITUDE_LABELS: Record<Attitude, string> = {
  hostile: "Düşmanca",
  unfriendly: "Soğuk",
  neutral: "Tarafsız",
  friendly: "Dostça",
  helpful: "Yardımsever",
};

const BASE: Record<Attitude, number> = { hostile: -70, unfriendly: -35, neutral: 0, friendly: 35, helpful: 70 };

export const isAttitude = (v: unknown): v is Attitude => typeof v === "string" && (ATTITUDES as readonly string[]).includes(v);

/** Tasarımdaki varsayılan tutumun sayısal başlangıç değeri. */
export function baseAttitude(a: string): number {
  return isAttitude(a) ? BASE[a] : 0;
}

export function clampAttitude(v: number): number {
  return Math.max(-100, Math.min(100, Math.round(v)));
}

/** Sayısal değerden tutum etiketi. */
export function attitudeOf(value: number): Attitude {
  if (value <= -55) return "hostile";
  if (value <= -20) return "unfriendly";
  if (value < 20) return "neutral";
  if (value < 55) return "friendly";
  return "helpful";
}
