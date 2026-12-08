// Geçmişler (Backgrounds) ve Köken Özellikleri (Origin Feats) — SRD 5.2.
import type { Ability, Skill } from "./core";

export interface BackgroundDef {
  key: string;
  name: string;
  nameEn: string;
  description: string;
  abilityOptions: [Ability, Ability, Ability];
  originFeat: string;
  featOption?: string;
  skills: [Skill, Skill];
  tool: string;
  equipment: { items: { key: string; qty?: number }[]; gp: number };
  goldAlternative: number;
}

export const BACKGROUNDS: Record<string, BackgroundDef> = {
  acolyte: {
    key: "acolyte",
    name: "Mürit",
    nameEn: "Acolyte",
    description: "Bir tapınakta hizmet ederek kutsal ayinleri ve kadim metinleri öğrendin.",
    abilityOptions: ["int", "wis", "cha"],
    originFeat: "magic-initiate",
    featOption: "cleric",
    skills: ["insight", "religion"],
    tool: "calligrapherSupplies",
    equipment: { items: [{ key: "calligraphers-supplies" }, { key: "book" }, { key: "holy-symbol" }, { key: "parchment", qty: 10 }, { key: "robe" }], gp: 8 },
    goldAlternative: 50,
  },
  criminal: {
    key: "criminal",
    name: "Suçlu",
    nameEn: "Criminal",
    description: "Karanlık sokaklarda, yasaların gölgesinde geçimini sağladın.",
    abilityOptions: ["dex", "con", "int"],
    originFeat: "alert",
    skills: ["sleightOfHand", "stealth"],
    tool: "thievesTools",
    equipment: { items: [{ key: "dagger", qty: 2 }, { key: "thieves-tools" }, { key: "crowbar" }, { key: "pouch", qty: 2 }, { key: "travelers-clothes" }], gp: 16 },
    goldAlternative: 50,
  },
  sage: {
    key: "sage",
    name: "Bilge",
    nameEn: "Sage",
    description: "Yıllarını kütüphanelerde, kadim parşömenler ve bilginler arasında geçirdin.",
    abilityOptions: ["con", "int", "wis"],
    originFeat: "magic-initiate",
    featOption: "wizard",
    skills: ["arcana", "history"],
    tool: "calligrapherSupplies",
    equipment: { items: [{ key: "quarterstaff" }, { key: "calligraphers-supplies" }, { key: "book" }, { key: "parchment", qty: 8 }, { key: "robe" }], gp: 8 },
    goldAlternative: 50,
  },
  soldier: {
    key: "soldier",
    name: "Asker",
    nameEn: "Soldier",
    description: "Bir ordunun saflarında savaştın; disiplin ve savaşın acı gerçeğini öğrendin.",
    abilityOptions: ["str", "dex", "con"],
    originFeat: "savage-attacker",
    skills: ["athletics", "intimidation"],
    tool: "gamingSet",
    equipment: { items: [{ key: "spear" }, { key: "shortbow" }, { key: "arrows", qty: 20 }, { key: "gaming-set" }, { key: "healers-kit" }, { key: "quiver" }, { key: "travelers-clothes" }], gp: 14 },
    goldAlternative: 50,
  },
};

export interface FeatDef {
  key: string;
  name: string;
  nameEn: string;
  category: "origin" | "general" | "fighting-style" | "epic-boon";
  description: string;
  repeatable?: boolean;
}

export const FEATS: Record<string, FeatDef> = {
  alert: {
    key: "alert",
    name: "Tetikte",
    nameEn: "Alert",
    category: "origin",
    description: "İnisiyatif atışlarına yeterlilik bonusunu eklersin. İnisiyatif attıktan hemen sonra sonucunu istekli bir müttefikle takas edebilirsin.",
  },
  "magic-initiate": {
    key: "magic-initiate",
    name: "Büyüye Giriş",
    nameEn: "Magic Initiate",
    category: "origin",
    description: "Seçilen sınıfın (Rahip, Druid veya Büyücü) listesinden iki cantrip ve bir 1. seviye büyü öğrenirsin. 1. seviye büyüyü uzun dinlenme başına bir kez yuva harcamadan yapabilirsin.",
    repeatable: true,
  },
  "savage-attacker": {
    key: "savage-attacker",
    name: "Vahşi Saldırgan",
    nameEn: "Savage Attacker",
    category: "origin",
    description: "Turunda bir kez, bir silahla isabet ettiğinde hasar zarlarını iki kez atıp yüksek olanı kullanabilirsin.",
  },
  skilled: {
    key: "skilled",
    name: "Becerili",
    nameEn: "Skilled",
    category: "origin",
    description: "İstediğin üç beceri veya alet kombinasyonunda yeterlilik kazanırsın.",
    repeatable: true,
  },
  "ability-score-improvement": {
    key: "ability-score-improvement",
    name: "Yetenek Puanı Artışı",
    nameEn: "Ability Score Improvement",
    category: "general",
    description: "Bir yetenek puanını 2 veya iki yetenek puanını 1 artırırsın (en fazla 20).",
    repeatable: true,
  },
  grappler: {
    key: "grappler",
    name: "Güreşçi",
    nameEn: "Grappler",
    category: "general",
    description: "Güç veya Çeviklik +1. Kıskaçta tuttuğun yaratığa saldırılarda avantajlısın; saldırırken aynı anda kıskaca alabilirsin.",
  },
  archery: { key: "archery", name: "Okçuluk", nameEn: "Archery", category: "fighting-style", description: "Menzilli silahlarla yaptığın saldırı zarlarına +2." },
  defense: { key: "defense", name: "Savunma", nameEn: "Defense", category: "fighting-style", description: "Hafif, Orta veya Ağır zırh giyerken ZS'ye +1." },
  "great-weapon-fighting": { key: "great-weapon-fighting", name: "Büyük Silah Dövüşü", nameEn: "Great Weapon Fighting", category: "fighting-style", description: "İki elle tuttuğun yakın dövüş silahının hasar zarlarında 1 veya 2 gelen sonuçları 3 sayarsın." },
  "two-weapon-fighting": { key: "two-weapon-fighting", name: "İki Silah Dövüşü", nameEn: "Two-Weapon Fighting", category: "fighting-style", description: "Hafif silahla ek saldırı yaptığında yetenek değiştiricini hasara ekleyebilirsin." },
  "boon-of-combat-prowess": { key: "boon-of-combat-prowess", name: "Savaş Ustalığı Lütfu", nameEn: "Boon of Combat Prowess", category: "epic-boon", description: "Bir yetenek puanı +1 (en fazla 30). Turunda bir kez ıskaladığın saldırıyı isabete çevirebilirsin." },
};

export const ORIGIN_FEATS = Object.values(FEATS).filter((f) => f.category === "origin");
export const FIGHTING_STYLES = Object.values(FEATS).filter((f) => f.category === "fighting-style");
