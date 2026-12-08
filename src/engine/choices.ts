// Özellik seçimleri (Uzmanlık, ek diller) — karakter oluşturma ve seviye atlamada ortak doğrulama.
import type { ClassDef } from "@/content/srd/classes";
import { ALL_LANGUAGES, LANGUAGES, SKILLS, SKILL_KEYS, type Skill } from "@/content/srd/core";

/** Özellikle seçilebilen diller: standart + nadir (sınıfa özel gizli diller hariç) */
export const SELECTABLE_LANGUAGES: string[] = [...Object.keys(LANGUAGES.standard), ...Object.keys(LANGUAGES.rare)].filter(
  (l) => l !== "thievesCant" && l !== "druidic",
);

export interface PendingChoices {
  /** Toplam seçilmesi gereken Uzmanlık sayısı ve izinli havuz (yeterli + varsa liste kısıtı) */
  expertise: { count: number; from: Skill[] } | null;
  languages: number;
}

/** Bir sınıfın belirli seviyede kazandığı özelliklerin gerektirdiği seçimler. */
export function choicesForLevel(cls: ClassDef, level: number, proficientSkills: Skill[], expertSkills: Skill[]): PendingChoices {
  let count = 0;
  let restrict: Skill[] | null = null;
  let languages = 0;
  for (const f of cls.features.filter((f) => f.level === level && f.choice)) {
    if (f.choice!.expertise) {
      count += f.choice!.expertise.count;
      if (f.choice!.expertise.from) restrict = f.choice!.expertise.from;
    }
    languages += f.choice!.languages ?? 0;
  }
  if (!count) return { expertise: null, languages };
  const from = proficientSkills.filter((s) => !expertSkills.includes(s) && (!restrict || restrict.includes(s)));
  return { expertise: { count, from }, languages };
}

export function validateChoices(pending: PendingChoices, picks: { expertise?: Skill[]; languages?: string[] }, knownLanguages: string[]): string[] {
  const errors: string[] = [];
  const ex = picks.expertise ?? [];
  if (pending.expertise) {
    if (ex.length !== pending.expertise.count) errors.push(`Uzmanlık için ${pending.expertise.count} beceri seçilmeli`);
    if (new Set(ex).size !== ex.length) errors.push("Aynı beceri iki kez Uzmanlık olamaz");
    for (const s of ex) {
      if (!SKILL_KEYS.includes(s)) errors.push(`Geçersiz beceri: ${s}`);
      else if (!pending.expertise.from.includes(s)) errors.push(`${SKILLS[s].tr} için Uzmanlık seçilemez (yeterli değilsin, zaten uzmansın veya listede yok)`);
    }
  } else if (ex.length) {
    errors.push("Bu seviyede Uzmanlık seçimi yok");
  }
  const langs = picks.languages ?? [];
  if (langs.length !== pending.languages) {
    if (pending.languages) errors.push(`${pending.languages} ek dil seçilmeli`);
    else errors.push("Bu seviyede dil seçimi yok");
  }
  for (const l of langs) {
    if (!SELECTABLE_LANGUAGES.includes(l)) errors.push(`Geçersiz dil: ${l}`);
    if (knownLanguages.includes(l)) errors.push(`${ALL_LANGUAGES[l] ?? l} zaten biliniyor`);
  }
  if (new Set(langs).size !== langs.length) errors.push("Aynı dil iki kez seçilemez");
  return errors;
}
