// Türler (Species) — D&D 2024 / SRD 5.2. 2024 kurallarında tür yetenek puanı artışı vermez;
// artışlar Background'dan gelir.
import type { DamageType, Size, Skill } from "./core";

export interface SpeciesTrait {
  key: string;
  name: string;
  nameEn: string;
  description: string;
  uses?: number | "prof";
  recharge?: "short" | "long";
}

export interface SpeciesOption {
  key: string;
  name: string;
  description: string;
  resistance?: DamageType;
  darkvision?: number;
  speed?: number;
  cantrip?: string;
}

export interface SpeciesDef {
  key: string;
  name: string;
  nameEn: string;
  tagline: string;
  creatureType: string;
  sizes: Size[];
  speed: number;
  darkvision: number;
  resistances: DamageType[];
  /** Seçilebilir beceri yeterliliği (ör. Elf: Keen Senses) */
  skillChoice?: { count: number; from: Skill[] | "any" };
  /** Ek origin feat (İnsan: Versatile) */
  bonusOriginFeat?: boolean;
  /** Her seviyede +1 CP (Cüce) */
  hpPerLevel?: number;
  traits: SpeciesTrait[];
  options?: { label: string; choices: SpeciesOption[] };
}

export const SPECIES: Record<string, SpeciesDef> = {
  dragonborn: {
    key: "dragonborn",
    name: "Ejderdoğan",
    nameEn: "Dragonborn",
    tagline: "Ejderhaların soyundan gelen, nefesinde elementi taşıyan gururlu halk.",
    creatureType: "İnsansı",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 60,
    resistances: [],
    traits: [
      { key: "draconic-ancestry", name: "Ejderha Soyu", nameEn: "Draconic Ancestry", description: "Soyunu belirleyen ejderha türü, Nefes Silahının ve Hasar Direncinin türünü belirler." },
      { key: "breath-weapon", name: "Nefes Silahı", nameEn: "Breath Weapon", description: "Saldırı eyleminin bir saldırısı yerine 15 ft koni veya 30 ft çizgi şeklinde nefes püskürtürsün. Çeviklik kurtarması (KS 8 + Day + YB); başarısızlıkta 1d10 (5. sv 2d10, 11. sv 3d10, 17. sv 4d10) hasar, başarıda yarısı.", uses: "prof", recharge: "long" },
      { key: "damage-resistance", name: "Hasar Direnci", nameEn: "Damage Resistance", description: "Soyunla ilişkili hasar türüne dirençlisin." },
      { key: "darkvision", name: "Karanlık Görüş", nameEn: "Darkvision", description: "60 ft karanlık görüşün var." },
      { key: "draconic-flight", name: "Ejderha Uçuşu", nameEn: "Draconic Flight", description: "5. seviyeden itibaren Bonus Eylem ile 10 dakika boyunca hızın kadar uçuş hızı kazanırsın.", uses: 1, recharge: "long" },
    ],
    options: {
      label: "Ejderha Soyu",
      choices: [
        { key: "black", name: "Siyah (Asit)", description: "Asit nefesi ve direnci", resistance: "acid" },
        { key: "blue", name: "Mavi (Yıldırım)", description: "Yıldırım nefesi ve direnci", resistance: "lightning" },
        { key: "brass", name: "Pirinç (Ateş)", description: "Ateş nefesi ve direnci", resistance: "fire" },
        { key: "bronze", name: "Bronz (Yıldırım)", description: "Yıldırım nefesi ve direnci", resistance: "lightning" },
        { key: "copper", name: "Bakır (Asit)", description: "Asit nefesi ve direnci", resistance: "acid" },
        { key: "gold", name: "Altın (Ateş)", description: "Ateş nefesi ve direnci", resistance: "fire" },
        { key: "green", name: "Yeşil (Zehir)", description: "Zehir nefesi ve direnci", resistance: "poison" },
        { key: "red", name: "Kırmızı (Ateş)", description: "Ateş nefesi ve direnci", resistance: "fire" },
        { key: "silver", name: "Gümüş (Soğuk)", description: "Soğuk nefesi ve direnci", resistance: "cold" },
        { key: "white", name: "Beyaz (Soğuk)", description: "Soğuk nefesi ve direnci", resistance: "cold" },
      ],
    },
  },
  dwarf: {
    key: "dwarf",
    name: "Cüce",
    nameEn: "Dwarf",
    tagline: "Taşın ve demirin çocukları; dağlar kadar dayanıklı, ataları kadar inatçı.",
    creatureType: "İnsansı",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 120,
    resistances: ["poison"],
    hpPerLevel: 1,
    traits: [
      { key: "darkvision", name: "Karanlık Görüş", nameEn: "Darkvision", description: "120 ft karanlık görüşün var." },
      { key: "dwarven-resilience", name: "Cüce Direnci", nameEn: "Dwarven Resilience", description: "Zehir hasarına dirençlisin; Zehirlenmiş durumundan kaçınmak için yapılan kurtarmalarda avantajlısın." },
      { key: "dwarven-toughness", name: "Cüce Sağlamlığı", nameEn: "Dwarven Toughness", description: "Can Puanı maksimumun 1 artar ve her seviye atladığında 1 daha artar." },
      { key: "stonecunning", name: "Taş Ustalığı", nameEn: "Stonecunning", description: "Bonus Eylem ile 10 dakika boyunca taş yüzeylerde 60 ft Titreşim Algısı (Tremorsense) kazanırsın.", uses: "prof", recharge: "long" },
    ],
  },
  elf: {
    key: "elf",
    name: "Elf",
    nameEn: "Elf",
    tagline: "Feywild'ın büyüsünü taşıyan, yüzyıllarca yaşayan zarif halk.",
    creatureType: "İnsansı",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 60,
    resistances: [],
    skillChoice: { count: 1, from: ["insight", "perception", "survival"] },
    traits: [
      { key: "darkvision", name: "Karanlık Görüş", nameEn: "Darkvision", description: "60 ft karanlık görüşün var." },
      { key: "elven-lineage", name: "Elf Soyu", nameEn: "Elven Lineage", description: "Seçtiğin soy sana bir cantrip ve ileriki seviyelerde ek büyüler verir." },
      { key: "fey-ancestry", name: "Peri Soyu", nameEn: "Fey Ancestry", description: "Büyülenmiş durumundan kaçınmak için yapılan kurtarmalarda avantajlısın." },
      { key: "keen-senses", name: "Keskin Duyular", nameEn: "Keen Senses", description: "Sezgi, Algı veya Hayatta Kalma becerilerinden birinde yeterlilik kazanırsın." },
      { key: "trance", name: "Trans", nameEn: "Trance", description: "Uyumana gerek yoktur; uzun dinlenmeyi 4 saatlik bilinçli bir transla tamamlarsın." },
    ],
    options: {
      label: "Elf Soyu",
      choices: [
        { key: "drow", name: "Drow", description: "Karanlık görüş 120 ft; Dans Eden Işıklar cantripi.", darkvision: 120, cantrip: "dancing-lights" },
        { key: "high-elf", name: "Yüce Elf", description: "Hokkabazlık (Prestidigitation) cantripi.", cantrip: "prestidigitation" },
        { key: "wood-elf", name: "Orman Elfi", description: "Hız 35 ft; Druid Ustalığı (Druidcraft) cantripi.", speed: 35, cantrip: "druidcraft" },
      ],
    },
  },
  gnome: {
    key: "gnome",
    name: "Gnom",
    nameEn: "Gnome",
    tagline: "Merakı sonsuz, zekâsı keskin, küçük ama yaman mucitler.",
    creatureType: "İnsansı",
    sizes: ["Small"],
    speed: 30,
    darkvision: 60,
    resistances: [],
    traits: [
      { key: "darkvision", name: "Karanlık Görüş", nameEn: "Darkvision", description: "60 ft karanlık görüşün var." },
      { key: "gnomish-cunning", name: "Gnom Kurnazlığı", nameEn: "Gnomish Cunning", description: "Zekâ, Bilgelik ve Karizma kurtarma atışlarında avantajlısın." },
      { key: "gnomish-lineage", name: "Gnom Soyu", nameEn: "Gnomish Lineage", description: "Seçtiğin soy sana büyüsel yetenekler verir." },
    ],
    options: {
      label: "Gnom Soyu",
      choices: [
        { key: "forest", name: "Orman Gnomu", description: "Küçük İllüzyon cantripi; Hayvanlarla Konuşma büyüsü.", cantrip: "minor-illusion" },
        { key: "rock", name: "Kaya Gnomu", description: "Onarım ve Hokkabazlık cantripleri; küçük mekanik düzenekler.", cantrip: "mending" },
      ],
    },
  },
  goliath: {
    key: "goliath",
    name: "Goliat",
    nameEn: "Goliath",
    tagline: "Devlerin kanını taşıyan, zirvelerde yaşayan heybetli savaşçılar.",
    creatureType: "İnsansı",
    sizes: ["Medium"],
    speed: 35,
    darkvision: 0,
    resistances: [],
    traits: [
      { key: "giant-ancestry", name: "Dev Soyu", nameEn: "Giant Ancestry", description: "Seçtiğin dev soyunun doğaüstü bir lütfunu kazanırsın.", uses: "prof", recharge: "long" },
      { key: "large-form", name: "Büyük Form", nameEn: "Large Form", description: "5. seviyeden itibaren Bonus Eylem ile 10 dakika boyunca Büyük boyuta geçersin; Güç kontrollerinde avantaj ve +10 ft hız.", uses: 1, recharge: "long" },
      { key: "powerful-build", name: "Güçlü Yapı", nameEn: "Powerful Build", description: "Kıskaçtan kurtulma kontrollerinde avantajlısın; taşıma kapasiten için bir boy büyük sayılırsın." },
    ],
    options: {
      label: "Dev Soyu",
      choices: [
        { key: "cloud", name: "Bulut Devi", description: "Bulut Yürüyüşü: Bonus Eylem ile 30 ft ışınlan." },
        { key: "fire", name: "Ateş Devi", description: "Ateş Yanığı: İsabetine 1d10 ateş hasarı ekle." },
        { key: "frost", name: "Ayaz Devi", description: "Ayaz Soğuğu: İsabetine 1d6 soğuk hasarı ekle, hızını 10 ft düşür." },
        { key: "hill", name: "Tepe Devi", description: "Tepe Sarsıntısı: Büyük veya küçük hedefi yere ser." },
        { key: "stone", name: "Taş Devi", description: "Taş Dayanıklılığı: Reaksiyonla hasarı 1d12 + Day azalt." },
        { key: "storm", name: "Fırtına Devi", description: "Fırtına Gürlemesi: Reaksiyonla saldırgana 1d8 gök gürültüsü hasarı ver." },
      ],
    },
  },
  halfling: {
    key: "halfling",
    name: "Buçukluk",
    nameEn: "Halfling",
    tagline: "Şansın sevgilisi, yuvasına düşkün ama maceraya hep hazır küçük halk.",
    creatureType: "İnsansı",
    sizes: ["Small"],
    speed: 30,
    darkvision: 0,
    resistances: [],
    traits: [
      { key: "brave", name: "Cesur", nameEn: "Brave", description: "Korkmuş durumundan kaçınmak için yapılan kurtarmalarda avantajlısın." },
      { key: "halfling-nimbleness", name: "Buçukluk Çevikliği", nameEn: "Halfling Nimbleness", description: "Senden büyük yaratıkların alanından geçebilirsin." },
      { key: "luck", name: "Şans", nameEn: "Luck", description: "Bir d20 Testinde 1 attığında zarı yeniden atabilir ve yeni sonucu kullanmak zorundasın." },
      { key: "naturally-stealthy", name: "Doğuştan Gizli", nameEn: "Naturally Stealthy", description: "Senden en az bir boy büyük bir yaratığın arkasında Saklanma eylemi yapabilirsin." },
    ],
  },
  human: {
    key: "human",
    name: "İnsan",
    nameEn: "Human",
    tagline: "Kısa ömürlü ama hırslı; dünyanın her köşesine yayılmış uyumlu halk.",
    creatureType: "İnsansı",
    sizes: ["Medium", "Small"],
    speed: 30,
    darkvision: 0,
    resistances: [],
    skillChoice: { count: 1, from: "any" },
    bonusOriginFeat: true,
    traits: [
      { key: "resourceful", name: "Becerikli", nameEn: "Resourceful", description: "Her uzun dinlenmenin sonunda Kahramanca İlham (Heroic Inspiration) kazanırsın." },
      { key: "skillful", name: "Yetenekli", nameEn: "Skillful", description: "Seçtiğin bir beceride yeterlilik kazanırsın." },
      { key: "versatile", name: "Çok Yönlü", nameEn: "Versatile", description: "Seçtiğin bir Köken (Origin) özelliği kazanırsın." },
    ],
  },
  orc: {
    key: "orc",
    name: "Ork",
    nameEn: "Orc",
    tagline: "Gruumsh'un mirasını taşıyan, yılmaz ve dayanıklı göçebe savaşçılar.",
    creatureType: "İnsansı",
    sizes: ["Medium"],
    speed: 30,
    darkvision: 120,
    resistances: [],
    traits: [
      { key: "adrenaline-rush", name: "Adrenalin Patlaması", nameEn: "Adrenaline Rush", description: "Bonus Eylem ile Atılma yapar ve yeterlilik bonusun kadar geçici CP kazanırsın.", uses: "prof", recharge: "short" },
      { key: "darkvision", name: "Karanlık Görüş", nameEn: "Darkvision", description: "120 ft karanlık görüşün var." },
      { key: "relentless-endurance", name: "Yılmaz Dayanıklılık", nameEn: "Relentless Endurance", description: "0 CP'ye düşürüldüğünde (ölmediysen) 1 CP'ye düşersin.", uses: 1, recharge: "long" },
    ],
  },
  tiefling: {
    key: "tiefling",
    name: "Tiefling",
    nameEn: "Tiefling",
    tagline: "Alt düzlemlerin mirasını kanında taşıyan, önyargılara meydan okuyan halk.",
    creatureType: "İnsansı",
    sizes: ["Medium", "Small"],
    speed: 30,
    darkvision: 60,
    resistances: [],
    traits: [
      { key: "darkvision", name: "Karanlık Görüş", nameEn: "Darkvision", description: "60 ft karanlık görüşün var." },
      { key: "fiendish-legacy", name: "İblis Mirası", nameEn: "Fiendish Legacy", description: "Seçtiğin miras sana bir direnç, bir cantrip ve ileriki seviyelerde büyüler verir." },
      { key: "otherworldly-presence", name: "Öte Dünya Varlığı", nameEn: "Otherworldly Presence", description: "Mucize (Thaumaturgy) cantripini bilirsin." },
    ],
    options: {
      label: "İblis Mirası",
      choices: [
        { key: "abyssal", name: "Abis", description: "Zehir direnci; Zehir Püskürtme cantripi.", resistance: "poison", cantrip: "poison-spray" },
        { key: "chthonic", name: "Ktonik", description: "Nekrotik direnç; Ölüm Dokunuşu (Chill Touch) cantripi.", resistance: "necrotic", cantrip: "chill-touch" },
        { key: "infernal", name: "Cehennem", description: "Ateş direnci; Ateş Oku cantripi.", resistance: "fire", cantrip: "fire-bolt" },
      ],
    },
  },
};

export const SPECIES_KEYS = Object.keys(SPECIES);
