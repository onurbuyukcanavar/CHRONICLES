export interface NavItem {
  href: string;
  label: string;
  en: string;
  icon: string;
  group: "play" | "create" | "codex" | "system";
  /** Bu modülün geliştirildiği aşama — henüz hazır değilse yol haritası sayfası gösterilir */
  phase: number;
}

export const NAV: NavItem[] = [
  { href: "/dashboard", label: "Karargâh", en: "Dashboard", icon: "LayoutDashboard", group: "play", phase: 0 },
  { href: "/adventure", label: "Solo Macera", en: "Solo Adventurer", icon: "Swords", group: "play", phase: 2 },
  { href: "/characters", label: "Karakterler", en: "Character Library", icon: "Users", group: "play", phase: 1 },
  { href: "/journal", label: "Günlük", en: "Journal", icon: "NotebookPen", group: "play", phase: 2 },
  { href: "/dice", label: "Zar Masası", en: "Dice Tray", icon: "Dices", group: "play", phase: 1 },
  { href: "/worlds", label: "Dünyalar", en: "World Library", icon: "Globe", group: "create", phase: 3 },
  { href: "/studio", label: "DM Stüdyosu", en: "Dungeon Master Studio", icon: "Castle", group: "create", phase: 4 },
  { href: "/workshop", label: "Macera Atölyesi", en: "Adventure Workshop", icon: "Hammer", group: "create", phase: 5 },
  { href: "/bestiary", label: "Bestiary", en: "Bestiary", icon: "Skull", group: "codex", phase: 1 },
  { href: "/encyclopedia", label: "Ansiklopedi", en: "World Encyclopedia", icon: "BookOpen", group: "codex", phase: 5 },
  { href: "/spells", label: "Büyü Kitabı", en: "Spellbook", icon: "Sparkles", group: "codex", phase: 1 },
  { href: "/items", label: "Eşya Kataloğu", en: "Item Compendium", icon: "Gem", group: "codex", phase: 1 },
  { href: "/settings", label: "Ayarlar", en: "Settings", icon: "Settings", group: "system", phase: 0 },
];

export const NAV_GROUPS: Record<NavItem["group"], string> = {
  play: "Oyun",
  create: "Yaratım",
  codex: "Kodeks",
  system: "Sistem",
};
