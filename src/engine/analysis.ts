// Macera doğrulama raporu — saf fonksiyon. Yapısal doğrulayıcının (validateModule) üstüne tasarım denetimleri ekler:
// bağlantısız sahneler, ulaşılamayan görevler, eksik tetikleyiciler, çelişkili olaylar, mantıksız ödüller,
// seviye dengesizlikleri, eksik NPC referansları ve sonlara ulaşılabilirlik.
import { parseNotation } from "./dice";
import { encounterDifficulty, ENCOUNTER_DIFFICULTY_LABELS, XP_BUDGET_PER_CHARACTER } from "./encounter";
import { moduleMonsterLookup, validateModule, type AdventureModule, type Choice, type Effect, type Outcome, type Requirement, type Scene } from "./gamebook";

export type ReportSeverity = "error" | "warning" | "info";
export type ReportCategory = "structure" | "quests" | "triggers" | "contradictions" | "rewards" | "balance" | "npcs" | "endings";

export const REPORT_CATEGORY_LABELS: Record<ReportCategory, string> = {
  structure: "Bağlantılar ve yapı",
  quests: "Görevler",
  triggers: "Tetikleyiciler",
  contradictions: "Çelişkiler",
  rewards: "Ödüller",
  balance: "Seviye dengesi",
  npcs: "NPC referansları",
  endings: "Sonlar",
};

export interface ReportItem {
  severity: ReportSeverity;
  category: ReportCategory;
  message: string;
  sceneId?: string;
}

export interface AdventureReport {
  items: ReportItem[];
  counts: Record<ReportSeverity, number>;
  stats: { scenes: number; choices: number; endings: number; reachableEndings: number; quests: number; combats: number };
  /** Yapısal hata yoksa oynanabilir (yayınlanabilir). */
  playable: boolean;
}

export interface AnalysisOptions {
  recommendedLevel: number;
  /** Sahne kimliği → okunur ad (mesajlarda) */
  sceneNames?: Record<string, string>;
  /** NPC kimliği → hiçbir sahneye yerleştirilmemiş mi (kampanya verisinden) */
  unplacedNpcs?: string[];
}

interface Located {
  scene: Scene;
  effects: Effect[];
  /** Kaynağın kendi koşulu (seçim/olay) */
  requires?: Requirement;
}

function outcomes(c: Choice): Outcome[] {
  const out: Outcome[] = [c];
  if (c.check) out.push(c.check.success, c.check.failure);
  if (c.combat) out.push(c.combat.victory, ...(c.combat.defeat ? [c.combat.defeat] : []), ...(c.combat.flee ? [c.combat.flee] : []));
  return out;
}

function edges(s: Scene, opts: { unconditionalOnly?: boolean } = {}): string[] {
  const out: string[] = [];
  for (const c of s.choices) {
    if (opts.unconditionalOnly && c.requires) continue;
    for (const o of outcomes(c)) if (o.goto) out.push(o.goto);
  }
  for (const t of s.triggers ?? []) if (t.goto && !(opts.unconditionalOnly && t.requires)) out.push(t.goto);
  return out;
}

function reachable(mod: AdventureModule, opts: { unconditionalOnly?: boolean } = {}): Set<string> {
  const byId = new Map(mod.scenes.map((s) => [s.id, s]));
  const seen = new Set<string>();
  const stack = byId.has(mod.start) ? [mod.start] : [];
  while (stack.length) {
    const id = stack.pop()!;
    if (seen.has(id)) continue;
    seen.add(id);
    for (const n of edges(byId.get(id)!, opts)) if (byId.has(n) && !seen.has(n)) stack.push(n);
  }
  return seen;
}

/** Ulaşılabilir sahnelerdeki tüm etki listeleri (giriş, olay, seçim ve sonuçlar). */
function effectSources(mod: AdventureModule, reach: Set<string>): Located[] {
  const out: Located[] = [];
  for (const s of mod.scenes) {
    if (!reach.has(s.id)) continue;
    if (s.onEnter?.length) out.push({ scene: s, effects: s.onEnter });
    for (const t of s.triggers ?? []) if (t.effects?.length) out.push({ scene: s, effects: t.effects, requires: t.requires });
    for (const c of s.choices) for (const o of outcomes(c)) if (o.effects?.length) out.push({ scene: s, effects: o.effects, requires: c.requires });
  }
  return out;
}

function requirementsOf(s: Scene): { req: Requirement; where: string }[] {
  const out: { req: Requirement; where: string }[] = [];
  for (const c of s.choices) if (c.requires) out.push({ req: c.requires, where: `“${c.label}” seçimi` });
  for (const t of s.triggers ?? []) if (t.requires) out.push({ req: t.requires, where: "koşullu olay" });
  return out;
}

function maxDice(notation: string): number {
  try {
    const p = parseNotation(notation);
    return p.terms.reduce((s, t) => s + (t.sign > 0 ? t.count * t.sides : 0), 0) + p.modifier;
  } catch {
    return 0;
  }
}

/** Seviyeye göre kaba ortalama CP tahmini (d8 sınıf, +1 Dayanıklılık) — yalnızca uyarı eşiği için. */
function estimatedHp(level: number) {
  return 9 + (level - 1) * 6;
}

export function analyzeModule(mod: AdventureModule, opts: AnalysisOptions): AdventureReport {
  const items: ReportItem[] = [];
  const name = (id: string) => `“${opts.sceneNames?.[id] ?? id}”`;
  const add = (severity: ReportSeverity, category: ReportCategory, message: string, sceneId?: string) => items.push({ severity, category, message, sceneId });
  const level = Math.min(20, Math.max(1, Math.round(opts.recommendedLevel || 1)));

  // 1) Yapısal doğrulama (oynanabilirlik) — hatalar
  const structural = validateModule(mod);
  for (const e of structural) {
    const cat: ReportCategory = /bitiş|son/i.test(e) ? "endings" : /görev/.test(e) ? "quests" : /NPC/.test(e) ? "npcs" : "structure";
    add("error", cat, e);
  }

  const reach = reachable(mod);
  const byId = new Map(mod.scenes.map((s) => [s.id, s]));
  const endings = mod.scenes.filter((s) => s.ending);

  // 2) Sonlara ulaşılabilirlik: hiçbir sona çıkmayan sahneler (kapalı döngü) ve yalnızca koşullu yollarla açılan sonlar
  const canFinish = new Set(endings.map((s) => s.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const s of mod.scenes) {
      if (canFinish.has(s.id)) continue;
      if (edges(s).some((n) => canFinish.has(n))) {
        canFinish.add(s.id);
        changed = true;
      }
    }
  }
  for (const s of mod.scenes) if (reach.has(s.id) && !canFinish.has(s.id)) add("warning", "structure", `${name(s.id)} sahnesinden hiçbir sona ulaşılamıyor (çıkmaz ya da kapalı döngü).`, s.id);
  const freeReach = reachable(mod, { unconditionalOnly: true });
  const reachableEndings = endings.filter((s) => reach.has(s.id));
  for (const s of reachableEndings) {
    if (!freeReach.has(s.id)) add("info", "endings", `${name(s.id)} sonuna yalnızca koşullu (bayrak/eşya/görev) yollarla ulaşılıyor; koşulların oyunda gerçekten kurulduğundan emin ol.`, s.id);
  }
  if (reachableEndings.length === 1) add("info", "endings", "Maceranın tek bir sonu var; alternatif sonlar oyuncu kararlarını daha anlamlı kılar.");
  if (endings.length && !endings.some((s) => s.ending!.kind === "victory")) add("info", "endings", "Zaferle biten bir son yok.");
  if (!freeReach.size || ![...freeReach].some((id) => byId.get(id)?.ending)) {
    if (reachableEndings.length) add("warning", "endings", "Koşulsuz seçimlerle hiçbir sona ulaşılamıyor; oyuncu bir koşulu kaçırırsa macera bitmeyebilir.");
  }

  // 3) Görevler
  const sources = effectSources(mod, reach);
  const allEffects = sources.flatMap((s) => s.effects);
  for (const [qid, q] of Object.entries(mod.quests ?? {})) {
    const starts = allEffects.some((e) => (e.type === "quest" && e.quest === qid && e.status !== "failed") || (e.type === "objective" && e.quest === qid));
    const completes = allEffects.some((e) => e.type === "quest" && e.quest === qid && e.status === "completed");
    if (!starts) add("warning", "quests", `“${q.name}” görevi hiçbir ulaşılabilir sahnede başlatılmıyor (AI DM ya da Canlı DM ile başlatılabilir).`);
    else if (!completes) add("info", "quests", `“${q.name}” görevi hiçbir etkiyle tamamlanmıyor; tamamlanması AI DM'e veya Canlı DM'e kalıyor.`);
    for (const [oid, desc] of Object.entries(q.objectives)) {
      if (!allEffects.some((e) => e.type === "objective" && e.quest === qid && e.objective === oid)) add("info", "quests", `“${q.name}” görevinin “${desc}” hedefi hiçbir etkiyle tamamlanmıyor.`);
    }
    if (q.xp === 0) add("info", "rewards", `“${q.name}” görevinin XP ödülü yok.`);
    const high = XP_BUDGET_PER_CHARACTER[level][2];
    if (q.xp > high * 3) add("warning", "rewards", `“${q.name}” görevinin XP ödülü (${q.xp}) ${level}. seviye için çok yüksek (Yüksek zorluk bütçesi ${high}).`);
  }

  // 4) Tetikleyiciler ve çelişkiler
  const flagsSet = new Set<string>();
  const flagsCleared = new Set<string>();
  const itemsGiven = new Set<string>();
  for (const e of allEffects) {
    if (e.type === "flag") (e.value === false ? flagsCleared : flagsSet).add(e.flag);
    if (e.type === "item") itemsGiven.add(e.key);
  }
  for (const s of mod.scenes) {
    if (!reach.has(s.id)) continue;
    const enterFlags = new Set((s.onEnter ?? []).filter((e): e is Extract<Effect, { type: "flag" }> => e.type === "flag" && e.value !== false).map((e) => e.flag));
    for (const { req, where } of requirementsOf(s)) {
      if (req.flag && !flagsSet.has(req.flag)) add("warning", "triggers", `${name(s.id)} — ${where} “${req.flag}” bayrağını istiyor ama bu bayrak hiçbir yerde kurulmuyor (yalnızca Canlı DM kurabilir).`, s.id);
      if (req.flag && req.notFlag && req.flag === req.notFlag) add("error", "contradictions", `${name(s.id)} — ${where} aynı bayrağın hem olmasını hem olmamasını istiyor; asla sağlanamaz.`, s.id);
      if (req.notFlag && enterFlags.has(req.notFlag)) add("warning", "contradictions", `${name(s.id)} — ${where} “${req.notFlag}” bayrağının olmamasını istiyor ama sahneye girişte bu bayrak kuruluyor; seçim hiç görünmez.`, s.id);
      if (req.item && !itemsGiven.has(req.item)) add("info", "triggers", `${name(s.id)} — ${where} “${req.item}” eşyasını istiyor; macera bu eşyayı hiç vermiyor (karakterin başlangıç ekipmanında olmalı).`, s.id);
      if (req.quest && req.quest.status !== "unknown") {
        const can = allEffects.some((e) => e.type === "quest" && e.quest === req.quest!.id && e.status === req.quest!.status) ||
          (req.quest.status === "active" && allEffects.some((e) => e.type === "objective" && e.quest === req.quest!.id));
        if (!can) add("warning", "triggers", `${name(s.id)} — ${where} bir görevin “${req.quest.status}” olmasını istiyor ama hiçbir etki bunu sağlamıyor.`, s.id);
      }
    }
    for (const t of s.triggers ?? []) {
      if (!t.text && !t.effects?.length && !t.goto) add("warning", "triggers", `${name(s.id)} — boş koşullu olay (metin, etki ya da geçiş yok).`, s.id);
      if (!t.requires) add("info", "triggers", `${name(s.id)} — koşulsuz olay her ilk girişte tetiklenir; giriş etkisi olarak tanımlamak daha açık olur.`, s.id);
    }
  }
  for (const { scene, effects } of sources) {
    const quests = new Map<string, Set<string>>();
    const flags = new Map<string, Set<boolean>>();
    for (const e of effects) {
      if (e.type === "quest") quests.set(e.quest, (quests.get(e.quest) ?? new Set()).add(e.status));
      if (e.type === "flag") flags.set(e.flag, (flags.get(e.flag) ?? new Set()).add(e.value !== false));
    }
    for (const [qid, st] of quests) if (st.has("completed") && st.has("failed")) add("error", "contradictions", `${name(scene.id)} — aynı anda hem tamamlanan hem başarısız olan görev: “${mod.quests?.[qid]?.name ?? qid}”.`, scene.id);
    for (const [f, vals] of flags) if (vals.size > 1) add("warning", "contradictions", `${name(scene.id)} — “${f}” bayrağı aynı etki listesinde hem kuruluyor hem kaldırılıyor.`, scene.id);
  }

  // 5) Ödüller
  const goldCap = 100 * level;
  const hp = estimatedHp(level);
  for (const { scene, effects } of sources) {
    for (const e of effects) {
      if (e.type === "gold" && e.amount > goldCap) add("warning", "rewards", `${name(scene.id)} — ${e.amount} altın ${level}. seviye için yüksek bir ödül (öneri ≤ ${goldCap}).`, scene.id);
      if (e.type === "item" && (e.qty ?? 1) > 10) add("info", "rewards", `${name(scene.id)} — tek seferde ${e.qty} adet eşya veriliyor.`, scene.id);
      if (e.type === "damage" && maxDice(e.dice) >= hp) add("warning", "balance", `${name(scene.id)} — “${e.reason}” hasarı (en çok ${maxDice(e.dice)}) ${level}. seviye bir kahramanı tek başına yere serebilir (~${hp} CP).`, scene.id);
    }
  }

  // 6) Seviye dengesi: karşılaşmalar ve KS
  const lookup = moduleMonsterLookup(mod);
  let combats = 0;
  let choices = 0;
  for (const s of mod.scenes) {
    for (const c of s.choices) {
      choices++;
      if (c.combat) {
        combats++;
        const d = encounterDifficulty(c.combat.monsters, level, 1, lookup);
        if (d.rating === "deadly") add("warning", "balance", `${name(s.id)} — “${c.label}” karşılaşması ${level}. seviye tek kahraman için ${ENCOUNTER_DIFFICULTY_LABELS.deadly} (${d.xp} XP > ${d.budget.high}).`, s.id);
        else if (d.rating === "trivial") add("info", "balance", `${name(s.id)} — “${c.label}” karşılaşması ${level}. seviye için ${ENCOUNTER_DIFFICULTY_LABELS.trivial} (${d.xp} XP).`, s.id);
        if (!c.combat.flee && !c.combat.defeat && d.rating !== "trivial" && d.rating !== "low") add("info", "balance", `${name(s.id)} — “${c.label}” savaşında kaçış ya da yenilgi sonucu yok; kaybeden oyuncu için macera biter.`, s.id);
      }
      if (c.check) {
        const hard = 10 + level + 6;
        if (c.check.dc > hard) add("warning", "balance", `${name(s.id)} — “${c.label}” kontrolü KS ${c.check.dc}, ${level}. seviye için çok zor (öneri ≤ ${hard}).`, s.id);
      }
    }
  }

  // 7) NPC referansları
  const shown = new Set(mod.scenes.flatMap((s) => (s.npcs ?? []).map((n) => n.id)));
  for (const e of allEffects) {
    if (e.type === "attitude" && mod.npcs?.[e.npc] && !shown.has(e.npc)) add("info", "npcs", `“${mod.npcs[e.npc].name}” NPC'sinin tutumu değişiyor ama hiçbir sahnede yer almıyor.`);
  }
  for (const id of opts.unplacedNpcs ?? []) if (mod.npcs?.[id] && !allEffects.some((e) => e.type === "attitude" && e.npc === id)) add("info", "npcs", `“${mod.npcs[id].name}” NPC'si hiçbir sahneye yerleştirilmemiş.`);

  // aynı mesajı bir kez göster
  const seen = new Set<string>();
  const unique = items.filter((i) => {
    const k = `${i.severity}|${i.message}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const order: Record<ReportSeverity, number> = { error: 0, warning: 1, info: 2 };
  unique.sort((a, b) => order[a.severity] - order[b.severity]);
  const counts = { error: 0, warning: 0, info: 0 };
  for (const i of unique) counts[i.severity]++;
  return {
    items: unique,
    counts,
    stats: { scenes: mod.scenes.length, choices, endings: endings.length, reachableEndings: reachableEndings.length, quests: Object.keys(mod.quests ?? {}).length, combats },
    playable: structural.length === 0,
  };
}
