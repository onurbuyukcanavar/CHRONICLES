// AI DM'in kullanabileceği SABİT araç seti. Araç listesi oturum boyunca değişmez (önbellek ve
// düşünme bağlama kuralı için). Her aracın girdisi Zod ile doğrulanır; tüm sayılar ve zarlar
// sunucudaki oyun motoru tarafından üretilir. AI yalnızca "ne olacağını" önerir.
import { z } from "zod";
import { ABILITIES, CONDITIONS, SKILL_KEYS, type Skill } from "@/content/srd/core";
import { LOCATION_KINDS, SOUND_PROFILES, TEMPERATURES, VISIBILITIES, WEATHERS } from "@/engine/atmosphere";

const ability = z.enum(ABILITIES);
const skill = z.enum(SKILL_KEYS as [Skill, ...Skill[]]);
const mode = z.enum(["none", "advantage", "disadvantage"]);
const conditionKeys = Object.keys(CONDITIONS) as [string, ...string[]];
/** SRD anahtarı ya da kullanıcının homebrew canavarı (hb-…); varlığı yürütücüde doğrulanır. */
const monsterKey = z.string().regex(/^(hb-[a-f0-9]{12}|[a-z0-9-]{2,40})$/, "Geçersiz canavar anahtarı");
const diceNotation = z.string().regex(/^\s*\d{1,2}d(4|6|8|10|12|20)(\s*[+-]\s*\d{1,2})?\s*$/, "Zar notasyonu XdY(+Z) olmalı");

export const ToolInputs = {
  request_roll: z.object({
    kind: z.enum(["check", "save", "attack", "death"]),
    reason: z.string().min(1).max(160),
    skill: skill.optional(),
    ability: ability.optional(),
    dc: z.number().int().min(1).max(30).optional(),
    weapon: z.string().max(60).optional(),
    spell_key: z.string().max(60).optional(),
    slot_level: z.number().int().min(1).max(9).optional(),
    target_id: z.string().max(40).optional(),
    advantage: mode.optional(),
  }),
  cast_spell: z.object({
    spell_key: z.string().min(1).max(60),
    slot_level: z.number().int().min(1).max(9).optional(),
    target_ids: z.array(z.string().max(40)).max(12).optional(),
  }),
  start_combat: z.object({
    monsters: z.array(z.object({ key: monsterKey, count: z.number().int().min(1).max(12) })).min(1).max(6),
    player_advantage: mode.optional(),
  }),
  monster_attack: z.object({
    combatant_id: z.string().min(1).max(40),
    action: z.string().min(1).max(60),
    advantage: mode.optional(),
  }),
  next_turn: z.object({}),
  end_combat: z.object({ outcome: z.enum(["victory", "fled", "truce", "defeat"]) }),
  damage_player: z.object({ dice: diceNotation, damage_type: z.string().max(20), reason: z.string().min(1).max(160) }),
  heal_player: z.object({ dice: diceNotation, reason: z.string().min(1).max(160) }),
  set_condition: z.object({ target: z.string().min(1).max(40), condition: z.enum(conditionKeys), active: z.boolean() }),
  award_xp: z.object({ amount: z.number().int().min(1).max(5000), reason: z.string().min(1).max(160) }),
  give_item: z.object({ item_key: z.string().min(1).max(60), quantity: z.number().int().min(1).max(50), reason: z.string().min(1).max(160) }),
  change_gold: z.object({ gp: z.number().int().min(-1000).max(1000), reason: z.string().min(1).max(160) }),
  rest: z.object({ kind: z.enum(["short", "long"]) }),
  remember: z.object({
    kind: z.enum(["fact", "npc", "thread", "decision", "secret", "world-change"]),
    content: z.string().min(1).max(600),
    importance: z.number().int().min(1).max(5),
    journal: z
      .object({
        title: z.string().min(1).max(100),
        category: z.enum(["discovery", "npc", "quest-start", "quest-complete", "decision", "combat", "triumph", "failure", "item", "milestone", "dialogue", "growth"]),
        content: z.string().min(1).max(1200),
      })
      .optional(),
  }),
  set_scene: z.object({
    title: z.string().min(1).max(80),
    location: z.string().min(1).max(80),
    mood: z.enum(["calm", "mysterious", "tense", "dangerous", "combat", "festive", "somber", "eerie"]),
    lighting: z.enum(["bright", "dim", "dark"]),
    weather: z.enum(WEATHERS).optional(),
    time_of_day: z.enum(["dawn", "morning", "noon", "afternoon", "dusk", "night", "midnight"]),
    temperature: z.enum(TEMPERATURES).optional(),
    visibility: z.enum(VISIBILITIES).optional(),
    location_kind: z.enum(LOCATION_KINDS).optional(),
    sound: z.enum(Object.keys(SOUND_PROFILES) as [string, ...string[]]).optional(),
  }),
  reveal_location: z.object({
    name: z.string().min(1).max(80),
    level: z.enum(["discovered", "known"]),
  }),
  update_quest: z.object({
    quest: z.string().min(1).max(80),
    status: z.enum(["active", "completed", "failed"]),
  }),
  complete_objective: z.object({
    quest: z.string().min(1).max(80),
    objective: z.number().int().min(1).max(12),
  }),
  reveal_lore: z.object({
    name: z.string().min(1).max(80),
    level: z.enum(["heard", "partial", "discovered"]),
  }),
  npc_attitude: z.object({
    npc: z.string().min(1).max(80),
    delta: z.number().int().min(-40).max(40).refine((v) => v !== 0, "0 olamaz"),
    reason: z.string().min(1).max(160),
  }),
} as const;

export type DmToolName = keyof typeof ToolInputs;
export type DmToolInput<N extends DmToolName> = z.infer<(typeof ToolInputs)[N]>;
export const DM_TOOL_NAMES = Object.keys(ToolInputs) as DmToolName[];

/** Oyuncunun zar atmasını bekleyen araç: döngü burada durur. */
export const PAUSING_TOOLS: ReadonlySet<DmToolName> = new Set(["request_roll"]);

const str = (description: string, extra: Record<string, unknown> = {}) => ({ type: "string", description, ...extra });
const int = (description: string) => ({ type: "integer", description });
const modeProp = (d: string) => str(d, { enum: ["none", "advantage", "disadvantage"] });
const obj = (properties: Record<string, unknown>, required: string[]) => ({ type: "object", properties, required, additionalProperties: false });

/** Sağlayıcıdan bağımsız araç tanımı (JSON Schema). Sayısal sınırlar şemada değil, Zod'da denetlenir. */
export interface DmToolDef {
  name: DmToolName;
  description: string;
  input_schema: Record<string, unknown>;
}

export const DM_TOOLS: DmToolDef[] = [
  {
    name: "request_roll",
    description:
      "Oyuncudan zar atmasını iste. Sonucu belirsiz ve başarısızlığın anlamlı bir bedeli olan her eylemde kullan. Oyuncu 'Zarı At' düğmesine basana kadar anlatım durur; sonuç sana araç sonucu olarak döner. kind=check: yetenek kontrolü (skill veya ability + dc). kind=save: kurtarma atışı (ability + dc). kind=attack: savaşta oyuncunun saldırısı — weapon (karakterin silah adı) VEYA spell_key (saldırı büyüsü; seviyeliyse slot_level) ve target_id (savaşçı kimliği) ver; hedefin ZS'si ve hasar motor tarafından uygulanır. kind=death: oyuncu 0 CP'deyken sırası geldiğinde ölüm kurtarması. dc'yi SRD ölçeğine göre seç: 5 çok kolay, 10 kolay, 15 orta, 20 zor, 25 çok zor.",
    input_schema: obj(
      {
        kind: str("check | save | attack | death", { enum: ["check", "save", "attack", "death"] }),
        reason: str("Atışın kısa Türkçe gerekçesi, oyuncuya gösterilir"),
        skill: str("Beceri anahtarı (check için)", { enum: SKILL_KEYS }),
        ability: str("Yetenek anahtarı (save için zorunlu; beceri yoksa check için)", { enum: [...ABILITIES] }),
        dc: int("Zorluk Sınıfı (check/save için zorunlu)"),
        weapon: str("Saldırıda kullanılan silahın karakter sayfasındaki adı"),
        spell_key: str("Saldırı büyüsünün SRD anahtarı (ör. fire-bolt)"),
        slot_level: int("Seviyeli büyüde harcanacak yuva seviyesi"),
        target_id: str("Saldırı hedefinin savaşçı kimliği"),
        advantage: modeProp("Avantaj durumu"),
      },
      ["kind", "reason"],
    ),
  },
  {
    name: "cast_spell",
    description:
      "Oyuncu saldırı zarı gerektirmeyen bir büyü yaptığında kullan (kurtarma atışlı, iyileştirme veya fayda büyüleri). Motor büyünün bilinip hazırlandığını doğrular, yuvayı harcar; kurtarma büyülerinde hedef canavarlar oyuncunun Büyü KS'sine karşı kurtarma atar ve hasar uygulanır; iyileştirme büyüleri oyuncuyu iyileştirir. Saldırı büyüleri için request_roll(kind=attack) kullan.",
    input_schema: obj(
      {
        spell_key: str("Büyünün SRD anahtarı"),
        slot_level: int("Harcanacak yuva seviyesi (cantrip için verme)"),
        target_ids: { type: "array", items: { type: "string" }, description: "Hedef savaşçı kimlikleri" },
      },
      ["spell_key"],
    ),
  },
  {
    name: "start_combat",
    description:
      "Savaşı başlat. Yalnızca canavar listesindeki anahtarları kullan (SRD ve, varsa, DM'in kendi canavarları). Motor her canavarı SRD istatistikleriyle oluşturur, oyuncu dahil herkesin inisiyatifini atar ve sırayı döndürür. Zaten süren bir savaş varken çağırma.",
    input_schema: obj(
      {
        monsters: {
          type: "array",
          items: obj({ key: str("Canavar anahtarı (canavar listesinden)"), count: int("Adet") }, ["key", "count"]),
        },
        player_advantage: modeProp("Oyuncunun inisiyatif avantajı (ör. pusu kurduysa)"),
      },
      ["monsters"],
    ),
  },
  {
    name: "monster_attack",
    description:
      "Sırası gelen canavarın oyuncuya stat bloğundaki bir saldırı eylemiyle saldırmasını çöz. Motor saldırı zarını oyuncunun ZS'sine karşı atar, isabette hasarı (dirençlerle) oyuncuya uygular. Eylem adı canavarın SRD eylemlerinden biri olmalı.",
    input_schema: obj(
      { combatant_id: str("Saldıran canavarın savaşçı kimliği"), action: str("SRD eylem adı (ör. Pala, Isırma)"), advantage: modeProp("Avantaj durumu") },
      ["combatant_id", "action"],
    ),
  },
  { name: "next_turn", description: "Savaşta sırayı bir sonraki ayakta kalan savaşçıya geçir. Sırası gelen savaşçıyı döndürür.", input_schema: obj({}, []) },
  {
    name: "end_combat",
    description: "Savaşı bitir. victory: yenilen canavarların SRD XP'si oyuncuya verilir. fled/truce/defeat: XP yok.",
    input_schema: obj({ outcome: str("Sonuç", { enum: ["victory", "fled", "truce", "defeat"] }) }, ["outcome"]),
  },
  {
    name: "damage_player",
    description: "Savaş saldırısı dışındaki hasar (tuzak, düşme, çevre). Hasar zarı sunucuda atılır ve dirençlerle uygulanır. Kurtarma atışı gerekiyorsa önce request_roll(kind=save) kullan.",
    input_schema: obj({ dice: str("Zar notasyonu, ör. 2d6 veya 1d10+2"), damage_type: str("Hasar türü anahtarı (fire, piercing, ...)"), reason: str("Gerekçe") }, ["dice", "damage_type", "reason"]),
  },
  {
    name: "heal_player",
    description: "Oyuncuyu iksir, NPC yardımı vb. ile iyileştir. Zar sunucuda atılır.",
    input_schema: obj({ dice: str("Zar notasyonu, ör. 2d4+2"), reason: str("Gerekçe") }, ["dice", "reason"]),
  },
  {
    name: "set_condition",
    description: "Oyuncuya ('player') veya bir savaşçıya SRD durumu ekle/kaldır.",
    input_schema: obj(
      { target: str("'player' veya savaşçı kimliği"), condition: str("SRD durum anahtarı", { enum: Object.keys(CONDITIONS) }), active: { type: "boolean", description: "true: ekle, false: kaldır" } },
      ["target", "condition", "active"],
    ),
  },
  {
    name: "award_xp",
    description: "Savaş dışı başarılar için XP ver (bulmaca, diplomasi, görev). Savaş XP'si end_combat ile otomatik verilir.",
    input_schema: obj({ amount: int("XP miktarı"), reason: str("Gerekçe") }, ["amount", "reason"]),
  },
  {
    name: "give_item",
    description: "Oyuncuya SRD kataloğundan bir eşya ver. Yalnızca katalog anahtarları geçerlidir (ör. potion-of-healing, rope-hempen, torch, dagger).",
    input_schema: obj({ item_key: str("Katalog eşya anahtarı"), quantity: int("Adet"), reason: str("Gerekçe") }, ["item_key", "quantity", "reason"]),
  },
  {
    name: "change_gold",
    description: "Oyuncunun altınını değiştir (ödül: pozitif, harcama: negatif). Yetersiz altında reddedilir.",
    input_schema: obj({ gp: int("Altın değişimi"), reason: str("Gerekçe") }, ["gp", "reason"]),
  },
  {
    name: "rest",
    description: "Güvenli bir yerde dinlenmeye izin verildiğinde uygula. long: CP, yuvalar, özellikler yenilenir. short: kısa dinlenme özellikleri yenilenir; oyuncu Hit Die'ı karakter sayfasından harcayabilir.",
    input_schema: obj({ kind: str("short | long", { enum: ["short", "long"] }) }, ["kind"]),
  },
  {
    name: "remember",
    description:
      "Kalıcı hafızaya önemli bir bilgi kaydet (NPC, karar, açık hikâye ipliği, dünya değişikliği, gizli bilgi). 'secret' türü oyuncuya asla gösterilmez. Oyuncunun öğrendiği önemli anlar için journal alanıyla karakterin ağzından (birinci tekil şahıs, Türkçe) bir günlük girdisi de yaz.",
    input_schema: obj(
      {
        kind: str("Hafıza türü", { enum: ["fact", "npc", "thread", "decision", "secret", "world-change"] }),
        content: str("Kısa, kesin bilgi"),
        importance: int("Önem 1-5"),
        journal: obj(
          {
            title: str("Günlük başlığı"),
            category: str("Kategori", { enum: ["discovery", "npc", "quest-start", "quest-complete", "decision", "combat", "triumph", "failure", "item", "milestone", "dialogue", "growth"] }),
            content: str("Karakterin kendi ağzından günlük metni"),
          },
          ["title", "category", "content"],
        ),
      },
      ["kind", "content", "importance"],
    ),
  },
  {
    name: "set_scene",
    description: "Sahne değiştiğinde atmosferi güncelle (konum, ruh hâli, ışık, hava, zaman). Arayüzdeki sahne paneli ve ışık bilgisi buradan gelir.",
    input_schema: obj(
      {
        title: str("Sahne başlığı"),
        location: str("Konum adı"),
        mood: str("Ruh hâli", { enum: ["calm", "mysterious", "tense", "dangerous", "combat", "festive", "somber", "eerie"] }),
        lighting: str("Işık", { enum: ["bright", "dim", "dark"] }),
        weather: str("Hava durumu", { enum: [...WEATHERS] }),
        time_of_day: str("Günün zamanı", { enum: ["dawn", "morning", "noon", "afternoon", "dusk", "night", "midnight"] }),
        temperature: str("Sıcaklık", { enum: [...TEMPERATURES] }),
        visibility: str("Görüş mesafesi", { enum: [...VISIBILITIES] }),
        location_kind: str("Mekân türü (görsel tema ve ortam sesi bundan türetilir)", { enum: [...LOCATION_KINDS] }),
        sound: str("İsteğe bağlı hazır ses profili; verilmezse atmosferden türetilir", { enum: Object.keys(SOUND_PROFILES) }),
      },
      ["title", "location", "mood", "lighting", "time_of_day"],
    ),
  },
  {
    name: "reveal_location",
    description: "Oyuncu dünya haritasındaki bir mekânı öğrendiğinde (söylenti, harita, yol tarifi → discovered; bizzat görüp tanıdığında → known) haritasında aç. Yalnızca '# Dünya' bölümündeki mekân adlarıyla çalışır. Keşif düzeyi geri alınamaz.",
    input_schema: obj(
      {
        name: str("Mekânın dünya listesindeki adı (birebir)"),
        level: str("Keşif düzeyi", { enum: ["discovered", "known"] }),
      },
      ["name", "level"],
    ),
  },
  {
    name: "update_quest",
    description: "Kampanya görevinin durumunu değiştir: oyuncu görevi öğrenince active, başarınca completed (görevin XP ödülü motor tarafından verilir), imkânsız hâle gelince failed. Yalnızca '# Kampanya' bölümündeki görev adlarıyla çalışır.",
    input_schema: obj({ quest: str("Görevin kampanyadaki adı (birebir)"), status: str("Yeni durum", { enum: ["active", "completed", "failed"] }) }, ["quest", "status"]),
  },
  {
    name: "complete_objective",
    description: "Kampanya görevinin bir hedefini tamamlandı olarak işaretle (görev listesindeki hedef numarası, 1'den başlar). Görev bilinmiyorsa aktifleşir.",
    input_schema: obj({ quest: str("Görevin adı"), objective: int("Hedef numarası (1..)") }, ["quest", "objective"]),
  },
  {
    name: "reveal_lore",
    description: "Oyuncu bir canavar ya da dünya ansiklopedisi kaydı (bölge, halk, din, efsane, kişi…) hakkında bilgi edindiğinde kodeksini aç: bir NPC'den ya da söylentiden duyduysa heard, kitaptan/bilgeden ayrıntı öğrendiyse ya da uzaktan gözlediyse partial, bizzat inceleyip tamamen tanıdıysa discovered. Savaşta karşılaşılan canavarları motor kendisi açar. Yalnızca canavar listesindeki ve '# Ansiklopedi' bölümündeki adlarla çalışır; bilgi geri alınamaz.",
    input_schema: obj({ name: str("Canavarın ya da ansiklopedi kaydının adı (birebir)"), level: str("Bilgi düzeyi", { enum: ["heard", "partial", "discovered"] }) }, ["name", "level"]),
  },
  {
    name: "npc_attitude",
    description: "Oyuncunun eylemi bir kampanya NPC'sinin ona karşı tutumunu değiştirdiğinde çağır (yardım, hediye, ikna → artı; tehdit, yalan, zarar → eksi). Ölçek -100..100; tek seferde en fazla ±40.",
    input_schema: obj({ npc: str("NPC'nin kampanyadaki adı"), delta: int("Tutum değişimi (-40..40, 0 olamaz)"), reason: str("Kısa gerekçe") }, ["npc", "delta", "reason"]),
  },
];

export function parseToolInput<N extends DmToolName>(name: N, input: unknown): { ok: true; value: DmToolInput<N> } | { ok: false; error: string } {
  const schema = ToolInputs[name];
  if (!schema) return { ok: false, error: `Bilinmeyen araç: ${name}` };
  const r = schema.safeParse(input);
  if (r.success) return { ok: true, value: r.data as DmToolInput<N> };
  return { ok: false, error: r.error.issues.map((i) => `${i.path.join(".") || "(girdi)"}: ${i.message}`).join("; ") };
}

export function isDmTool(name: string): name is DmToolName {
  return name in ToolInputs;
}
