// Bestiary başlangıç seti — SRD 5.2 canavarları (CC-BY-4.0), Türkçe uyarlama.
export interface MonsterDef {
  key: string; name: string; nameEn: string; type: string; size: string; alignment: string;
  ac: number; hp: number; hitDice: string; speed: Record<string, number>;
  str: number; dex: number; con: number; int: number; wis: number; cha: number;
  /** Kurtarma bonusları (yalnızca yeterli olanlar); yoksa yetenek değiştiricisi kullanılır. */
  savingThrows?: Partial<Record<"str" | "dex" | "con" | "int" | "wis" | "cha", number>>;
  skills?: Record<string, number>; vulnerabilities?: string[]; resistances?: string[]; immunities?: string[]; conditionImmunities?: string[];
  senses: string; languages: string; cr: number; xp: number;
  traits?: { name: string; description: string }[];
  actions: { name: string; description: string; attack?: { bonus: number; damage: string; damageType: string; reach?: string; range?: string } }[];
  bonusActions?: { name: string; description: string }[];
  reactions?: { name: string; description: string }[];
  legendaryActions?: { name: string; description: string }[];
  description: string; habitat: string; behavior: string;
  lore?: string;
  /** true: kullanıcının kendi (homebrew) canavarı */
  homebrew?: boolean;
}

export const MONSTERS: MonsterDef[] = [
  {
    key: "goblin-warrior", name: "Goblin Savaşçı", nameEn: "Goblin Warrior", type: "Peri (Goblinoid)", size: "Small", alignment: "Kaotik Tarafsız",
    ac: 15, hp: 10, hitDice: "3d6", speed: { walk: 30 }, str: 8, dex: 15, con: 10, int: 10, wis: 8, cha: 8,
    skills: { stealth: 6 }, senses: "Karanlık görüş 60 ft, Pasif Algı 9", languages: "Ortak, Goblince", cr: 0.25, xp: 50,
    actions: [
      { name: "Pala", description: "Yakın Silah Saldırısı: +4, erim 5 ft. İsabet: 5 (1d6 + 2) Kesici hasar ve bir sonraki turunun başına kadar ona yapılan saldırılarda avantaj.", attack: { bonus: 4, damage: "1d6+2", damageType: "slashing", reach: "5 ft" } },
      { name: "Kısa Yay", description: "Menzilli Silah Saldırısı: +4, menzil 80/320 ft. İsabet: 5 (1d6 + 2) Delici hasar.", attack: { bonus: 4, damage: "1d6+2", damageType: "piercing", range: "80/320 ft" } },
    ],
    bonusActions: [{ name: "Çevik Kaçış", description: "Geri Çekilme veya Saklanma eylemi yapar." }],
    description: "Kalabalık sürüler hâlinde saldıran, kurnaz ve acımasız küçük yaratıklar.", habitat: "Mağaralar, harabeler, ormanlar", behavior: "Sayıca üstün olduklarında saldırır, kaybettiklerinde kaçarlar.",
  },
  {
    key: "wolf", name: "Kurt", nameEn: "Wolf", type: "Canavar", size: "Medium", alignment: "Tarafsız",
    ac: 12, hp: 11, hitDice: "2d8+2", speed: { walk: 40 }, str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6,
    skills: { perception: 5, stealth: 4 }, senses: "Karanlık görüş 60 ft, Pasif Algı 15", languages: "—", cr: 0.25, xp: 50,
    traits: [{ name: "Sürü Taktikleri", description: "Müttefiki hedefin 5 ft yakınındaysa saldırılarında avantajlıdır." }],
    actions: [{ name: "Isırma", description: "Yakın Silah Saldırısı: +4, erim 5 ft. İsabet: 5 (1d6 + 2) Delici hasar; hedef Orta veya daha küçükse Yere Serilir.", attack: { bonus: 4, damage: "1d6+2", damageType: "piercing", reach: "5 ft" } }],
    description: "Sürü hâlinde avlanan, sabırlı ve zeki yırtıcılar.", habitat: "Ormanlar, tepeler, tundra", behavior: "Zayıf veya yalnız avı seçer, kuşatarak saldırır.",
  },
  {
    key: "skeleton", name: "İskelet", nameEn: "Skeleton", type: "Ölümsüz", size: "Medium", alignment: "Kanunlu Kötü",
    ac: 14, hp: 13, hitDice: "2d8+4", speed: { walk: 30 }, str: 10, dex: 16, con: 15, int: 6, wis: 8, cha: 5,
    vulnerabilities: ["bludgeoning"], immunities: ["poison"], conditionImmunities: ["exhaustion", "poisoned"],
    senses: "Karanlık görüş 60 ft, Pasif Algı 9", languages: "Yaşarken bildiği dilleri anlar ama konuşamaz", cr: 0.25, xp: 50,
    actions: [
      { name: "Kısa Kılıç", description: "Yakın Silah Saldırısı: +5, erim 5 ft. İsabet: 6 (1d6 + 3) Delici hasar.", attack: { bonus: 5, damage: "1d6+3", damageType: "piercing", reach: "5 ft" } },
      { name: "Kısa Yay", description: "Menzilli Silah Saldırısı: +5, menzil 80/320 ft. İsabet: 6 (1d6 + 3) Delici hasar.", attack: { bonus: 5, damage: "1d6+3", damageType: "piercing", range: "80/320 ft" } },
    ],
    description: "Karanlık büyüyle canlandırılmış kemik yığınları; efendilerinin emirlerine körü körüne uyarlar.", habitat: "Mezarlıklar, kriptler, harabeler", behavior: "Korku ve acı hissetmez; yok edilene dek savaşır.",
  },
  {
    key: "zombie", name: "Zombi", nameEn: "Zombie", type: "Ölümsüz", size: "Medium", alignment: "Tarafsız Kötü",
    ac: 8, hp: 15, hitDice: "2d8+6", speed: { walk: 20 }, str: 13, dex: 6, con: 16, int: 3, wis: 6, cha: 5,
    immunities: ["poison"], conditionImmunities: ["exhaustion", "poisoned"],
    senses: "Karanlık görüş 60 ft, Pasif Algı 8", languages: "Yaşarken bildiği dilleri anlar ama konuşamaz", cr: 0.25, xp: 50,
    traits: [{ name: "Ölümsüz Direnci", description: "Hasar onu 0 CP'ye düşürdüğünde, hasar Işıltı veya kritik değilse Dayanıklılık kurtarması (KS 5 + alınan hasar) yapar; başarıda 1 CP'ye düşer." }],
    actions: [{ name: "Vuruş", description: "Yakın Silah Saldırısı: +3, erim 5 ft. İsabet: 5 (1d8 + 1) Ezici hasar.", attack: { bonus: 3, damage: "1d8+1", damageType: "bludgeoning", reach: "5 ft" } }],
    description: "Çürüyen etten, yavaş ama yılmaz ölümsüzler.", habitat: "Mezarlıklar, bataklıklar, lanetli köyler", behavior: "En yakın canlıya yönelir; strateji bilmez.",
  },
  {
    key: "bandit", name: "Haydut", nameEn: "Bandit", type: "İnsansı", size: "Medium", alignment: "Tarafsız",
    ac: 12, hp: 11, hitDice: "2d8+2", speed: { walk: 30 }, str: 11, dex: 12, con: 12, int: 10, wis: 10, cha: 10,
    senses: "Pasif Algı 10", languages: "Ortak ve bir başka dil", cr: 0.125, xp: 25,
    actions: [
      { name: "Pala", description: "Yakın Silah Saldırısı: +3, erim 5 ft. İsabet: 4 (1d6 + 1) Kesici hasar.", attack: { bonus: 3, damage: "1d6+1", damageType: "slashing", reach: "5 ft" } },
      { name: "Hafif Arbalet", description: "Menzilli Silah Saldırısı: +3, menzil 80/320 ft. İsabet: 5 (1d8 + 1) Delici hasar.", attack: { bonus: 3, damage: "1d8+1", damageType: "piercing", range: "80/320 ft" } },
    ],
    description: "Yolları kesen, kervanları soyan kanun kaçakları.", habitat: "Yollar, ormanlar, terk edilmiş kaleler", behavior: "Kolay hedefleri seçer; ciddi direnişle karşılaşınca pazarlık eder veya kaçar.",
  },
];
