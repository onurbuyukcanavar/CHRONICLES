export const JOURNAL_CATEGORIES = ["discovery", "npc", "quest-start", "quest-complete", "decision", "combat", "triumph", "failure", "item", "milestone", "dialogue", "growth"] as const;
export type JournalCategory = (typeof JOURNAL_CATEGORIES)[number];

export const JOURNAL_CATEGORY_LABELS: Record<JournalCategory, string> = {
  discovery: "Keşif",
  npc: "Tanışma",
  "quest-start": "Görev başladı",
  "quest-complete": "Görev tamamlandı",
  decision: "Karar",
  combat: "Savaş",
  triumph: "Zafer",
  failure: "Başarısızlık",
  item: "Eşya",
  milestone: "Dönüm noktası",
  dialogue: "Konuşma",
  growth: "Gelişim",
};
