// Temel D&D kavramları — Türkçe karşılıklarıyla.
// Kaynak: System Reference Document 5.2 (CC-BY-4.0). Bkz. src/content/srd/LICENSE.md

export const ABILITIES = ["str", "dex", "con", "int", "wis", "cha"] as const;
export type Ability = (typeof ABILITIES)[number];

export const ABILITY_INFO: Record<Ability, { tr: string; en: string; short: string }> = {
  str: { tr: "Güç", en: "Strength", short: "GÜÇ" },
  dex: { tr: "Çeviklik", en: "Dexterity", short: "ÇEV" },
  con: { tr: "Dayanıklılık", en: "Constitution", short: "DAY" },
  int: { tr: "Zekâ", en: "Intelligence", short: "ZEK" },
  wis: { tr: "Bilgelik", en: "Wisdom", short: "BİL" },
  cha: { tr: "Karizma", en: "Charisma", short: "KAR" },
};

export const SKILLS = {
  acrobatics: { tr: "Akrobasi", en: "Acrobatics", ability: "dex" },
  animalHandling: { tr: "Hayvan İdaresi", en: "Animal Handling", ability: "wis" },
  arcana: { tr: "Arkana", en: "Arcana", ability: "int" },
  athletics: { tr: "Atletizm", en: "Athletics", ability: "str" },
  deception: { tr: "Aldatma", en: "Deception", ability: "cha" },
  history: { tr: "Tarih", en: "History", ability: "int" },
  insight: { tr: "Sezgi", en: "Insight", ability: "wis" },
  intimidation: { tr: "Gözdağı", en: "Intimidation", ability: "cha" },
  investigation: { tr: "Araştırma", en: "Investigation", ability: "int" },
  medicine: { tr: "Tıp", en: "Medicine", ability: "wis" },
  nature: { tr: "Doğa", en: "Nature", ability: "int" },
  perception: { tr: "Algı", en: "Perception", ability: "wis" },
  performance: { tr: "Performans", en: "Performance", ability: "cha" },
  persuasion: { tr: "İkna", en: "Persuasion", ability: "cha" },
  religion: { tr: "Din", en: "Religion", ability: "int" },
  sleightOfHand: { tr: "El Çabukluğu", en: "Sleight of Hand", ability: "dex" },
  stealth: { tr: "Gizlilik", en: "Stealth", ability: "dex" },
  survival: { tr: "Hayatta Kalma", en: "Survival", ability: "wis" },
} as const satisfies Record<string, { tr: string; en: string; ability: Ability }>;
export type Skill = keyof typeof SKILLS;
export const SKILL_KEYS = Object.keys(SKILLS) as Skill[];

export const SIZES = {
  Tiny: "Minik",
  Small: "Küçük",
  Medium: "Orta",
  Large: "Büyük",
  Huge: "Devasa",
  Gargantuan: "Dev",
} as const;
export type Size = keyof typeof SIZES;

export const DAMAGE_TYPES = {
  acid: "Asit",
  bludgeoning: "Ezici",
  cold: "Soğuk",
  fire: "Ateş",
  force: "Kuvvet",
  lightning: "Yıldırım",
  necrotic: "Nekrotik",
  piercing: "Delici",
  poison: "Zehir",
  psychic: "Psişik",
  radiant: "Işıltı",
  slashing: "Kesici",
  thunder: "Gök Gürültüsü",
} as const;
export type DamageType = keyof typeof DAMAGE_TYPES;

export const CONDITIONS = {
  blinded: { tr: "Kör", en: "Blinded", summary: "Göremez; görüşe dayalı kontrolleri otomatik başarısız olur. Saldırı zarlarında dezavantaj, ona yapılan saldırılarda avantaj." },
  charmed: { tr: "Büyülenmiş", en: "Charmed", summary: "Büyüleyene saldıramaz ve ona zarar veren etki hedefleyemez. Büyüleyen, sosyal etkileşim kontrollerinde avantajlıdır." },
  deafened: { tr: "Sağır", en: "Deafened", summary: "Duyamaz; işitmeye dayalı kontrolleri otomatik başarısız olur." },
  exhaustion: { tr: "Bitkinlik", en: "Exhaustion", summary: "Her seviye d20 Testlerinden seviye×2 düşer, hız seviye×5 ft azalır. 6. seviyede ölüm." },
  frightened: { tr: "Korkmuş", en: "Frightened", summary: "Korku kaynağı görüş alanındayken yetenek kontrolleri ve saldırılarda dezavantaj; kaynağa yaklaşamaz." },
  grappled: { tr: "Kıskaçta", en: "Grappled", summary: "Hızı 0 olur. Tutan dışındaki hedeflere saldırılarda dezavantaj." },
  incapacitated: { tr: "Etkisiz", en: "Incapacitated", summary: "Eylem, Bonus Eylem ve Reaksiyon kullanamaz; konsantrasyon bozulur; konuşamaz. İnisiyatifte dezavantaj." },
  invisible: { tr: "Görünmez", en: "Invisible", summary: "İnisiyatifte avantaj; saldırılarında avantaj, ona yapılan saldırılarda dezavantaj." },
  paralyzed: { tr: "Felçli", en: "Paralyzed", summary: "Etkisiz; hareket edemez. Güç/Çev. kurtarma atışlarında otomatik başarısız. 5 ft içinden isabetler kritik olur." },
  petrified: { tr: "Taşlaşmış", en: "Petrified", summary: "Taşa dönüşür; etkisizdir, tüm hasara dirençlidir, zehir bağışıklığı kazanır." },
  poisoned: { tr: "Zehirlenmiş", en: "Poisoned", summary: "Saldırı zarlarında ve yetenek kontrollerinde dezavantaj." },
  prone: { tr: "Yere Serilmiş", en: "Prone", summary: "Yalnızca sürünebilir. Saldırılarında dezavantaj; 5 ft içinden ona yapılan saldırılarda avantaj, uzaktan dezavantaj." },
  restrained: { tr: "Bağlı", en: "Restrained", summary: "Hızı 0. Saldırılarında ve Çev. kurtarmalarında dezavantaj; ona yapılan saldırılarda avantaj." },
  stunned: { tr: "Sersemlemiş", en: "Stunned", summary: "Etkisiz. Güç/Çev. kurtarmalarında otomatik başarısız; ona yapılan saldırılarda avantaj." },
  unconscious: { tr: "Bilinçsiz", en: "Unconscious", summary: "Etkisiz ve yere serilmiş; elindekini düşürür. Güç/Çev. kurtarmalarında otomatik başarısız; 5 ft içinden isabetler kritik." },
} as const;
export type Condition = keyof typeof CONDITIONS;

export const LANGUAGES = {
  standard: {
    common: "Ortak Dil (Common)",
    commonSign: "Ortak İşaret Dili",
    draconic: "Ejderce (Draconic)",
    dwarvish: "Cücece (Dwarvish)",
    elvish: "Elfçe (Elvish)",
    giant: "Devce (Giant)",
    gnomish: "Gnomca (Gnomish)",
    goblin: "Goblince (Goblin)",
    halfling: "Buçukluca (Halfling)",
    orc: "Orkça (Orc)",
  },
  rare: {
    abyssal: "Abis Dili (Abyssal)",
    celestial: "Göksel Dil (Celestial)",
    deepSpeech: "Derin Dil (Deep Speech)",
    druidic: "Druid Dili (Druidic)",
    infernal: "Cehennem Dili (Infernal)",
    primordial: "İlkel Dil (Primordial)",
    sylvan: "Orman Dili (Sylvan)",
    thievesCant: "Hırsız Argosu (Thieves' Cant)",
    undercommon: "Yeraltı Dili (Undercommon)",
  },
} as const;
export type StandardLanguage = keyof typeof LANGUAGES.standard;
export const ALL_LANGUAGES: Record<string, string> = { ...LANGUAGES.standard, ...LANGUAGES.rare };

export const ALIGNMENTS = {
  LG: "Kanunlu İyi",
  NG: "Tarafsız İyi",
  CG: "Kaotik İyi",
  LN: "Kanunlu Tarafsız",
  N: "Tarafsız",
  CN: "Kaotik Tarafsız",
  LE: "Kanunlu Kötü",
  NE: "Tarafsız Kötü",
  CE: "Kaotik Kötü",
} as const;

export const SPELL_SCHOOLS = {
  abjuration: "Koruma (Abjuration)",
  conjuration: "Çağırma (Conjuration)",
  divination: "Kehanet (Divination)",
  enchantment: "Büyüleme (Enchantment)",
  evocation: "Yaratma (Evocation)",
  illusion: "İllüzyon (Illusion)",
  necromancy: "Nekromansi (Necromancy)",
  transmutation: "Dönüşüm (Transmutation)",
} as const;
export type SpellSchool = keyof typeof SPELL_SCHOOLS;

export const TOOLS = {
  thievesTools: "Hırsız Aletleri",
  calligrapherSupplies: "Hattat Malzemeleri",
  herbalismKit: "Şifalı Bitki Seti",
  gamingSet: "Oyun Seti",
  musicalInstrument: "Müzik Aleti",
  smithTools: "Demirci Aletleri",
  carpenterTools: "Marangoz Aletleri",
  cookUtensils: "Aşçı Gereçleri",
  disguiseKit: "Kılık Değiştirme Seti",
  poisonerKit: "Zehirci Seti",
  navigatorTools: "Denizci Aletleri",
  alchemistSupplies: "Simyacı Malzemeleri",
} as const;
