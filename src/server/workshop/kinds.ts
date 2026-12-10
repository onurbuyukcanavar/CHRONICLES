// Macera Atölyesi — AI öneri türleri. Her tür: modelin çağırdığı tek araç (JSON Schema), sunucunun Zod doğrulaması
// ve kısa talimat. Saf modül (test edilebilir). AI'ın ürettiği hiçbir şey kabul edilmeden oyuna eklenmez.
import { z } from "zod";
import { ABILITIES, CONDITIONS, DAMAGE_TYPES, SIZES, SKILL_KEYS, type Skill } from "@/content/srd/core";
import { LIGHTINGS, MOODS, TIMES, WEATHERS } from "@/engine/atmosphere";
import { CR_XP } from "@/engine/encounter";

export const WORKSHOP_KINDS = ["idea", "story", "npc", "quest", "encounter", "secrets", "dialogue", "branches", "endings", "scene", "review", "monster"] as const;
export type WorkshopKind = (typeof WORKSHOP_KINDS)[number];

/** Önerinin neye ihtiyaç duyduğu: kampanya, hedef sahne ya da hedef NPC. */
export type WorkshopTarget = "none" | "campaign" | "scene" | "npc";

const t = (max: number) => z.string().trim().max(max);
const req = (max: number) => t(max).min(1);

// ─────────────────────────────── yük şemaları ───────────────────────────────

const ideaSchema = z.object({ name: req(80), genre: t(60), theme: t(200), pitch: req(800), conflict: t(800), antagonist: t(400), hook: t(400) });
const npcItem = z.object({
  name: req(80), species: t(60), age: t(40), occupation: t(80), appearance: t(1000), personality: t(1000), speechStyle: t(500),
  motivation: t(1000), goal: t(1000), fear: t(500), secrets: t(2000), backstory: t(3000), knowledge: t(2000),
  defaultAttitude: z.enum(["hostile", "unfriendly", "neutral", "friendly", "helpful"]), dialogue: z.array(t(300)).max(8),
});
const questItem = z.object({
  name: req(80), kind: z.enum(["main", "side", "personal"]), summary: t(500), description: t(3000), xpReward: z.number().int().min(0).max(150),
  giver: t(80), objectives: z.array(z.object({ description: req(300), optional: z.boolean(), hidden: z.boolean() })).min(1).max(8),
});
const encounterItem = z.object({ name: req(80), description: t(2000), monsters: z.array(z.object({ key: req(60), count: z.number().int().min(1).max(6) })).min(1).max(6) });
const branchItem = z.object({
  label: req(160), kind: z.enum(["plain", "check"]), skill: t(30), dc: z.number().int().min(5).max(30), failureText: t(600),
  sceneName: req(80), sceneDescription: req(4000), mood: z.enum(MOODS),
});
const endingItem = z.object({ title: req(80), kind: z.enum(["victory", "defeat", "neutral"]), description: req(4000), label: req(160) });
const issueItem = z.object({ severity: z.enum(["error", "warning", "info"]), title: req(160), detail: t(1000), suggestion: t(1000) });
const named = z.object({ name: req(60), description: req(1000) });
const monsterAi = z.object({
  name: req(80), type: req(60), size: z.enum(Object.keys(SIZES) as [string, ...string[]]), alignment: t(60),
  ac: z.number().int().min(1).max(30), hp: z.number().int().min(1).max(1000), hitDice: req(20),
  speedWalk: z.number().int().min(0).max(200), speedFly: z.number().int().min(0).max(200), speedSwim: z.number().int().min(0).max(200),
  str: z.number().int().min(1).max(30), dex: z.number().int().min(1).max(30), con: z.number().int().min(1).max(30),
  int: z.number().int().min(1).max(30), wis: z.number().int().min(1).max(30), cha: z.number().int().min(1).max(30),
  cr: z.number().refine((v) => CR_XP[String(v)] != null, "Geçersiz Meydan Okuma"),
  senses: t(200), languages: t(200),
  resistances: z.array(z.enum(Object.keys(DAMAGE_TYPES) as [string, ...string[]])).max(13),
  immunities: z.array(z.enum(Object.keys(DAMAGE_TYPES) as [string, ...string[]])).max(13),
  conditionImmunities: z.array(z.enum(Object.keys(CONDITIONS) as [string, ...string[]])).max(15),
  traits: z.array(named).max(6),
  actions: z
    .array(named.extend({ attackBonus: z.number().int().min(-5).max(20), damage: t(20), damageType: z.union([z.enum(Object.keys(DAMAGE_TYPES) as [string, ...string[]]), z.literal("")]) }))
    .min(1)
    .max(6),
  description: t(2000), habitat: t(200), behavior: t(1000), lore: t(4000),
});

export const PAYLOAD_SCHEMAS = {
  idea: z.object({ ideas: z.array(ideaSchema).min(1).max(3) }),
  story: z.object({ summary: t(500), playerIntro: t(1500), mainStory: t(6000), mainConflict: t(2000), antagonist: t(2000), turningPoints: t(4000), secrets: t(6000) }),
  npc: z.object({ npcs: z.array(npcItem).min(1).max(4) }),
  quest: z.object({ quests: z.array(questItem).min(1).max(3) }),
  encounter: z.object({ encounters: z.array(encounterItem).min(1).max(3) }),
  secrets: z.object({ secrets: z.array(req(1000)).min(1).max(6) }),
  dialogue: z.object({ lines: z.array(z.object({ situation: req(160), line: req(400) })).min(1).max(10) }),
  branches: z.object({ options: z.array(branchItem).min(2).max(4) }),
  endings: z.object({ endings: z.array(endingItem).min(1).max(4) }),
  scene: z.object({ description: req(6000), mood: z.enum(MOODS), lightLevel: z.enum(LIGHTINGS), timeOfDay: z.enum(TIMES), weather: z.union([z.enum(WEATHERS), z.literal("")]), possibleEvents: t(4000), dmNotes: t(6000) }),
  review: z.object({ issues: z.array(issueItem).max(12) }),
  monster: z.object({ monster: monsterAi }),
} satisfies Record<WorkshopKind, z.ZodType>;

export type WorkshopPayload<K extends WorkshopKind> = z.infer<(typeof PAYLOAD_SCHEMAS)[K]>;
export type MonsterSuggestion = z.infer<typeof monsterAi>;

export function parsePayload(kind: WorkshopKind, value: unknown): { ok: true; value: unknown } | { ok: false; errors: string[] } {
  const r = PAYLOAD_SCHEMAS[kind].safeParse(value);
  return r.success ? { ok: true, value: r.data } : { ok: false, errors: r.error.issues.map((i) => `${i.path.join(".") || "(öneri)"}: ${i.message}`) };
}

/** AI canavar önerisi → Bestiary girdisi (MonsterInput biçimi). Saldırısı olmayan eylemler açıklama olarak kalır. */
export function monsterSuggestionToInput(m: MonsterSuggestion) {
  const speed: Record<string, number> = { walk: m.speedWalk };
  if (m.speedFly) speed.fly = m.speedFly;
  if (m.speedSwim) speed.swim = m.speedSwim;
  return {
    name: m.name, type: m.type, size: m.size, alignment: m.alignment || "Tarafsız", ac: m.ac, hp: m.hp, hitDice: m.hitDice, speed,
    str: m.str, dex: m.dex, con: m.con, int: m.int, wis: m.wis, cha: m.cha, cr: m.cr,
    senses: m.senses, languages: m.languages || "—",
    ...(m.resistances.length ? { resistances: m.resistances } : {}),
    ...(m.immunities.length ? { immunities: m.immunities } : {}),
    ...(m.conditionImmunities.length ? { conditionImmunities: m.conditionImmunities } : {}),
    ...(m.traits.length ? { traits: m.traits } : {}),
    actions: m.actions.map((a) => ({
      name: a.name,
      description: a.description,
      ...(a.damage && a.damageType ? { attack: { bonus: a.attackBonus, damage: a.damage, damageType: a.damageType } } : {}),
    })),
    description: m.description, habitat: m.habitat, behavior: m.behavior, ...(m.lore ? { lore: m.lore } : {}),
  };
}

// ─────────────────────────────── araç tanımları (JSON Schema) ───────────────────────────────

const S = (description: string, extra: Record<string, unknown> = {}) => ({ type: "string", description, ...extra });
const I = (description: string) => ({ type: "integer", description });
const N = (description: string) => ({ type: "number", description });
const B = (description: string) => ({ type: "boolean", description });
const A = (items: unknown, description?: string) => ({ type: "array", items, ...(description ? { description } : {}) });
const O = (properties: Record<string, unknown>) => ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const E = (values: readonly string[], description: string) => S(description, { enum: [...values] });

const MONSTER_TOOL_PROPS = {
  name: S("Türkçe ad"), type: S("Tür (ör. Canavar, Ölümsüz, İblis)"), size: E(Object.keys(SIZES), "Boyut"), alignment: S("Yönelim"),
  ac: I("Zırh Sınıfı"), hp: I("Ortalama Can Puanı"), hitDice: S("Can zarı, ör. 4d8+4"),
  speedWalk: I("Yürüme hızı (ft)"), speedFly: I("Uçma hızı (ft, yoksa 0)"), speedSwim: I("Yüzme hızı (ft, yoksa 0)"),
  str: I("GÜÇ"), dex: I("ÇEV"), con: I("DAY"), int: I("ZEK"), wis: I("BİL"), cha: I("KAR"),
  cr: N(`Meydan Okuma: ${Object.keys(CR_XP).slice(0, 12).join(", ")}…`),
  senses: S("Duyular"), languages: S("Diller"),
  resistances: A(E(Object.keys(DAMAGE_TYPES), "Hasar türü")), immunities: A(E(Object.keys(DAMAGE_TYPES), "Hasar türü")),
  conditionImmunities: A(E(Object.keys(CONDITIONS), "Durum")),
  traits: A(O({ name: S("Özellik adı"), description: S("Açıklama") })),
  actions: A(O({ name: S("Eylem adı"), description: S("Açıklama"), attackBonus: I("Saldırı bonusu (saldırı değilse 0)"), damage: S("Hasar zarı XdY+Z (saldırı değilse boş)"), damageType: S("Hasar türü anahtarı (saldırı değilse boş)", { enum: [...Object.keys(DAMAGE_TYPES), ""] }) })),
  description: S("Görünüş ve genel açıklama"), habitat: S("Yaşam alanı"), behavior: S("Davranış ve taktik"), lore: S("Hikâye geçmişi"),
};

export const PAYLOAD_TOOL_SCHEMAS: Record<WorkshopKind, Record<string, unknown>> = {
  idea: O({ ideas: A(O({ name: S("Macera adı"), genre: S("Tür"), theme: S("Tema"), pitch: S("2-4 cümlelik özet"), conflict: S("Ana çatışma"), antagonist: S("Ana antagonist"), hook: S("Oyuncuyu içine çeken kanca") }), "1-3 fikir") }),
  story: O({ summary: S("Kısa özet"), playerIntro: S("Oyuncuya okunacak tanıtım"), mainStory: S("Ana hikâye (DM)"), mainConflict: S("Ana çatışma"), antagonist: S("Antagonist: kim, ne istiyor, yöntemleri"), turningPoints: S("Dönüm noktaları (madde madde)"), secrets: S("DM sırları") }),
  npc: O({ npcs: A(O({ name: S("Ad"), species: S("Halk/ırk"), age: S("Yaş"), occupation: S("Meslek"), appearance: S("Görünüş"), personality: S("Kişilik"), speechStyle: S("Konuşma tarzı"), motivation: S("Motivasyon"), goal: S("Hedef"), fear: S("Korku"), secrets: S("Sırları (DM)"), backstory: S("Geçmiş"), knowledge: S("Bildikleri"), defaultAttitude: E(["hostile", "unfriendly", "neutral", "friendly", "helpful"], "Oyuncuya başlangıç tutumu"), dialogue: A(S("Örnek replik"), "2-5 örnek replik") }), "1-4 NPC") }),
  quest: O({ quests: A(O({ name: S("Görev adı"), kind: E(["main", "side", "personal"], "Tür"), summary: S("Özet"), description: S("Açıklama (DM)"), xpReward: I("XP ödülü (0-150)"), giver: S("Görevi veren NPC adı (kampanyadaki birebir ad ya da boş)"), objectives: A(O({ description: S("Hedef"), optional: B("İsteğe bağlı mı"), hidden: B("Oyuncudan gizli mi") })) }), "1-3 görev") }),
  encounter: O({ encounters: A(O({ name: S("Karşılaşma adı"), description: S("Savaş başında okunacak sahne"), monsters: A(O({ key: S("Canavar listesindeki anahtar"), count: I("Adet (1-6)") })) }), "1-3 karşılaşma") }),
  secrets: O({ secrets: A(S("Bir sır / gizli olay"), "1-6 sır") }),
  dialogue: O({ lines: A(O({ situation: S("Durum (ör. ilk karşılaşma, tehdit edilince)"), line: S("NPC'nin repliği") }), "3-10 replik") }),
  branches: O({ options: A(O({ label: S("Oyuncunun seçeneği"), kind: E(["plain", "check"], "Doğrudan ya da beceri kontrollü"), skill: E([...SKILL_KEYS, ""], "Kontrol becerisi (plain ise boş)"), dc: I("KS (plain ise 10)"), failureText: S("Kontrol başarısızsa anlatım (plain ise boş)"), sceneName: S("Bu yolun götürdüğü yeni sahnenin adı"), sceneDescription: S("Yeni sahnenin oyuncuya okunan açıklaması"), mood: E(MOODS, "Yeni sahnenin havası") }), "2-4 yol") }),
  endings: O({ endings: A(O({ title: S("Sonun adı"), kind: E(["victory", "defeat", "neutral"], "Son türü"), description: S("Son sahnesinin anlatımı"), label: S("Bu sona götüren seçeneğin metni") }), "1-4 son") }),
  scene: O({ description: S("Oyuncuya okunacak sahne açıklaması"), mood: E(MOODS, "Hava"), lightLevel: E(LIGHTINGS, "Işık"), timeOfDay: E(TIMES, "Saat"), weather: E([...WEATHERS, ""], "Hava durumu (içerideyse boş)"), possibleEvents: S("Olası olaylar (DM)"), dmNotes: S("DM notları") }),
  review: O({ issues: A(O({ severity: E(["error", "warning", "info"], "Önem"), title: S("Sorun"), detail: S("Ayrıntı"), suggestion: S("Öneri") }), "En fazla 12 tutarsızlık") }),
  monster: O({ monster: O(MONSTER_TOOL_PROPS) }),
};

// ─────────────────────────────── etiketler ve talimatlar ───────────────────────────────

export const WORKSHOP_KIND_INFO: Record<WorkshopKind, { label: string; target: WorkshopTarget; hint: string }> = {
  idea: { label: "Macera fikri", target: "none", hint: "Üç farklı macera fikri; birini seçip kampanya olarak kur." },
  story: { label: "Ana hikâye", target: "campaign", hint: "Özet, tanıtım, ana hikâye, çatışma, antagonist, dönüm noktaları ve sırlar." },
  npc: { label: "NPC tasarla", target: "campaign", hint: "Kişiliği, sırları ve örnek replikleriyle NPC'ler." },
  quest: { label: "Yan görev", target: "campaign", hint: "Hedefleri ve ödülüyle görevler." },
  encounter: { label: "Karşılaşma öner", target: "campaign", hint: "Önerilen seviyeye uygun düşman grupları." },
  secrets: { label: "Gizli sırlar", target: "campaign", hint: "Kampanyanın DM sırlarına eklenecek gizli olaylar." },
  dialogue: { label: "Diyalog yaz", target: "npc", hint: "Seçili NPC için duruma göre replikler." },
  branches: { label: "Alternatif yollar", target: "scene", hint: "Seçili sahneden dallanan seçenekler ve her birinin yeni sahnesi." },
  endings: { label: "Farklı sonlar", target: "campaign", hint: "Son sahneleri; bir sahne seçersen ona bağlanır." },
  scene: { label: "Sahne açıklaması", target: "scene", hint: "Seçili sahnenin anlatımı ve atmosferi." },
  review: { label: "Tutarsızlık incelemesi", target: "campaign", hint: "AI hikâyedeki çelişkileri ve boşlukları raporlar (hiçbir şey değiştirmez)." },
  monster: { label: "Canavar öner", target: "none", hint: "Bestiary'ye eklenebilecek, savaş motoruyla uyumlu bir canavar." },
};

export const WORKSHOP_INSTRUCTIONS: Record<WorkshopKind, string> = {
  idea: "Birbirinden belirgin biçimde farklı 3 macera fikri üret (tür, ton ve çatışma bakımından).",
  story: "Kampanya için ana hikâye iskeletini yaz. Var olan alanlarla tutarlı ol; dolu alanları geliştir, boş olanları doldur.",
  npc: "Kampanyaya uyan 2-3 NPC tasarla. Var olan NPC'leri tekrar etme. Her birinin bir sırrı ve oyuncuyla ilişkisi olsun.",
  quest: "Kampanyaya bağlanan 1-3 yan görev tasarla. Hedefler somut ve oyunda doğrulanabilir olsun. XP ödülünü önerilen seviyeye göre makul tut.",
  encounter: "Önerilen seviyedeki tek bir kahraman için dengeli 1-3 karşılaşma öner. Yalnızca canavar listesindeki anahtarları kullan.",
  secrets: "Kampanyanın gizli olaylarını ve sırlarını yaz: oyuncunun keşfedebileceği, hikâyeyi değiştiren gerçekler.",
  dialogue: "Seçili NPC'nin kişiliğine ve konuşma tarzına uygun, farklı durumlarda söyleyeceği replikler yaz.",
  branches: "Seçili sahnede oyuncunun önemli bir karar verdiği 2-4 farklı yol tasarla (ör. savun / anlaş / kaç / araştır). Her yol ayrı bir yeni sahneye çıkar.",
  endings: "Kampanya için birbirinden farklı sonlar tasarla (zafer, bedelli zafer, yenilgi, belirsiz…).",
  scene: "Seçili sahnenin oyuncuya okunacak atmosferik açıklamasını ve DM notlarını yaz.",
  review: "Kampanyadaki tutarsızlıkları, mantık boşluklarını, eksik bağlantıları ve çelişen bilgileri bul. Sorun yoksa boş liste döndür.",
  monster: "SRD 5.2 ölçeğine uyan özgün bir canavar tasarla. Saldırı eylemlerine saldırı bonusu, hasar zarı ve hasar türü ver; Meydan Okuma'yı istatistiklerle tutarlı seç.",
};

export const WORKSHOP_SYSTEM = `Sen CHRONICLES'ın Macera Atölyesi'nde bir Dungeon Master'a yardım eden macera tasarımcısısın.
- Türkçe yaz. D&D 2024 / SRD 5.2 kurallarına ve ölçeğine uy; telifli kitaplardan ad, karakter ya da metin kopyalama.
- Çıktını YALNIZCA verilen aracı bir kez çağırarak ver; araç dışında metin yazma.
- Önerilerin taslaktır: DM önizleyip düzenleyecek. Var olan kampanya bilgileriyle tutarlı ol, onları tekrar etme.
- Oyuncuya görünen metinlerde DM sırlarını açığa vurma.`;

export const toolNameFor = (kind: WorkshopKind) => `oneri_${kind}`;

/** Atölyede ikinci denemede modele dönen hata metni için üst sınır */
export const MAX_ATTEMPTS = 2;

export const SKILL_KEY_SET = new Set<string>(SKILL_KEYS as Skill[]);
export const ABILITY_SET = new Set<string>(ABILITIES);

/** Kabul öncesi denetimin girdisi: kaç yeni kayıt eklenecek ve hangi canavar anahtarları kullanılıyor. */
export type AcceptRoom = { what: "npcs" | "quests" | "encounters" | "scenes"; n: number; label: string };
export interface AcceptPlan {
  room: AcceptRoom | null;
  monsterKeys: string[];
}

/** Seçilmiş öğelere göre kabulün ihtiyaçlarını çıkarır (saf). */
export function planAccept(kind: WorkshopKind, value: unknown, picked: <T>(l: T[]) => T[]): AcceptPlan {
  const room = (what: AcceptRoom["what"], n: number, label: string): AcceptPlan => ({ room: { what, n, label }, monsterKeys: [] });
  switch (kind) {
    case "npc": return room("npcs", picked((value as WorkshopPayload<"npc">).npcs).length, "NPC");
    case "quest": return room("quests", picked((value as WorkshopPayload<"quest">).quests).length, "görev");
    case "branches": return room("scenes", picked((value as WorkshopPayload<"branches">).options).length, "sahne");
    case "endings": return room("scenes", picked((value as WorkshopPayload<"endings">).endings).length, "sahne");
    case "encounter": {
      const list = picked((value as WorkshopPayload<"encounter">).encounters);
      return { room: { what: "encounters", n: list.length, label: "karşılaşma" }, monsterKeys: [...new Set(list.flatMap((e) => e.monsters.map((m) => m.key)))] };
    }
    default: return { room: null, monsterKeys: [] };
  }
}

/**
 * Kabul planını sınırlar ve bilinen canavarlarla karşılaştırır (saf). Sorun yoksa null döner.
 * Çok öğeli kabulde yarım kalmayı önlemek için hiçbir kayıt yazılmadan önce çağrılır.
 */
export function checkAccept(plan: AcceptPlan, count: number, limits: Record<AcceptRoom["what"], number>, isKnownMonster: (key: string) => boolean): { status: 400 | 409; message: string } | null {
  if (plan.room) {
    const { what, n, label } = plan.room;
    if (n === 0) return { status: 400, message: "Eklenecek öğe seçilmedi." };
    if (count + n > limits[what]) return { status: 409, message: `Bir kampanyada en fazla ${limits[what]} ${label} olabilir; ${Math.max(0, limits[what] - count)} yer kaldı.` };
  }
  const unknown = plan.monsterKeys.filter((k) => !isKnownMonster(k));
  if (unknown.length) return { status: 400, message: `Bilinmeyen canavar: ${unknown.join(", ")}. Anahtarı düzelt ya da o karşılaşmayı seçimden çıkar.` };
  return null;
}
