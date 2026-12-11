// Oyun kitabı (hazır macera) motoru — saf fonksiyonlar. AI gerektirmez.
// Macera modülü bir sahne grafiğidir: her sahnenin metni ve seçimleri vardır; seçimler beceri kontrolü,
// savaş veya doğrudan geçiş içerebilir. Tüm zar atışları sunucuda oyun motoruyla çözülür.
import { ABILITIES, CONDITIONS, SKILL_KEYS, type Ability, type Skill } from "@/content/srd/core";
import { ARMOR, GEAR, WEAPONS } from "@/content/srd/equipment";
import { MONSTERS, type MonsterDef } from "@/content/srd/monsters";
import { WORLD_TEMPLATES } from "@/content/worlds";
import type { SceneSketchKey } from "@/content/sketches";
import { SOUND_PROFILES, TEMPERATURES, VISIBILITIES, WEATHERS, type Temperature, type Visibility, type Weather } from "./atmosphere";
import { parseNotation } from "./dice";

export type Mood = "calm" | "mysterious" | "tense" | "dangerous" | "combat" | "festive" | "somber" | "eerie";
export type Lighting = "bright" | "dim" | "dark";
export type TimeOfDay = "dawn" | "morning" | "noon" | "afternoon" | "dusk" | "night" | "midnight";
export type JournalCategory =
  | "discovery" | "npc" | "quest-start" | "quest-complete" | "decision" | "combat" | "triumph" | "failure" | "item" | "milestone" | "dialogue" | "growth";

export type Effect =
  | { type: "item"; key: string; qty?: number }
  | { type: "gold"; amount: number }
  | { type: "xp"; amount: number; reason: string }
  | { type: "damage"; dice: string; damageType: string; reason: string }
  | { type: "heal"; dice: string; reason: string }
  | { type: "condition"; condition: string; active: boolean }
  | { type: "flag"; flag: string; value?: boolean }
  | { type: "journal"; title: string; category: JournalCategory; content: string }
  | { type: "rest"; kind: "short" | "long" }
  /** Haritada bir mekânı açar (dünya şablonundaki mekân anahtarı). */
  | { type: "reveal"; location: string; level: "discovered" | "known" }
  /** Görev durumunu değiştirir (kampanya görev kimliği). Tamamlanınca görevin XP ödülü verilir. */
  | { type: "quest"; quest: string; status: "active" | "completed" | "failed" }
  /** Görev hedefini tamamlar (görev otomatik olarak aktifleşir). */
  | { type: "objective"; quest: string; objective: string }
  /** NPC'nin kahramana tutumunu değiştirir (-100..100 ölçeğinde). */
  | { type: "attitude"; npc: string; delta: number }
  /** Kodeks kaydını açar: "monster:<anahtar>" ya da "entry:<ansiklopedi kimliği>". Bilgi geri gitmez. */
  | { type: "codex"; ref: string; level: "heard" | "partial" | "discovered" };

export type QuestStatus = "unknown" | "active" | "completed" | "failed";

export interface Requirement {
  flag?: string;
  notFlag?: string;
  /** Hepsi kurulu olmalı */
  allFlags?: string[];
  /** En az biri kurulu olmalı */
  anyFlags?: string[];
  /** Hiçbiri kurulu olmamalı */
  noneFlags?: string[];
  /** Envanterde bulunması gereken eşya anahtarı */
  item?: string;
  minGold?: number;
  /** Sınıf anahtarlarından biri (ör. ["wizard","cleric"]) */
  classes?: string[];
  /** Görevin oturumdaki durumu */
  quest?: { id: string; status: QuestStatus };
}

/** Koşullu olay: sahneye girildiğinde koşul sağlanıyorsa bir kez tetiklenir. */
export interface Trigger {
  id: string;
  requires?: Requirement;
  text?: string;
  effects?: Effect[];
  goto?: string;
}

export interface Outcome {
  text?: string;
  effects?: Effect[];
  /** Yoksa aynı sahnede kalınır. */
  goto?: string;
}

export interface Check {
  kind: "check" | "save";
  skill?: Skill;
  ability?: Ability;
  dc: number;
  success: Outcome;
  failure: Outcome;
}

export interface CombatSpec {
  monsters: { key: string; count: number }[];
  victory: Outcome;
  /** Oyuncu 0 CP'de dengelenirse (ölmezse). Yoksa macera yenilgiyle biter. */
  defeat?: Outcome;
  /** Varsa savaşta "Kaç" seçeneği görünür. */
  flee?: Outcome;
}

export interface Choice {
  id: string;
  label: string;
  /** Oyuncuya gösterilen kısa ipucu (ör. "Atletizm") — KS gösterilmez. */
  hint?: string;
  requires?: Requirement;
  /** true: bir kez seçilebilir. */
  once?: boolean;
  text?: string;
  effects?: Effect[];
  goto?: string;
  check?: Check;
  combat?: CombatSpec;
}

export interface Scene {
  id: string;
  title: string;
  location: string;
  mood: Mood;
  lighting: Lighting;
  timeOfDay: TimeOfDay;
  /** Dünya şablonundaki mekân anahtarı: sahneye girilince bu mekân haritada "Bilinen" olur. */
  place?: string;
  weather?: Weather;
  temperature?: Temperature;
  visibility?: Visibility;
  /** Hazır ses profili anahtarı (yoksa atmosferden türetilir) */
  sound?: string;
  /** Vurucu sahnelerde anlatımın yanında gösterilen kurşun kalem eskizi */
  illustration?: SceneSketchKey;
  /** Oyuncu bu sahneye ilk girdiğinde otomatik kayıt noktası alınır (yenilgide buradan devam edilir). */
  checkpoint?: boolean;
  text: string;
  /** Sahneye her ilk girişte uygulanır. */
  onEnter?: Effect[];
  /** Sahnede bulunan NPC'ler (kampanya) */
  npcs?: { id: string; name: string }[];
  /** Her girişte değerlendirilen koşullu olaylar (her biri bir kez) */
  triggers?: Trigger[];
  choices: Choice[];
  ending?: { kind: "victory" | "defeat" | "neutral"; title: string };
}

export interface AdventureModule {
  key: string;
  title: string;
  summary: string;
  levelRange: [number, number];
  estimatedMinutes: number;
  /** Maceranın geçtiği hazır dünya şablonu (harita ve keşif için) */
  world?: string;
  /** Harita mekânları (kimlik → ad/tür). Şablon dünyalar için otomatik türetilir. */
  places?: Record<string, { name: string; kind: string }>;
  /** Kampanya görevleri ve NPC'leri (etki doğrulaması ve görünüm için) */
  quests?: Record<string, { name: string; xp: number; objectives: Record<string, string> }>;
  npcs?: Record<string, { name: string }>;
  /** Modülde kullanılan homebrew canavarlar (anahtar → tanım). SRD canavarları her zaman geçerlidir. */
  monsters?: Record<string, MonsterDef>;
  /** Açılabilecek ansiklopedi kayıtları (kimlik → başlık) */
  codex?: Record<string, { name: string }>;
  start: string;
  scenes: Scene[];
}

/** Oyuncu durumunun gereksinim değerlendirmesi için ihtiyaç duyulan kısmı. */
export interface GamebookSnapshot {
  flags: Record<string, boolean>;
  itemKeys: Set<string>;
  gold: number;
  classKey: string | null;
  usedChoices: Set<string>;
  quests?: Record<string, QuestStatus>;
}

/** Oturumda saklanan oyun kitabı durumu (GameSession.flags). */
export interface GamebookState {
  moduleKey: string;
  flags: Record<string, boolean>;
  visited: string[];
  /** "sahne:seçim" */
  usedChoices: string[];
  /** Süren savaşı başlatan seçim */
  combat?: { sceneId: string; choiceId: string } | null;
  ending?: { kind: "victory" | "defeat" | "neutral"; title: string } | null;
}

export const choiceRef = (sceneId: string, choiceId: string) => `${sceneId}:${choiceId}`;

export function meetsRequirement(req: Requirement | undefined, s: GamebookSnapshot): boolean {
  if (!req) return true;
  if (req.flag && !s.flags[req.flag]) return false;
  if (req.notFlag && s.flags[req.notFlag]) return false;
  if (req.allFlags && !req.allFlags.every((f) => s.flags[f])) return false;
  if (req.anyFlags && !req.anyFlags.some((f) => s.flags[f])) return false;
  if (req.noneFlags && req.noneFlags.some((f) => s.flags[f])) return false;
  if (req.item && !s.itemKeys.has(req.item)) return false;
  if (req.minGold != null && s.gold < req.minGold) return false;
  if (req.classes && (!s.classKey || !req.classes.includes(s.classKey))) return false;
  if (req.quest && (s.quests?.[req.quest.id] ?? "unknown") !== req.quest.status) return false;
  return true;
}

export function availableChoices(scene: Scene, s: GamebookSnapshot): Choice[] {
  return scene.choices.filter((c) => meetsRequirement(c.requires, s) && !(c.once && s.usedChoices.has(choiceRef(scene.id, c.id))));
}

export const triggerRef = (sceneId: string, triggerId: string) => `${sceneId}@${triggerId}`;

/** Şu anda tetiklenecek koşullu olaylar (daha önce tetiklenmemiş ve koşulu sağlanan). */
export function dueTriggers(scene: Scene, s: GamebookSnapshot): Trigger[] {
  return (scene.triggers ?? []).filter((t) => meetsRequirement(t.requires, s) && !s.usedChoices.has(triggerRef(scene.id, t.id)));
}

/** Modülün mekân sözlüğü: açıkça verilmişse o, yoksa dünya şablonundan. */
export function modulePlaces(mod: AdventureModule): Record<string, { name: string; kind: string }> | null {
  if (mod.places) return mod.places;
  const t = mod.world ? WORLD_TEMPLATES[mod.world] : undefined;
  return t ? Object.fromEntries(t.locations.map((l) => [l.key, { name: l.name, kind: l.kind }])) : null;
}

export function sceneById(mod: AdventureModule, id: string): Scene | undefined {
  return mod.scenes.find((s) => s.id === id);
}

export function initialState(mod: AdventureModule): GamebookState {
  return { moduleKey: mod.key, flags: {}, visited: [], usedChoices: [], combat: null, ending: null };
}

/** Bir sonucun gideceği sahneyi verir (goto yoksa mevcut sahne). */
export function nextSceneId(current: string, outcome: Outcome | Choice) {
  return outcome.goto ?? current;
}

// ─────────────────────────────── DOĞRULAMA ───────────────────────────────

const ITEM_KEYS = new Set([...WEAPONS.map((w) => w.key), ...ARMOR.map((a) => a.key), ...GEAR.map((g) => g.key)]);
const MONSTER_KEYS = new Set(MONSTERS.map((m) => m.key));

/** Modülün canavar sözlüğü: SRD + modüle gömülü homebrew canavarlar. */
export function moduleMonsterLookup(mod: AdventureModule): Record<string, MonsterDef> {
  return mod.monsters ? { ...Object.fromEntries(MONSTERS.map((m) => [m.key, m])), ...mod.monsters } : Object.fromEntries(MONSTERS.map((m) => [m.key, m]));
}
const CONDITION_KEYS = new Set(Object.keys(CONDITIONS));

function outcomesOf(c: Choice): Outcome[] {
  const out: Outcome[] = [c];
  if (c.check) out.push(c.check.success, c.check.failure);
  if (c.combat) out.push(c.combat.victory, ...(c.combat.defeat ? [c.combat.defeat] : []), ...(c.combat.flee ? [c.combat.flee] : []));
  return out;
}

interface ValidationCtx {
  places: Set<string> | null;
  quests: AdventureModule["quests"];
  npcs: AdventureModule["npcs"];
  monsters: Set<string>;
  codex: AdventureModule["codex"];
}

function validateRequirement(req: Requirement | undefined, where: string, errors: string[], ctx: ValidationCtx) {
  if (!req) return;
  if (req.item && !ITEM_KEYS.has(req.item)) errors.push(`${where}: koşulda bilinmeyen eşya "${req.item}"`);
  if (req.quest && !ctx.quests?.[req.quest.id]) errors.push(`${where}: koşulda bilinmeyen görev`);
}

function validateEffects(effects: Effect[] | undefined, where: string, errors: string[], ctx: ValidationCtx) {
  const places = ctx.places;
  for (const e of effects ?? []) {
    switch (e.type) {
      case "item":
        if (!ITEM_KEYS.has(e.key)) errors.push(`${where}: bilinmeyen eşya "${e.key}"`);
        if (e.qty != null && (e.qty < 1 || e.qty > 50)) errors.push(`${where}: eşya adedi 1-50 olmalı`);
        break;
      case "gold":
        if (!Number.isInteger(e.amount) || Math.abs(e.amount) > 1000 || e.amount === 0) errors.push(`${where}: altın miktarı geçersiz`);
        break;
      case "xp":
        // Motorun tek seferlik XP sınırı 1. seviyede 150'dir; içerik bunu aşmamalı.
        if (!Number.isInteger(e.amount) || e.amount < 1 || e.amount > 150) errors.push(`${where}: XP 1-150 olmalı`);
        break;
      case "damage":
      case "heal":
        try {
          parseNotation(e.dice);
        } catch {
          errors.push(`${where}: geçersiz zar "${e.dice}"`);
        }
        break;
      case "condition":
        if (!CONDITION_KEYS.has(e.condition)) errors.push(`${where}: bilinmeyen durum "${e.condition}"`);
        break;
      case "reveal":
        if (!places) errors.push(`${where}: dünyası olmayan modülde mekân açılamaz`);
        else if (!places.has(e.location)) errors.push(`${where}: bilinmeyen mekân "${e.location}"`);
        break;
      case "quest":
        if (!ctx.quests?.[e.quest]) errors.push(`${where}: bilinmeyen görev`);
        break;
      case "objective":
        if (!ctx.quests?.[e.quest]) errors.push(`${where}: bilinmeyen görev`);
        else if (!ctx.quests[e.quest].objectives[e.objective]) errors.push(`${where}: bilinmeyen görev hedefi`);
        break;
      case "codex": {
        const m = /^(monster|entry):(.+)$/.exec(e.ref);
        if (!m) errors.push(`${where}: geçersiz kodeks kaydı`);
        else if (m[1] === "monster" && !ctx.monsters.has(m[2])) errors.push(`${where}: bilinmeyen canavar ${m[2]}`);
        else if (m[1] === "entry" && !ctx.codex?.[m[2]]) errors.push(`${where}: bilinmeyen ansiklopedi kaydı`);
        if (!["heard", "partial", "discovered"].includes(e.level)) errors.push(`${where}: geçersiz bilgi düzeyi`);
        break;
      }
      case "attitude":
        if (!ctx.npcs?.[e.npc]) errors.push(`${where}: bilinmeyen NPC`);
        if (!Number.isInteger(e.delta) || e.delta === 0 || Math.abs(e.delta) > 100) errors.push(`${where}: tutum değişimi -100..100 olmalı`);
        break;
    }
  }
}

/** Modülün yapısal doğrulaması: kırık bağlantı, ulaşılamayan sahne, çıkmaz sokak, geçersiz SRD anahtarı. */
export function validateModule(mod: AdventureModule): string[] {
  const errors: string[] = [];
  const ids = new Set<string>();
  for (const s of mod.scenes) {
    if (ids.has(s.id)) errors.push(`Yinelenen sahne kimliği: ${s.id}`);
    ids.add(s.id);
  }
  if (!ids.has(mod.start)) errors.push(`Başlangıç sahnesi yok: ${mod.start}`);
  if (mod.world && !mod.places && !WORLD_TEMPLATES[mod.world]) errors.push(`Bilinmeyen dünya şablonu: ${mod.world}`);
  const placeMap = modulePlaces(mod);
  const places = placeMap ? new Set(Object.keys(placeMap)) : null;
  const ctx: ValidationCtx = { places, quests: mod.quests, npcs: mod.npcs, monsters: new Set([...MONSTER_KEYS, ...Object.keys(mod.monsters ?? {})]), codex: mod.codex };

  for (const s of mod.scenes) {
    const w = `sahne ${s.id}`;
    validateEffects(s.onEnter, w, errors, ctx);
    const triggerIds = new Set<string>();
    for (const t of s.triggers ?? []) {
      const tw = `${w}/olay ${t.id}`;
      if (triggerIds.has(t.id)) errors.push(`${tw}: yinelenen olay kimliği`);
      triggerIds.add(t.id);
      validateRequirement(t.requires, tw, errors, ctx);
      validateEffects(t.effects, tw, errors, ctx);
      if (t.goto === s.id) errors.push(`${tw}: olay aynı sahneye yönlendiremez`);
      if (t.goto && !ids.has(t.goto)) errors.push(`${tw}: kırık bağlantı → ${t.goto}`);
    }
    if (s.place && !places?.has(s.place)) errors.push(`${w}: bilinmeyen mekân "${s.place}"`);
    if (s.weather && !WEATHERS.includes(s.weather)) errors.push(`${w}: bilinmeyen hava "${s.weather}"`);
    if (s.temperature && !TEMPERATURES.includes(s.temperature)) errors.push(`${w}: bilinmeyen sıcaklık`);
    if (s.visibility && !VISIBILITIES.includes(s.visibility)) errors.push(`${w}: bilinmeyen görüş`);
    if (s.sound && !SOUND_PROFILES[s.sound]) errors.push(`${w}: bilinmeyen ses profili "${s.sound}"`);
    if (s.ending) {
      if (s.choices.length) errors.push(`${w}: bitiş sahnesinde seçim olamaz`);
      continue;
    }
    if (!s.choices.length) errors.push(`${w}: seçim yok (çıkmaz)`);
    // En az bir koşulsuz ve tekrarlanabilir (veya sahneden çıkaran) seçim olmalı: oyuncu asla kilitlenmez.
    const escape = s.choices.some((c) => !c.requires && !c.once && (c.check || c.combat || (c.goto && c.goto !== s.id)));
    if (!escape) errors.push(`${w}: koşulsuz bir çıkış seçimi yok`);
    const choiceIds = new Set<string>();
    for (const c of s.choices) {
      const cw = `${w}/${c.id}`;
      if (choiceIds.has(c.id)) errors.push(`${cw}: yinelenen seçim kimliği`);
      choiceIds.add(c.id);
      if (c.check && c.combat) errors.push(`${cw}: aynı seçimde hem kontrol hem savaş olamaz`);
      if (!c.label.trim()) errors.push(`${cw}: seçim metni boş`);
      validateRequirement(c.requires, cw, errors, ctx);
      if (c.check) {
        if (c.check.dc < 5 || c.check.dc > 30) errors.push(`${cw}: KS 5-30 olmalı`);
        if (c.check.kind === "save" && !c.check.ability) errors.push(`${cw}: kurtarma için yetenek gerekli`);
        if (c.check.kind === "check" && !c.check.skill && !c.check.ability) errors.push(`${cw}: kontrol için beceri veya yetenek gerekli`);
        if (c.check.skill && !SKILL_KEYS.includes(c.check.skill)) errors.push(`${cw}: bilinmeyen beceri ${c.check.skill}`);
        if (c.check.ability && !ABILITIES.includes(c.check.ability)) errors.push(`${cw}: bilinmeyen yetenek ${c.check.ability}`);
        const stays = (o: Outcome) => !o.goto || o.goto === s.id;
        if (!c.once && (stays(c.check.failure) || stays(c.check.success))) errors.push(`${cw}: sonucu aynı sahnede kalan kontrol "once" olmalı`);
      }
      if (c.combat) {
        if (!c.combat.monsters.length) errors.push(`${cw}: savaşta canavar yok`);
        for (const m of c.combat.monsters) {
          if (!ctx.monsters.has(m.key)) errors.push(`${cw}: bilinmeyen canavar ${m.key}`);
          if (m.count < 1 || m.count > 6) errors.push(`${cw}: canavar adedi 1-6 olmalı`);
        }
        if (!c.combat.victory.goto || c.combat.victory.goto === s.id) errors.push(`${cw}: zafer sonucu başka bir sahneye gitmeli`);
      }
      if (!c.check && !c.combat && !c.once && (!c.goto || c.goto === s.id) && c.effects?.length) errors.push(`${cw}: aynı sahnede kalan etkili seçim "once" olmalı`);
      for (const o of outcomesOf(c)) {
        if (o.goto && !ids.has(o.goto)) errors.push(`${cw}: kırık bağlantı → ${o.goto}`);
        validateEffects(o.effects, cw, errors, ctx);
      }
    }
  }

  // Ulaşılabilirlik
  const reach = new Set<string>();
  const stack = ids.has(mod.start) ? [mod.start] : [];
  while (stack.length) {
    const id = stack.pop()!;
    if (reach.has(id)) continue;
    reach.add(id);
    const s = sceneById(mod, id);
    for (const c of s?.choices ?? []) for (const o of outcomesOf(c)) if (o.goto && !reach.has(o.goto)) stack.push(o.goto);
    for (const t of s?.triggers ?? []) if (t.goto && !reach.has(t.goto)) stack.push(t.goto);
  }
  for (const s of mod.scenes) if (!reach.has(s.id)) errors.push(`Ulaşılamayan sahne: ${s.id}`);
  if (!mod.scenes.some((s) => s.ending)) errors.push("Modülde bitiş sahnesi yok");
  return errors;
}
