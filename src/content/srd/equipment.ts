// Ekipman kataloğu — SRD 5.2 (2024) silah, zırh ve macera ekipmanları.
// Fiyatlar bakır (cp) cinsinden: 1 gp = 100 cp, 1 sp = 10 cp.

export type WeaponProperty =
  | "ammunition" | "finesse" | "heavy" | "light" | "loading" | "reach" | "thrown" | "two-handed" | "versatile";

export const WEAPON_PROPERTIES: Record<WeaponProperty, string> = {
  ammunition: "Mühimmat",
  finesse: "Zarif (Finesse)",
  heavy: "Ağır",
  light: "Hafif",
  loading: "Doldurma",
  reach: "Uzun Erim",
  thrown: "Fırlatılabilir",
  "two-handed": "İki Elli",
  versatile: "Çok Yönlü",
};

export const MASTERY_PROPERTIES: Record<string, { name: string; description: string }> = {
  cleave: { name: "Yarma (Cleave)", description: "İsabette, 5 ft içindeki ikinci bir yaratığa ek saldırı (değiştiricisiz hasar). Turda bir kez." },
  graze: { name: "Sıyırma (Graze)", description: "Iskaladığında hedefe saldırı yeteneği değiştiricin kadar hasar verirsin." },
  nick: { name: "Çentik (Nick)", description: "Hafif silahın ek saldırısını Bonus Eylem yerine Saldırı eyleminin parçası olarak yaparsın." },
  push: { name: "İtme (Push)", description: "İsabette Büyük veya daha küçük hedefi 10 ft geri itersin." },
  sap: { name: "Zayıflatma (Sap)", description: "İsabette hedef bir sonraki saldırısında dezavantajlı olur." },
  slow: { name: "Yavaşlatma (Slow)", description: "İsabette hedefin hızı 10 ft azalır." },
  topple: { name: "Devirme (Topple)", description: "İsabette hedef Dayanıklılık kurtarması yapar; başarısızsa Yere Serilir." },
  vex: { name: "Hırpalama (Vex)", description: "İsabette, aynı hedefe bir sonraki saldırında avantaj kazanırsın." },
};

export interface WeaponDef {
  key: string; name: string; nameEn: string;
  category: "simple" | "martial"; range: "melee" | "ranged";
  damage: string; damageType: "bludgeoning" | "piercing" | "slashing";
  versatile?: string; normalRange?: number; longRange?: number;
  properties: WeaponProperty[]; mastery: string; costCp: number; weight: number;
}

const w = (
  key: string, name: string, nameEn: string, category: WeaponDef["category"], range: WeaponDef["range"],
  damage: string, damageType: WeaponDef["damageType"], properties: WeaponProperty[], mastery: string,
  costCp: number, weight: number, extra: Partial<WeaponDef> = {},
): WeaponDef => ({ key, name, nameEn, category, range, damage, damageType, properties, mastery, costCp, weight, ...extra });

export const WEAPONS: WeaponDef[] = [
  w("club", "Sopa", "Club", "simple", "melee", "1d4", "bludgeoning", ["light"], "slow", 10, 2),
  w("dagger", "Hançer", "Dagger", "simple", "melee", "1d4", "piercing", ["finesse", "light", "thrown"], "nick", 200, 1, { normalRange: 20, longRange: 60 }),
  w("greatclub", "Büyük Sopa", "Greatclub", "simple", "melee", "1d8", "bludgeoning", ["two-handed"], "push", 20, 10),
  w("handaxe", "El Baltası", "Handaxe", "simple", "melee", "1d6", "slashing", ["light", "thrown"], "vex", 500, 2, { normalRange: 20, longRange: 60 }),
  w("javelin", "Cirit", "Javelin", "simple", "melee", "1d6", "piercing", ["thrown"], "slow", 50, 2, { normalRange: 30, longRange: 120 }),
  w("light-hammer", "Hafif Çekiç", "Light Hammer", "simple", "melee", "1d4", "bludgeoning", ["light", "thrown"], "nick", 200, 2, { normalRange: 20, longRange: 60 }),
  w("mace", "Topuz", "Mace", "simple", "melee", "1d6", "bludgeoning", [], "sap", 500, 4),
  w("quarterstaff", "Asa", "Quarterstaff", "simple", "melee", "1d6", "bludgeoning", ["versatile"], "topple", 20, 4, { versatile: "1d8" }),
  w("sickle", "Orak", "Sickle", "simple", "melee", "1d4", "slashing", ["light"], "nick", 100, 2),
  w("spear", "Mızrak", "Spear", "simple", "melee", "1d6", "piercing", ["thrown", "versatile"], "sap", 100, 3, { versatile: "1d8", normalRange: 20, longRange: 60 }),
  w("dart", "Dart", "Dart", "simple", "ranged", "1d4", "piercing", ["finesse", "thrown"], "vex", 5, 0.25, { normalRange: 20, longRange: 60 }),
  w("light-crossbow", "Hafif Arbalet", "Light Crossbow", "simple", "ranged", "1d8", "piercing", ["ammunition", "loading", "two-handed"], "slow", 2500, 5, { normalRange: 80, longRange: 320 }),
  w("shortbow", "Kısa Yay", "Shortbow", "simple", "ranged", "1d6", "piercing", ["ammunition", "two-handed"], "vex", 2500, 2, { normalRange: 80, longRange: 320 }),
  w("sling", "Sapan", "Sling", "simple", "ranged", "1d4", "bludgeoning", ["ammunition"], "slow", 10, 0, { normalRange: 30, longRange: 120 }),
  w("battleaxe", "Savaş Baltası", "Battleaxe", "martial", "melee", "1d8", "slashing", ["versatile"], "topple", 1000, 4, { versatile: "1d10" }),
  w("flail", "Gürz", "Flail", "martial", "melee", "1d8", "bludgeoning", [], "sap", 1000, 2),
  w("glaive", "Glaive", "Glaive", "martial", "melee", "1d10", "slashing", ["heavy", "reach", "two-handed"], "graze", 2000, 6),
  w("greataxe", "Büyük Balta", "Greataxe", "martial", "melee", "1d12", "slashing", ["heavy", "two-handed"], "cleave", 3000, 7),
  w("greatsword", "Büyük Kılıç", "Greatsword", "martial", "melee", "2d6", "slashing", ["heavy", "two-handed"], "graze", 5000, 6),
  w("halberd", "Teber", "Halberd", "martial", "melee", "1d10", "slashing", ["heavy", "reach", "two-handed"], "cleave", 2000, 6),
  w("lance", "Kargı", "Lance", "martial", "melee", "1d10", "piercing", ["heavy", "reach", "two-handed"], "topple", 1000, 6),
  w("longsword", "Uzun Kılıç", "Longsword", "martial", "melee", "1d8", "slashing", ["versatile"], "sap", 1500, 3, { versatile: "1d10" }),
  w("maul", "Varyos", "Maul", "martial", "melee", "2d6", "bludgeoning", ["heavy", "two-handed"], "topple", 1000, 10),
  w("morningstar", "Çivili Gürz", "Morningstar", "martial", "melee", "1d8", "piercing", [], "sap", 1500, 4),
  w("pike", "Kargı Mızrağı", "Pike", "martial", "melee", "1d10", "piercing", ["heavy", "reach", "two-handed"], "push", 500, 18),
  w("rapier", "Meç", "Rapier", "martial", "melee", "1d8", "piercing", ["finesse"], "vex", 2500, 2),
  w("scimitar", "Pala", "Scimitar", "martial", "melee", "1d6", "slashing", ["finesse", "light"], "nick", 2500, 3),
  w("shortsword", "Kısa Kılıç", "Shortsword", "martial", "melee", "1d6", "piercing", ["finesse", "light"], "vex", 1000, 2),
  w("trident", "Üç Dişli Mızrak", "Trident", "martial", "melee", "1d8", "piercing", ["thrown", "versatile"], "topple", 500, 4, { versatile: "1d10", normalRange: 20, longRange: 60 }),
  w("warhammer", "Savaş Çekici", "Warhammer", "martial", "melee", "1d8", "bludgeoning", ["versatile"], "push", 1500, 5, { versatile: "1d10" }),
  w("war-pick", "Savaş Kazmasi", "War Pick", "martial", "melee", "1d8", "piercing", ["versatile"], "sap", 500, 2, { versatile: "1d10" }),
  w("whip", "Kırbaç", "Whip", "martial", "melee", "1d4", "slashing", ["finesse", "reach"], "slow", 200, 3),
  w("hand-crossbow", "El Arbaleti", "Hand Crossbow", "martial", "ranged", "1d6", "piercing", ["ammunition", "light", "loading"], "vex", 7500, 3, { normalRange: 30, longRange: 120 }),
  w("heavy-crossbow", "Ağır Arbalet", "Heavy Crossbow", "martial", "ranged", "1d10", "piercing", ["ammunition", "heavy", "loading", "two-handed"], "push", 5000, 18, { normalRange: 100, longRange: 400 }),
  w("longbow", "Uzun Yay", "Longbow", "martial", "ranged", "1d8", "piercing", ["ammunition", "heavy", "two-handed"], "slow", 5000, 2, { normalRange: 150, longRange: 600 }),
];

export interface ArmorDef {
  key: string; name: string; nameEn: string;
  category: "light" | "medium" | "heavy" | "shield";
  baseAc: number; dexCap: number | null; strengthReq?: number; stealthDisadvantage: boolean;
  costCp: number; weight: number;
}

export const ARMOR: ArmorDef[] = [
  { key: "padded-armor", name: "Kapitone Zırh", nameEn: "Padded Armor", category: "light", baseAc: 11, dexCap: null, stealthDisadvantage: true, costCp: 500, weight: 8 },
  { key: "leather-armor", name: "Deri Zırh", nameEn: "Leather Armor", category: "light", baseAc: 11, dexCap: null, stealthDisadvantage: false, costCp: 1000, weight: 10 },
  { key: "studded-leather-armor", name: "Çivili Deri Zırh", nameEn: "Studded Leather Armor", category: "light", baseAc: 12, dexCap: null, stealthDisadvantage: false, costCp: 4500, weight: 13 },
  { key: "hide-armor", name: "Post Zırh", nameEn: "Hide Armor", category: "medium", baseAc: 12, dexCap: 2, stealthDisadvantage: false, costCp: 1000, weight: 12 },
  { key: "chain-shirt", name: "Zincir Gömlek", nameEn: "Chain Shirt", category: "medium", baseAc: 13, dexCap: 2, stealthDisadvantage: false, costCp: 5000, weight: 20 },
  { key: "scale-mail", name: "Pullu Zırh", nameEn: "Scale Mail", category: "medium", baseAc: 14, dexCap: 2, stealthDisadvantage: true, costCp: 5000, weight: 45 },
  { key: "breastplate", name: "Göğüslük", nameEn: "Breastplate", category: "medium", baseAc: 14, dexCap: 2, stealthDisadvantage: false, costCp: 40000, weight: 20 },
  { key: "half-plate-armor", name: "Yarım Plaka Zırh", nameEn: "Half Plate Armor", category: "medium", baseAc: 15, dexCap: 2, stealthDisadvantage: true, costCp: 75000, weight: 40 },
  { key: "ring-mail", name: "Halkalı Zırh", nameEn: "Ring Mail", category: "heavy", baseAc: 14, dexCap: 0, stealthDisadvantage: true, costCp: 3000, weight: 40 },
  { key: "chain-mail", name: "Zincir Zırh", nameEn: "Chain Mail", category: "heavy", baseAc: 16, dexCap: 0, strengthReq: 13, stealthDisadvantage: true, costCp: 7500, weight: 55 },
  { key: "splint-armor", name: "Lamelli Zırh", nameEn: "Splint Armor", category: "heavy", baseAc: 17, dexCap: 0, strengthReq: 15, stealthDisadvantage: true, costCp: 20000, weight: 60 },
  { key: "plate-armor", name: "Plaka Zırh", nameEn: "Plate Armor", category: "heavy", baseAc: 18, dexCap: 0, strengthReq: 15, stealthDisadvantage: true, costCp: 150000, weight: 65 },
  { key: "shield", name: "Kalkan", nameEn: "Shield", category: "shield", baseAc: 2, dexCap: null, stealthDisadvantage: false, costCp: 1000, weight: 6 },
];

export interface GearDef {
  key: string; name: string; nameEn: string;
  category: "gear" | "tool" | "pack" | "focus" | "ammunition" | "potion" | "magic";
  costCp: number; weight: number; description?: string;
  rarity?: string; requiresAttunement?: boolean;
  effects?: Record<string, unknown>;
}

export const GEAR: GearDef[] = [
  { key: "arrows", name: "Ok", nameEn: "Arrows", category: "ammunition", costCp: 5, weight: 0.05, description: "Yaylar için mühimmat (tanesi)." },
  { key: "bolts", name: "Arbalet Oku", nameEn: "Bolts", category: "ammunition", costCp: 5, weight: 0.075, description: "Arbaletler için mühimmat (tanesi)." },
  { key: "quiver", name: "Sadak", nameEn: "Quiver", category: "gear", costCp: 100, weight: 1, description: "20 ok taşır." },
  { key: "backpack", name: "Sırt Çantası", nameEn: "Backpack", category: "gear", costCp: 200, weight: 5 },
  { key: "bedroll", name: "Uyku Tulumu", nameEn: "Bedroll", category: "gear", costCp: 100, weight: 7 },
  { key: "book", name: "Kitap", nameEn: "Book", category: "gear", costCp: 2500, weight: 5, description: "Dualar, tarih veya gizli bilgiler içeren bir cilt." },
  { key: "spellbook", name: "Büyü Kitabı", nameEn: "Spellbook", category: "gear", costCp: 5000, weight: 3, description: "Büyücünün büyülerini kaydettiği 100 sayfalık kitap." },
  { key: "candle", name: "Mum", nameEn: "Candle", category: "gear", costCp: 1, weight: 0 },
  { key: "crowbar", name: "Levye", nameEn: "Crowbar", category: "gear", costCp: 200, weight: 5, description: "Kaldıraç gerektiren Güç kontrollerinde avantaj sağlar." },
  { key: "healers-kit", name: "Şifacı Çantası", nameEn: "Healer's Kit", category: "gear", costCp: 500, weight: 3, description: "10 kullanım. Bir Eylemle 0 CP'deki yaratığı Tıp kontrolü gerekmeden dengeler." },
  { key: "holy-symbol", name: "Kutsal Sembol", nameEn: "Holy Symbol", category: "focus", costCp: 500, weight: 1, description: "Rahip ve paladinler için büyü odağı." },
  { key: "arcane-focus", name: "Arkana Odağı", nameEn: "Arcane Focus", category: "focus", costCp: 1000, weight: 1, description: "Kristal, küre veya asa — büyücüler için büyü odağı." },
  { key: "druidic-focus", name: "Druid Odağı", nameEn: "Druidic Focus", category: "focus", costCp: 100, weight: 0, description: "Ökseotu dalı, tahta asa veya totem." },
  { key: "lute", name: "Ut", nameEn: "Lute", category: "tool", costCp: 3500, weight: 2, description: "Müzik aleti." },
  { key: "thieves-tools", name: "Hırsız Aletleri", nameEn: "Thieves' Tools", category: "tool", costCp: 2500, weight: 1, description: "Kilit açma ve tuzak etkisizleştirme." },
  { key: "herbalism-kit", name: "Şifalı Bitki Seti", nameEn: "Herbalism Kit", category: "tool", costCp: 500, weight: 3, description: "İyileştirme iksiri ve panzehir hazırlama." },
  { key: "calligraphers-supplies", name: "Hattat Malzemeleri", nameEn: "Calligrapher's Supplies", category: "tool", costCp: 1000, weight: 5 },
  { key: "gaming-set", name: "Oyun Seti", nameEn: "Gaming Set", category: "tool", costCp: 100, weight: 0, description: "Zar, kart veya satranç takımı." },
  { key: "parchment", name: "Parşömen", nameEn: "Parchment", category: "gear", costCp: 10, weight: 0 },
  { key: "pouch", name: "Kese", nameEn: "Pouch", category: "gear", costCp: 50, weight: 1 },
  { key: "robe", name: "Cüppe", nameEn: "Robe", category: "gear", costCp: 100, weight: 4 },
  { key: "rope", name: "Kenevir Halat (50 ft)", nameEn: "Rope", category: "gear", costCp: 100, weight: 5 },
  { key: "rations", name: "Erzak (1 gün)", nameEn: "Rations", category: "gear", costCp: 50, weight: 2 },
  { key: "tinderbox", name: "Çakmak Kutusu", nameEn: "Tinderbox", category: "gear", costCp: 50, weight: 1 },
  { key: "torch", name: "Meşale", nameEn: "Torch", category: "gear", costCp: 1, weight: 1, description: "1 saat boyunca 20 ft parlak, 20 ft loş ışık." },
  { key: "travelers-clothes", name: "Yolcu Kıyafeti", nameEn: "Traveler's Clothes", category: "gear", costCp: 200, weight: 4 },
  { key: "waterskin", name: "Matara", nameEn: "Waterskin", category: "gear", costCp: 20, weight: 5 },
  { key: "lantern", name: "Fener (Kapaklı)", nameEn: "Hooded Lantern", category: "gear", costCp: 500, weight: 2 },
  { key: "explorers-pack", name: "Kâşif Çantası", nameEn: "Explorer's Pack", category: "pack", costCp: 1000, weight: 55, description: "Sırt çantası, uyku tulumu, matara, 10 meşale, çakmak kutusu, 10 günlük erzak, halat." },
  { key: "dungeoneers-pack", name: "Zindan Çantası", nameEn: "Dungeoneer's Pack", category: "pack", costCp: 1200, weight: 55, description: "Sırt çantası, levye, çekiç, 10 kazık, 10 meşale, çakmak kutusu, 10 günlük erzak, matara, halat." },
  { key: "priests-pack", name: "Rahip Çantası", nameEn: "Priest's Pack", category: "pack", costCp: 3300, weight: 29, description: "Sırt çantası, battaniye, kutsal su, lamba, 7 günlük erzak, cüppe, çakmak kutusu." },
  { key: "scholars-pack", name: "Bilgin Çantası", nameEn: "Scholar's Pack", category: "pack", costCp: 4000, weight: 22, description: "Sırt çantası, kitap, mürekkep, mürekkep kalemi, 10 parşömen, küçük bıçak, kum torbası." },
  { key: "burglars-pack", name: "Hırsız Çantası", nameEn: "Burglar's Pack", category: "pack", costCp: 1600, weight: 42, description: "Sırt çantası, bilye torbası, zil, 10 mum, levye, fener, 7 matara yağ, 5 günlük erzak, halat." },
  { key: "entertainers-pack", name: "Sanatçı Çantası", nameEn: "Entertainer's Pack", category: "pack", costCp: 4000, weight: 58, description: "Sırt çantası, uyku tulumu, zil, 3 lamba yağı, 9 günlük erzak, kostüm, ayna, matara." },
  { key: "potion-of-healing", name: "İyileştirme İksiri", nameEn: "Potion of Healing", category: "potion", costCp: 5000, weight: 0.5, rarity: "common", description: "Bir Bonus Eylemle içildiğinde 2d4 + 2 CP iyileştirir.", effects: { heal: "2d4+2" } },
  { key: "potion-of-greater-healing", name: "Büyük İyileştirme İksiri", nameEn: "Potion of Greater Healing", category: "potion", costCp: 50000, weight: 0.5, rarity: "uncommon", description: "4d4 + 4 CP iyileştirir.", effects: { heal: "4d4+4" } },
  { key: "bag-of-holding", name: "Sınırsız Çanta", nameEn: "Bag of Holding", category: "magic", costCp: 0, weight: 15, rarity: "uncommon", description: "İçi dışından büyük olan büyülü çanta; 500 lb'ye kadar taşır, ağırlığı her zaman 15 lb." },
  { key: "cloak-of-protection", name: "Koruma Pelerini", nameEn: "Cloak of Protection", category: "magic", costCp: 0, weight: 1, rarity: "uncommon", requiresAttunement: true, description: "Bağlıyken ZS'ye ve kurtarma atışlarına +1.", effects: { acBonus: 1, saveBonus: 1 } },
  { key: "ring-of-protection", name: "Koruma Yüzüğü", nameEn: "Ring of Protection", category: "magic", costCp: 0, weight: 0, rarity: "rare", requiresAttunement: true, description: "Bağlıyken ZS'ye ve kurtarma atışlarına +1.", effects: { acBonus: 1, saveBonus: 1 } },
];

export const ITEM_CATEGORY_LABELS: Record<string, string> = {
  weapon: "Silah",
  armor: "Zırh",
  shield: "Kalkan",
  gear: "Macera Ekipmanı",
  tool: "Alet",
  pack: "Ekipman Çantası",
  focus: "Büyü Odağı",
  ammunition: "Mühimmat",
  potion: "İksir",
  magic: "Büyülü Eşya",
};

export const RARITY_LABELS: Record<string, string> = {
  common: "Yaygın",
  uncommon: "Nadir Olmayan",
  rare: "Nadir",
  "very-rare": "Çok Nadir",
  legendary: "Efsanevi",
  artifact: "Kadim Eser",
};

export function findCatalogEntry(key: string) {
  return WEAPONS.find((x) => x.key === key) ?? ARMOR.find((x) => x.key === key) ?? GEAR.find((x) => x.key === key);
}
