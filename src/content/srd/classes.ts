// 12 temel sınıf — D&D 2024 (SRD 5.2) kurallarına göre.
// Açıklamalar SRD 5.2 metninin Türkçe özet/uyarlamasıdır (CC-BY-4.0).
import type { Ability, Skill } from "./core";

export type CasterType = "none" | "full" | "half" | "pact";

export interface ClassFeatureDef {
  key: string;
  level: number;
  name: string;
  nameEn: string;
  description: string;
  /** kullanım sayısı formülü: sabit sayı, "prof" (yeterlilik bonusu), "cha"/"wis" vb. (min 1), veya seviye tablosu */
  uses?: number | "prof" | Ability | number[];
  recharge?: "short" | "long";
  /** Bu özellik kazanılırken oyuncunun yapması gereken seçimler (motor tarafından doğrulanır) */
  choice?: FeatureChoice;
}

export interface FeatureChoice {
  /** Yeterli olunan becerilerden Uzmanlık seçimi; `from` verilirse yalnızca o liste */
  expertise?: { count: number; from?: Skill[] };
  /** Ek standart dil seçimi */
  languages?: number;
}

export interface SubclassDef {
  key: string;
  name: string;
  nameEn: string;
  description: string;
  features: ClassFeatureDef[];
}

export interface ClassDef {
  key: string;
  name: string;
  nameEn: string;
  tagline: string;
  hitDie: 6 | 8 | 10 | 12;
  primaryAbilities: Ability[];
  savingThrows: [Ability, Ability];
  skillChoices: { count: number; from: Skill[] | "any" };
  weaponProficiencies: string[];
  armorProficiencies: string[];
  toolProficiencies: string[];
  casterType: CasterType;
  spellcastingAbility?: Ability;
  /** Seviyeye göre (indeks 0 = seviye 1) */
  cantripsKnown?: number[];
  preparedSpells?: number[];
  weaponMasteries?: number[];
  startingEquipment: { items: { key: string; qty?: number }[]; gp: number };
  startingGoldAlternative: number;
  features: ClassFeatureDef[];
  subclasses: SubclassDef[];
  /** Zırhsız savunma: 10 + Çev + (bu yetenek) */
  unarmoredDefense?: Ability;
}

const ALL_SKILLS: Skill[] = [
  "acrobatics", "animalHandling", "arcana", "athletics", "deception", "history", "insight", "intimidation",
  "investigation", "medicine", "nature", "perception", "performance", "persuasion", "religion",
  "sleightOfHand", "stealth", "survival",
];

const asi = (level: number): ClassFeatureDef => ({
  key: `asi-${level}`,
  level,
  name: "Yetenek Puanı Artışı",
  nameEn: "Ability Score Improvement",
  description: "Yetenek Puanı Artışı özelliğini veya uygun olduğun başka bir özelliği (feat) kazanırsın.",
});
const epicBoon: ClassFeatureDef = {
  key: "epic-boon",
  level: 19,
  name: "Destansı Lütuf",
  nameEn: "Epic Boon",
  description: "Bir Destansı Lütuf özelliği veya uygun olduğun başka bir özellik kazanırsın.",
};
const subclassAt3 = (cls: string): ClassFeatureDef => ({
  key: "subclass",
  level: 3,
  name: `${cls} Alt Sınıfı`,
  nameEn: "Subclass",
  description: "Bir alt sınıf seçersin. Alt sınıf özelliklerini bu ve sonraki seviyelerde kazanırsın.",
});
const standardAsi = [4, 8, 12, 16].map(asi);

// 2024 hazırlanan büyü sayıları
const FULL_PREP_A = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const SORC_PREP = [2, 4, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 17, 18, 18, 19, 20, 21, 22];
const WIZ_PREP = [4, 5, 6, 7, 9, 10, 11, 12, 14, 15, 16, 16, 17, 18, 19, 21, 22, 23, 24, 25];
const WARLOCK_PREP = [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15];
const HALF_PREP = [2, 3, 4, 5, 6, 6, 7, 7, 9, 9, 10, 10, 11, 11, 12, 12, 14, 14, 15, 15];
const cantripTable = (base: number) =>
  Array.from({ length: 20 }, (_, i) => base + (i >= 3 ? 1 : 0) + (i >= 9 ? 1 : 0));

export const CLASSES: Record<string, ClassDef> = {
  barbarian: {
    key: "barbarian",
    name: "Barbar",
    nameEn: "Barbarian",
    tagline: "İlkel öfkesiyle savaş alanını yaran vahşi savaşçı.",
    hitDie: 12,
    primaryAbilities: ["str"],
    savingThrows: ["str", "con"],
    skillChoices: { count: 2, from: ["animalHandling", "athletics", "intimidation", "nature", "perception", "survival"] },
    weaponProficiencies: ["simple", "martial"],
    armorProficiencies: ["light", "medium", "shield"],
    toolProficiencies: [],
    casterType: "none",
    weaponMasteries: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4],
    unarmoredDefense: "con",
    startingEquipment: { items: [{ key: "greataxe" }, { key: "handaxe", qty: 4 }, { key: "explorers-pack" }], gp: 15 },
    startingGoldAlternative: 75,
    features: [
      { key: "rage", level: 1, name: "Öfke", nameEn: "Rage", description: "Bonus Eylem ile öfkelenirsin: Ezici, Delici ve Kesici hasara direnç; Güç kontrolleri ve kurtarmalarında avantaj; Güç ile yapılan saldırılara Öfke Hasarı eklenir. Ağır zırh giyerken kullanılamaz; büyü yapamaz ve konsantre olamazsın.", uses: [2, 2, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 6, 6, 6, 6], recharge: "long" },
      { key: "unarmored-defense", level: 1, name: "Zırhsız Savunma", nameEn: "Unarmored Defense", description: "Zırh giymezken ZS = 10 + Çeviklik + Dayanıklılık değiştiricisi. Kalkan kullanabilirsin." },
      { key: "weapon-mastery", level: 1, name: "Silah Ustalığı", nameEn: "Weapon Mastery", description: "Seçtiğin yakın dövüş silahlarının ustalık özelliklerini kullanabilirsin." },
      { key: "danger-sense", level: 2, name: "Tehlike Sezgisi", nameEn: "Danger Sense", description: "Etkisiz değilken Çeviklik kurtarma atışlarında avantajlısın." },
      { key: "reckless-attack", level: 2, name: "Pervasız Saldırı", nameEn: "Reckless Attack", description: "Turunun ilk saldırısında Güç ile yaptığın saldırılarda avantaj kazanırsın; bir sonraki turuna kadar sana yapılan saldırılar da avantajlı olur." },
      subclassAt3("Barbar"),
      { key: "primal-knowledge", level: 3, name: "İlkel Bilgi", nameEn: "Primal Knowledge", description: "Barbar becerilerinden birinde yeterlilik kazanırsın. Öfkeliyken belirli Güç tabanlı beceri kontrollerini Güç ile yapabilirsin." },
      ...standardAsi,
      { key: "extra-attack", level: 5, name: "Ek Saldırı", nameEn: "Extra Attack", description: "Saldırı eylemi aldığında bir yerine iki kez saldırırsın." },
      { key: "fast-movement", level: 5, name: "Hızlı Hareket", nameEn: "Fast Movement", description: "Ağır zırh giymezken hızın 10 ft artar." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "berserker",
        name: "Gözü Dönmüşlerin Yolu",
        nameEn: "Path of the Berserker",
        description: "Öfkeyi saf bir şiddete dönüştüren barbarlar.",
        features: [
          { key: "frenzy", level: 3, name: "Çılgınlık", nameEn: "Frenzy", description: "Öfkeliyken Pervasız Saldırı kullandığında, turundaki ilk isabetine Öfke Hasarı kadar d6 ek hasar eklersin." },
        ],
      },
    ],
  },
  bard: {
    key: "bard",
    name: "Ozan",
    nameEn: "Bard",
    tagline: "Sözün ve müziğin büyüsünü dokuyan ilham verici sanatçı.",
    hitDie: 8,
    primaryAbilities: ["cha"],
    savingThrows: ["dex", "cha"],
    skillChoices: { count: 3, from: "any" },
    weaponProficiencies: ["simple"],
    armorProficiencies: ["light"],
    toolProficiencies: ["musicalInstrument"],
    casterType: "full",
    spellcastingAbility: "cha",
    cantripsKnown: cantripTable(2),
    preparedSpells: FULL_PREP_A,
    startingEquipment: { items: [{ key: "leather-armor" }, { key: "dagger", qty: 2 }, { key: "lute" }, { key: "entertainers-pack" }], gp: 19 },
    startingGoldAlternative: 90,
    features: [
      { key: "bardic-inspiration", level: 1, name: "Ozan İlhamı", nameEn: "Bardic Inspiration", description: "Bonus Eylem ile 60 ft içindeki bir müttefike İlham Zarı (d6) verirsin; bir sonraki d20 Testine ekleyebilir.", uses: "cha", recharge: "long" },
      { key: "spellcasting", level: 1, name: "Büyü Kullanımı", nameEn: "Spellcasting", description: "Karizmayı büyü yeteneği olarak kullanarak ozan büyüleri yaparsın." },
      { key: "expertise", level: 2, name: "Uzmanlık", nameEn: "Expertise", description: "Yeterli olduğun iki becerinde Uzmanlık kazanırsın (yeterlilik bonusu ikiye katlanır).", choice: { expertise: { count: 2 } } },
      { key: "jack-of-all-trades", level: 2, name: "Her İşin Ustası", nameEn: "Jack of All Trades", description: "Yeterli olmadığın yetenek kontrollerine yeterlilik bonusunun yarısını (aşağı yuvarla) eklersin." },
      subclassAt3("Ozan"),
      ...standardAsi,
      { key: "font-of-inspiration", level: 5, name: "İlham Kaynağı", nameEn: "Font of Inspiration", description: "Ozan İlhamı kısa veya uzun dinlenmede yenilenir; İlham Zarın d8 olur." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "lore",
        name: "Bilgi Koleji",
        nameEn: "College of Lore",
        description: "Her şeyden biraz bilen, keskin dilli bilge ozanlar.",
        features: [
          { key: "bonus-proficiencies", level: 3, name: "Ek Yeterlilikler", nameEn: "Bonus Proficiencies", description: "Seçtiğin üç beceride yeterlilik kazanırsın." },
          { key: "cutting-words", level: 3, name: "Keskin Sözler", nameEn: "Cutting Words", description: "Reaksiyon ile bir yaratığın saldırı, hasar veya yetenek kontrolünden İlham Zarını düşersin." },
        ],
      },
    ],
  },
  cleric: {
    key: "cleric",
    name: "Rahip",
    nameEn: "Cleric",
    tagline: "Tanrısal gücü dünyaya taşıyan inanç savaşçısı.",
    hitDie: 8,
    primaryAbilities: ["wis"],
    savingThrows: ["wis", "cha"],
    skillChoices: { count: 2, from: ["history", "insight", "medicine", "persuasion", "religion"] },
    weaponProficiencies: ["simple"],
    armorProficiencies: ["light", "medium", "shield"],
    toolProficiencies: [],
    casterType: "full",
    spellcastingAbility: "wis",
    cantripsKnown: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5],
    preparedSpells: FULL_PREP_A,
    startingEquipment: { items: [{ key: "chain-shirt" }, { key: "shield" }, { key: "mace" }, { key: "holy-symbol" }, { key: "priests-pack" }], gp: 7 },
    startingGoldAlternative: 110,
    features: [
      { key: "spellcasting", level: 1, name: "Büyü Kullanımı", nameEn: "Spellcasting", description: "Bilgeliği büyü yeteneği olarak kullanarak rahip büyüleri yaparsın." },
      { key: "divine-order", level: 1, name: "İlahi Düzen", nameEn: "Divine Order", description: "Koruyucu (savaş silahları ve ağır zırh) veya Mucizeci (ek bir cantrip, Arkana/Din kontrollerine Bilgelik bonusu) rolünü seçersin." },
      { key: "channel-divinity", level: 2, name: "İlahi Güç Kanalı", nameEn: "Channel Divinity", description: "İlahi Kıvılcım (1d8 iyileştirme veya Işıltı/Nekrotik hasar) ya da Ölümsüzleri Kovma etkilerini kullanırsın.", uses: [0, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4], recharge: "short" },
      subclassAt3("Rahip"),
      ...standardAsi,
      { key: "sear-undead", level: 5, name: "Ölümsüzleri Dağla", nameEn: "Sear Undead", description: "Ölümsüzleri Kovduğunda, başarısız olanlara Bilgelik değiştiricisi kadar d8 Işıltı hasarı verirsin." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "life",
        name: "Yaşam Alanı",
        nameEn: "Life Domain",
        description: "Yaşamın ve iyileşmenin kutsal güçlerine adanmış rahipler.",
        features: [
          { key: "disciple-of-life", level: 3, name: "Yaşamın Müridi", nameEn: "Disciple of Life", description: "Büyü yuvası harcayan iyileştirme büyülerin, ek olarak 2 + yuva seviyesi kadar iyileştirir." },
          { key: "preserve-life", level: 3, name: "Yaşamı Koru", nameEn: "Preserve Life", description: "İlahi Güç Kanalı ile rahip seviyenin 5 katı kadar Can Puanını yakındaki yaralılar arasında dağıtırsın." },
        ],
      },
    ],
  },
  druid: {
    key: "druid",
    name: "Druid",
    nameEn: "Druid",
    tagline: "Doğanın kadim güçlerini çağıran bilge koruyucu.",
    hitDie: 8,
    primaryAbilities: ["wis"],
    savingThrows: ["int", "wis"],
    skillChoices: { count: 2, from: ["arcana", "animalHandling", "insight", "medicine", "nature", "perception", "religion", "survival"] },
    weaponProficiencies: ["simple"],
    armorProficiencies: ["light", "shield"],
    toolProficiencies: ["herbalismKit"],
    casterType: "full",
    spellcastingAbility: "wis",
    cantripsKnown: cantripTable(2),
    preparedSpells: FULL_PREP_A,
    startingEquipment: { items: [{ key: "leather-armor" }, { key: "shield" }, { key: "sickle" }, { key: "druidic-focus" }, { key: "explorers-pack" }, { key: "herbalism-kit" }], gp: 9 },
    startingGoldAlternative: 50,
    features: [
      { key: "spellcasting", level: 1, name: "Büyü Kullanımı", nameEn: "Spellcasting", description: "Bilgeliği büyü yeteneği olarak kullanarak druid büyüleri yaparsın." },
      { key: "druidic", level: 1, name: "Druid Dili", nameEn: "Druidic", description: "Druidlerin gizli dilini bilirsin; Hayvanlarla Konuşma büyüsü her zaman hazırdır." },
      { key: "primal-order", level: 1, name: "İlkel Düzen", nameEn: "Primal Order", description: "Büyücü (ek cantrip, Arkana/Doğa kontrollerine Bilgelik bonusu) veya Muhafız (savaş silahları, orta zırh) rolünü seçersin." },
      { key: "wild-shape", level: 2, name: "Vahşi Biçim", nameEn: "Wild Shape", description: "Bonus Eylem ile daha önce gördüğün bir hayvanın biçimine bürünürsün.", uses: [0, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4], recharge: "short" },
      { key: "wild-companion", level: 2, name: "Vahşi Yoldaş", nameEn: "Wild Companion", description: "Bir Vahşi Biçim kullanımı veya büyü yuvası harcayarak Tanıdık Bul büyüsünü bileşensiz yaparsın." },
      subclassAt3("Druid"),
      ...standardAsi,
      { key: "wild-resurgence", level: 5, name: "Vahşi Diriliş", nameEn: "Wild Resurgence", description: "Vahşi Biçim kullanımın kalmadığında bir büyü yuvası harcayarak bir kullanım kazanabilirsin." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "land",
        name: "Toprak Çemberi",
        nameEn: "Circle of the Land",
        description: "Belirli bir arazinin kadim bilgisini taşıyan druidler.",
        features: [
          { key: "circle-spells", level: 3, name: "Çember Büyüleri", nameEn: "Circle of the Land Spells", description: "Seçtiğin araziye (kurak, kutup, ılıman, tropik) bağlı büyüler her zaman hazırdır." },
          { key: "lands-aid", level: 3, name: "Toprağın Yardımı", nameEn: "Land's Aid", description: "Vahşi Biçim kullanımı harcayarak bir alandaki düşmanlara Nekrotik hasar verir, bir müttefiki iyileştirirsin." },
        ],
      },
    ],
  },
  fighter: {
    key: "fighter",
    name: "Savaşçı",
    nameEn: "Fighter",
    tagline: "Her silahın ve zırhın ustası, savaş alanının bel kemiği.",
    hitDie: 10,
    primaryAbilities: ["str", "dex"],
    savingThrows: ["str", "con"],
    skillChoices: { count: 2, from: ["acrobatics", "animalHandling", "athletics", "history", "insight", "intimidation", "perception", "persuasion", "survival"] },
    weaponProficiencies: ["simple", "martial"],
    armorProficiencies: ["light", "medium", "heavy", "shield"],
    toolProficiencies: [],
    casterType: "none",
    weaponMasteries: [3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5, 6, 6, 6, 6, 6],
    startingEquipment: { items: [{ key: "chain-mail" }, { key: "greatsword" }, { key: "flail" }, { key: "javelin", qty: 8 }, { key: "dungeoneers-pack" }], gp: 4 },
    startingGoldAlternative: 155,
    features: [
      { key: "fighting-style", level: 1, name: "Dövüş Stili", nameEn: "Fighting Style", description: "Bir Dövüş Stili özelliği seçersin (ör. Savunma: zırh giyerken ZS +1; Okçuluk: menzilli saldırılara +2)." },
      { key: "second-wind", level: 1, name: "İkinci Nefes", nameEn: "Second Wind", description: "Bonus Eylem ile 1d10 + savaşçı seviyen kadar Can Puanı kazanırsın.", uses: [2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4], recharge: "long" },
      { key: "weapon-mastery", level: 1, name: "Silah Ustalığı", nameEn: "Weapon Mastery", description: "Seçtiğin silahların ustalık özelliklerini kullanabilirsin." },
      { key: "action-surge", level: 2, name: "Eylem Patlaması", nameEn: "Action Surge", description: "Turunda bir ek eylem alırsın (Büyü eylemi hariç).", uses: 1, recharge: "short" },
      { key: "tactical-mind", level: 2, name: "Taktik Zihin", nameEn: "Tactical Mind", description: "Bir yetenek kontrolünde başarısız olduğunda İkinci Nefes harcayarak 1d10 ekleyebilirsin." },
      subclassAt3("Savaşçı"),
      ...[4, 6, 8, 12, 14, 16].map(asi),
      { key: "extra-attack", level: 5, name: "Ek Saldırı", nameEn: "Extra Attack", description: "Saldırı eylemi aldığında iki kez saldırırsın." },
      { key: "tactical-shift", level: 5, name: "Taktik Kayma", nameEn: "Tactical Shift", description: "İkinci Nefes kullandığında, fırsat saldırısı tetiklemeden hızının yarısı kadar hareket edersin." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "champion",
        name: "Şampiyon",
        nameEn: "Champion",
        description: "Ham fiziksel mükemmelliğe ulaşmak için çabalayan savaşçılar.",
        features: [
          { key: "improved-critical", level: 3, name: "Gelişmiş Kritik", nameEn: "Improved Critical", description: "Silah ve silahsız saldırıların d20'de 19 veya 20 attığında kritik vurur." },
          { key: "remarkable-athlete", level: 3, name: "Olağanüstü Atlet", nameEn: "Remarkable Athlete", description: "İnisiyatif ve Atletizm kontrollerinde avantajlısın; kritik vuruştan sonra fırsat saldırısı tetiklemeden hareket edersin." },
        ],
      },
    ],
  },
  monk: {
    key: "monk",
    name: "Keşiş",
    nameEn: "Monk",
    tagline: "Bedenini ve ruhunu disiplinle silaha dönüştüren dövüş ustası.",
    hitDie: 8,
    primaryAbilities: ["dex", "wis"],
    savingThrows: ["str", "dex"],
    skillChoices: { count: 2, from: ["acrobatics", "athletics", "history", "insight", "religion", "stealth"] },
    weaponProficiencies: ["simple", "martial-light"],
    armorProficiencies: [],
    toolProficiencies: ["musicalInstrument"],
    casterType: "none",
    unarmoredDefense: "wis",
    startingEquipment: { items: [{ key: "spear" }, { key: "dagger", qty: 5 }, { key: "explorers-pack" }], gp: 11 },
    startingGoldAlternative: 50,
    features: [
      { key: "martial-arts", level: 1, name: "Dövüş Sanatları", nameEn: "Martial Arts", description: "Silahsız ve keşiş silahlarıyla Çeviklik kullanabilir, Dövüş Sanatları zarını (1. seviyede d6) hasar olarak atabilir, Bonus Eylem ile silahsız vuruş yapabilirsin." },
      { key: "unarmored-defense", level: 1, name: "Zırhsız Savunma", nameEn: "Unarmored Defense", description: "Zırh ve kalkan kullanmazken ZS = 10 + Çeviklik + Bilgelik değiştiricisi." },
      { key: "monks-focus", level: 2, name: "Keşiş Odağı", nameEn: "Monk's Focus", description: "Odak Puanları ile Rüzgâr Adımı, Sabırlı Savunma ve Darbe Yağmuru yapabilirsin.", uses: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], recharge: "short" },
      { key: "unarmored-movement", level: 2, name: "Zırhsız Hareket", nameEn: "Unarmored Movement", description: "Zırh ve kalkan kullanmazken hızın 10 ft artar." },
      { key: "uncanny-metabolism", level: 2, name: "Olağanüstü Metabolizma", nameEn: "Uncanny Metabolism", description: "İnisiyatif attığında Odak Puanlarını yenileyip Dövüş Sanatları zarı + seviye kadar iyileşebilirsin.", uses: 1, recharge: "long" },
      subclassAt3("Keşiş"),
      { key: "deflect-attacks", level: 3, name: "Saldırıları Savuştur", nameEn: "Deflect Attacks", description: "Reaksiyon ile sana isabet eden bir saldırının hasarını 1d10 + Çeviklik + seviye kadar azaltırsın." },
      ...standardAsi,
      { key: "extra-attack", level: 5, name: "Ek Saldırı", nameEn: "Extra Attack", description: "Saldırı eylemi aldığında iki kez saldırırsın." },
      { key: "stunning-strike", level: 5, name: "Sersemletici Darbe", nameEn: "Stunning Strike", description: "İsabet ettiğinde 1 Odak Puanı harcayarak hedefi Dayanıklılık kurtarmasına zorlarsın; başarısızsa Sersemler." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "open-hand",
        name: "Açık El Savaşçısı",
        nameEn: "Warrior of the Open Hand",
        description: "Silahsız dövüşün en saf ustaları.",
        features: [
          { key: "open-hand-technique", level: 3, name: "Açık El Tekniği", nameEn: "Open Hand Technique", description: "Darbe Yağmuru isabetlerinde hedefi itebilir, yere serebilir veya reaksiyonunu engelleyebilirsin." },
        ],
      },
    ],
  },
  paladin: {
    key: "paladin",
    name: "Paladin",
    nameEn: "Paladin",
    tagline: "Kutsal yeminine bağlı, ışığın zırhlı kılıcı.",
    hitDie: 10,
    primaryAbilities: ["str", "cha"],
    savingThrows: ["wis", "cha"],
    skillChoices: { count: 2, from: ["athletics", "insight", "intimidation", "medicine", "persuasion", "religion"] },
    weaponProficiencies: ["simple", "martial"],
    armorProficiencies: ["light", "medium", "heavy", "shield"],
    toolProficiencies: [],
    casterType: "half",
    spellcastingAbility: "cha",
    cantripsKnown: Array(20).fill(0),
    preparedSpells: HALF_PREP,
    weaponMasteries: Array(20).fill(2),
    startingEquipment: { items: [{ key: "chain-mail" }, { key: "shield" }, { key: "longsword" }, { key: "javelin", qty: 6 }, { key: "holy-symbol" }, { key: "priests-pack" }], gp: 9 },
    startingGoldAlternative: 150,
    features: [
      { key: "lay-on-hands", level: 1, name: "El Koyma", nameEn: "Lay On Hands", description: "Paladin seviyenin 5 katı büyüklüğünde bir şifa havuzun vardır. Bonus Eylem ile dokunduğun yaratığı bu havuzdan iyileştirirsin." },
      { key: "spellcasting", level: 1, name: "Büyü Kullanımı", nameEn: "Spellcasting", description: "Karizmayı büyü yeteneği olarak kullanarak paladin büyüleri yaparsın." },
      { key: "weapon-mastery", level: 1, name: "Silah Ustalığı", nameEn: "Weapon Mastery", description: "Seçtiğin iki silahın ustalık özelliğini kullanabilirsin." },
      { key: "fighting-style", level: 2, name: "Dövüş Stili", nameEn: "Fighting Style", description: "Bir Dövüş Stili özelliği veya Kutsanmış Savaşçı seçersin." },
      { key: "divine-smite", level: 2, name: "Paladin Darbesi", nameEn: "Paladin's Smite", description: "İlahi Darbe büyüsü her zaman hazırdır; bir kez büyü yuvası harcamadan yapabilirsin." },
      { key: "channel-divinity", level: 3, name: "İlahi Güç Kanalı", nameEn: "Channel Divinity", description: "İlahi Sezgi ve yemin özelliklerini kullanırsın.", uses: [0, 0, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 3, 3, 3], recharge: "short" },
      subclassAt3("Paladin"),
      ...standardAsi,
      { key: "extra-attack", level: 5, name: "Ek Saldırı", nameEn: "Extra Attack", description: "Saldırı eylemi aldığında iki kez saldırırsın." },
      { key: "faithful-steed", level: 5, name: "Sadık Binek", nameEn: "Faithful Steed", description: "Binek Bul büyüsü her zaman hazırdır; bir kez yuva harcamadan yapabilirsin." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "devotion",
        name: "Adanmışlık Yemini",
        nameEn: "Oath of Devotion",
        description: "Adalet, erdem ve düzenin en yüksek ideallerine bağlı paladinler.",
        features: [
          { key: "sacred-weapon", level: 3, name: "Kutsal Silah", nameEn: "Sacred Weapon", description: "İlahi Güç Kanalı ile silahına 10 dakika boyunca Karizma bonusu kadar saldırı bonusu ve ışık verirsin." },
        ],
      },
    ],
  },
  ranger: {
    key: "ranger",
    name: "Korucu",
    nameEn: "Ranger",
    tagline: "Vahşi doğanın iz süren avcısı ve sınırların bekçisi.",
    hitDie: 10,
    primaryAbilities: ["dex", "wis"],
    savingThrows: ["str", "dex"],
    skillChoices: { count: 3, from: ["animalHandling", "athletics", "insight", "investigation", "nature", "perception", "stealth", "survival"] },
    weaponProficiencies: ["simple", "martial"],
    armorProficiencies: ["light", "medium", "shield"],
    toolProficiencies: [],
    casterType: "half",
    spellcastingAbility: "wis",
    cantripsKnown: Array(20).fill(0),
    preparedSpells: HALF_PREP,
    weaponMasteries: Array(20).fill(2),
    startingEquipment: { items: [{ key: "studded-leather-armor" }, { key: "scimitar" }, { key: "shortsword" }, { key: "longbow" }, { key: "arrows", qty: 20 }, { key: "quiver" }, { key: "druidic-focus" }, { key: "explorers-pack" }], gp: 7 },
    startingGoldAlternative: 150,
    features: [
      { key: "spellcasting", level: 1, name: "Büyü Kullanımı", nameEn: "Spellcasting", description: "Bilgeliği büyü yeteneği olarak kullanarak korucu büyüleri yaparsın." },
      { key: "favored-enemy", level: 1, name: "Gözde Düşman", nameEn: "Favored Enemy", description: "Avcının İşareti büyüsü her zaman hazırdır ve belirli sayıda yuva harcamadan yapılabilir.", uses: [2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6], recharge: "long" },
      { key: "weapon-mastery", level: 1, name: "Silah Ustalığı", nameEn: "Weapon Mastery", description: "Seçtiğin iki silahın ustalık özelliğini kullanabilirsin." },
      { key: "deft-explorer", level: 2, name: "Becerikli Kâşif", nameEn: "Deft Explorer", description: "Bir becerinde Uzmanlık ve iki ek dil kazanırsın.", choice: { expertise: { count: 1 }, languages: 2 } },
      { key: "fighting-style", level: 2, name: "Dövüş Stili", nameEn: "Fighting Style", description: "Bir Dövüş Stili özelliği veya Druidik Savaşçı seçersin." },
      subclassAt3("Korucu"),
      ...standardAsi,
      { key: "extra-attack", level: 5, name: "Ek Saldırı", nameEn: "Extra Attack", description: "Saldırı eylemi aldığında iki kez saldırırsın." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "hunter",
        name: "Avcı",
        nameEn: "Hunter",
        description: "Vahşi doğanın en tehlikeli tehditlerine karşı uzmanlaşmış korucular.",
        features: [
          { key: "hunters-lore", level: 3, name: "Avcının Bilgisi", nameEn: "Hunter's Lore", description: "Avcının İşareti altındaki yaratığın bağışıklık, direnç ve zayıflıklarını bilirsin." },
          { key: "hunters-prey", level: 3, name: "Avcının Avı", nameEn: "Hunter's Prey", description: "Dev Katili (yaralı hedefe +1d8) veya Sürü Kırıcı (ikinci hedefe saldırı) seçersin." },
        ],
      },
    ],
  },
  rogue: {
    key: "rogue",
    name: "Düzenbaz",
    nameEn: "Rogue",
    tagline: "Gölgelerde süzülen, zayıf noktayı bulan usta.",
    hitDie: 8,
    primaryAbilities: ["dex"],
    savingThrows: ["dex", "int"],
    skillChoices: { count: 4, from: ["acrobatics", "athletics", "deception", "insight", "intimidation", "investigation", "perception", "persuasion", "sleightOfHand", "stealth"] },
    weaponProficiencies: ["simple", "martial-finesse-light"],
    armorProficiencies: ["light"],
    toolProficiencies: ["thievesTools"],
    casterType: "none",
    weaponMasteries: Array(20).fill(2),
    startingEquipment: { items: [{ key: "leather-armor" }, { key: "dagger", qty: 2 }, { key: "shortsword" }, { key: "shortbow" }, { key: "arrows", qty: 20 }, { key: "quiver" }, { key: "thieves-tools" }, { key: "burglars-pack" }], gp: 8 },
    startingGoldAlternative: 100,
    features: [
      { key: "expertise", level: 1, name: "Uzmanlık", nameEn: "Expertise", description: "Yeterli olduğun iki becerinde Uzmanlık kazanırsın.", choice: { expertise: { count: 2 } } },
      { key: "sneak-attack", level: 1, name: "Sinsi Saldırı", nameEn: "Sneak Attack", description: "Turunda bir kez, avantajlı yaptığın (veya hedefin 5 ft yakınında bir müttefikin olduğu) Çeviklik/menzilli saldırılara ek hasar eklersin: 1. seviyede 1d6, her iki seviyede +1d6." },
      { key: "thieves-cant", level: 1, name: "Hırsız Argosu", nameEn: "Thieves' Cant", description: "Hırsızların gizli dilini ve bir ek dili bilirsin." },
      { key: "weapon-mastery", level: 1, name: "Silah Ustalığı", nameEn: "Weapon Mastery", description: "Seçtiğin iki silahın ustalık özelliğini kullanabilirsin." },
      { key: "cunning-action", level: 2, name: "Kurnaz Eylem", nameEn: "Cunning Action", description: "Bonus Eylem ile Atılma, Geri Çekilme veya Saklanma yapabilirsin." },
      subclassAt3("Düzenbaz"),
      { key: "steady-aim", level: 3, name: "Sabit Nişan", nameEn: "Steady Aim", description: "Bu tur hareket etmediysen Bonus Eylem ile bir sonraki saldırına avantaj kazanırsın." },
      ...[4, 8, 10, 12, 16].map(asi),
      { key: "cunning-strike", level: 5, name: "Kurnaz Darbe", nameEn: "Cunning Strike", description: "Sinsi Saldırı zarlarından vazgeçerek hedefi zehirleyebilir, yere serebilir veya geri çekilebilirsin." },
      { key: "uncanny-dodge", level: 5, name: "Olağanüstü Kaçınma", nameEn: "Uncanny Dodge", description: "Reaksiyon ile sana isabet eden bir saldırının hasarını yarıya indirirsin." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "thief",
        name: "Hırsız",
        nameEn: "Thief",
        description: "Soygun, hırsızlık ve keşif ustaları.",
        features: [
          { key: "fast-hands", level: 3, name: "Hızlı Eller", nameEn: "Fast Hands", description: "Kurnaz Eylem ile El Çabukluğu, kilit açma veya Nesne Kullanma yapabilirsin." },
          { key: "second-story-work", level: 3, name: "Çatı Ustası", nameEn: "Second-Story Work", description: "Tırmanma hızın yürüme hızına eşit olur; zıplamada Çevikliği kullanabilirsin." },
        ],
      },
    ],
  },
  sorcerer: {
    key: "sorcerer",
    name: "Sihirbaz",
    nameEn: "Sorcerer",
    tagline: "Büyüyü kanında taşıyan doğuştan büyücü.",
    hitDie: 6,
    primaryAbilities: ["cha"],
    savingThrows: ["con", "cha"],
    skillChoices: { count: 2, from: ["arcana", "deception", "insight", "intimidation", "persuasion", "religion"] },
    weaponProficiencies: ["simple"],
    armorProficiencies: [],
    toolProficiencies: [],
    casterType: "full",
    spellcastingAbility: "cha",
    cantripsKnown: cantripTable(4),
    preparedSpells: SORC_PREP,
    startingEquipment: { items: [{ key: "spear" }, { key: "dagger", qty: 2 }, { key: "arcane-focus" }, { key: "dungeoneers-pack" }], gp: 28 },
    startingGoldAlternative: 50,
    features: [
      { key: "spellcasting", level: 1, name: "Büyü Kullanımı", nameEn: "Spellcasting", description: "Karizmayı büyü yeteneği olarak kullanarak sihirbaz büyüleri yaparsın." },
      { key: "innate-sorcery", level: 1, name: "Doğuştan Büyü", nameEn: "Innate Sorcery", description: "Bonus Eylem ile 1 dakika boyunca büyü KS'in +1 artar ve büyü saldırılarında avantajlısın.", uses: 2, recharge: "long" },
      { key: "font-of-magic", level: 2, name: "Büyü Kaynağı", nameEn: "Font of Magic", description: "Büyü Puanlarını büyü yuvasına, yuvaları da puana dönüştürebilirsin.", uses: [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20], recharge: "long" },
      { key: "metamagic", level: 2, name: "Metabüyü", nameEn: "Metamagic", description: "Büyülerini şekillendiren iki Metabüyü seçeneği kazanırsın." },
      subclassAt3("Sihirbaz"),
      ...standardAsi,
      { key: "sorcerous-restoration", level: 5, name: "Büyüsel Yenilenme", nameEn: "Sorcerous Restoration", description: "Kısa dinlenmede seviyenin yarısı kadar Büyü Puanı kazanırsın." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "draconic",
        name: "Ejderha Kanı",
        nameEn: "Draconic Sorcery",
        description: "Ejderha soyunun büyüsünü taşıyan sihirbazlar.",
        features: [
          { key: "draconic-resilience", level: 3, name: "Ejderha Dayanıklılığı", nameEn: "Draconic Resilience", description: "Can Puanı maksimumun her sihirbaz seviyesi için +1 artar; zırhsızken ZS = 10 + Çev + Kar." },
        ],
      },
    ],
  },
  warlock: {
    key: "warlock",
    name: "Kara Büyücü",
    nameEn: "Warlock",
    tagline: "Gizemli bir varlıkla yaptığı anlaşmadan güç alan arayıcı.",
    hitDie: 8,
    primaryAbilities: ["cha"],
    savingThrows: ["wis", "cha"],
    skillChoices: { count: 2, from: ["arcana", "deception", "history", "intimidation", "investigation", "nature", "religion"] },
    weaponProficiencies: ["simple"],
    armorProficiencies: ["light"],
    toolProficiencies: [],
    casterType: "pact",
    spellcastingAbility: "cha",
    cantripsKnown: cantripTable(2),
    preparedSpells: WARLOCK_PREP,
    startingEquipment: { items: [{ key: "leather-armor" }, { key: "sickle" }, { key: "dagger", qty: 2 }, { key: "arcane-focus" }, { key: "book" }, { key: "scholars-pack" }], gp: 15 },
    startingGoldAlternative: 100,
    features: [
      { key: "eldritch-invocations", level: 1, name: "Kadim Yakarışlar", nameEn: "Eldritch Invocations", description: "Gizemli yetenekler veren bir Kadim Yakarış seçersin (ör. Anlaşma Tomu, Ölümcül Patlama)." },
      { key: "pact-magic", level: 1, name: "Anlaşma Büyüsü", nameEn: "Pact Magic", description: "Karizmayı büyü yeteneği olarak kullanırsın; anlaşma yuvaların kısa dinlenmede yenilenir." },
      { key: "magical-cunning", level: 2, name: "Büyüsel Kurnazlık", nameEn: "Magical Cunning", description: "1 dakikalık bir ayinle harcanmış Anlaşma yuvalarının yarısını geri kazanırsın.", uses: 1, recharge: "long" },
      subclassAt3("Kara Büyücü"),
      ...standardAsi,
      epicBoon,
    ],
    subclasses: [
      {
        key: "fiend",
        name: "İblis Hamisi",
        nameEn: "Fiend Patron",
        description: "Alt düzlemlerin bir iblisiyle anlaşma yapmış büyücüler.",
        features: [
          { key: "dark-ones-blessing", level: 3, name: "Karanlığın Lütfu", nameEn: "Dark One's Blessing", description: "Bir düşmanı 0 Can Puanına indirdiğinde Karizma + seviye kadar geçici Can Puanı kazanırsın." },
        ],
      },
    ],
  },
  wizard: {
    key: "wizard",
    name: "Büyücü",
    nameEn: "Wizard",
    tagline: "Büyünün sırlarını kitaplardan söken bilgin.",
    hitDie: 6,
    primaryAbilities: ["int"],
    savingThrows: ["int", "wis"],
    skillChoices: { count: 2, from: ["arcana", "history", "insight", "investigation", "medicine", "nature", "religion"] },
    weaponProficiencies: ["simple"],
    armorProficiencies: [],
    toolProficiencies: [],
    casterType: "full",
    spellcastingAbility: "int",
    cantripsKnown: cantripTable(3),
    preparedSpells: WIZ_PREP,
    startingEquipment: { items: [{ key: "dagger", qty: 2 }, { key: "quarterstaff" }, { key: "robe" }, { key: "spellbook" }, { key: "scholars-pack" }], gp: 5 },
    startingGoldAlternative: 55,
    features: [
      { key: "spellcasting", level: 1, name: "Büyü Kullanımı", nameEn: "Spellcasting", description: "Zekâyı büyü yeteneği olarak kullanırsın. Büyü kitabında altı 1. seviye büyüyle başlarsın." },
      { key: "ritual-adept", level: 1, name: "Ayin Ustası", nameEn: "Ritual Adept", description: "Büyü kitabındaki Ritüel etiketli büyüleri hazırlamadan ritüel olarak yapabilirsin." },
      { key: "arcane-recovery", level: 1, name: "Arkana Toparlanması", nameEn: "Arcane Recovery", description: "Kısa dinlenmede, toplam seviyesi büyücü seviyenin yarısını geçmeyen yuvaları geri kazanırsın.", uses: 1, recharge: "long" },
      { key: "scholar", level: 2, name: "Bilgin", nameEn: "Scholar", description: "Arkana, Tarih, Araştırma, Tıp, Doğa veya Din becerilerinden birinde Uzmanlık kazanırsın.", choice: { expertise: { count: 1, from: ["arcana", "history", "investigation", "medicine", "nature", "religion"] } } },
      subclassAt3("Büyücü"),
      ...standardAsi,
      { key: "memorize-spell", level: 5, name: "Büyü Ezberleme", nameEn: "Memorize Spell", description: "Kısa dinlenmede hazırlı bir büyüyü kitabındaki başka bir büyüyle değiştirebilirsin." },
      epicBoon,
    ],
    subclasses: [
      {
        key: "evoker",
        name: "Yaratım Ustası",
        nameEn: "Evoker",
        description: "Saf enerjiyi şekillendiren yıkıcı büyücüler.",
        features: [
          { key: "evocation-savant", level: 3, name: "Yaratım Bilgini", nameEn: "Evocation Savant", description: "Büyü kitabına iki Yaratma büyüsünü ücretsiz eklersin; yeni Yaratma büyüleri bedavadır." },
          { key: "potent-cantrip", level: 3, name: "Güçlü Cantrip", nameEn: "Potent Cantrip", description: "Hasar veren cantripin ıskaladığında veya hedef kurtarmayı başardığında yarım hasar verir." },
        ],
      },
    ],
  },
};

export const CLASS_KEYS = Object.keys(CLASSES);
export const ALL_SKILL_KEYS = ALL_SKILLS;
