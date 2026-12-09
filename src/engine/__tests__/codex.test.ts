import { describe, expect, it } from "vitest";
import { MONSTERS } from "@/content/srd/monsters";
import { MONSTER_BY_KEY } from "../encounter";
import {
  CODEX_LEVELS, codexRank, ENCYCLOPEDIA_CATEGORY_KEYS, isCodexLevel, mergeLevels, parseCodexRef, playerEntryView, playerMonsterView, raiseLevel, validateMonsterDef,
} from "../codex";

const wolf = MONSTER_BY_KEY.wolf;

describe("kodeks bilgi düzeyleri", () => {
  it("sıralama ve tip denetimi", () => {
    expect(CODEX_LEVELS.map(codexRank)).toEqual([0, 1, 2, 3]);
    expect(isCodexLevel("partial")).toBe(true);
    expect(isCodexLevel("secret")).toBe(false);
  });
  it("bilgi yalnızca yükselir", () => {
    expect(raiseLevel("partial", "heard")).toBe("partial");
    expect(raiseLevel("heard", "discovered")).toBe("discovered");
    expect(raiseLevel(null, "heard")).toBe("heard");
  });
  it("birden çok oturumun bilgisini en yükseğe birleştirir", () => {
    expect(mergeLevels(["heard", null, "discovered", "partial"])).toBe("discovered");
    expect(mergeLevels([])).toBe("unknown");
    expect(mergeLevels(["bozuk"])).toBe("unknown");
  });
  it("kodeks referansını ayrıştırır", () => {
    expect(parseCodexRef("monster:wolf")).toEqual({ type: "monster", id: "wolf" });
    expect(parseCodexRef("entry:abc123")).toEqual({ type: "entry", id: "abc123" });
    expect(parseCodexRef("npc:x")).toBeNull();
  });
});

describe("oyuncu görünümleri — gizli bilgi sızmaz", () => {
  it("bilinmeyen canavar hiç dönmez", () => {
    expect(playerMonsterView(wolf, "unknown")).toBeNull();
  });
  it("duyulmuş: yalnızca temel bilgi, istatistik yok", () => {
    const v = playerMonsterView(wolf, "heard")!;
    expect(v.level).toBe("heard");
    expect(v).not.toHaveProperty("ac");
    expect(v).not.toHaveProperty("actions");
    expect(JSON.stringify(v)).not.toContain("Isırma");
  });
  it("kısmen biliniyor: ZS/CP/MO açık ama eylemler kapalı", () => {
    const v = playerMonsterView(wolf, "partial")!;
    expect(v).toMatchObject({ level: "partial", ac: 12, hp: 11, cr: 0.25 });
    expect(JSON.stringify(v)).not.toContain("Isırma");
  });
  it("keşfedilmiş: tam tanım", () => {
    const v = playerMonsterView(wolf, "discovered")!;
    expect(v.level === "discovered" && v.def.actions[0].name).toBe("Isırma");
  });
  it("ansiklopedi: DM sırrı hiçbir düzeyde dönmez; içerik düzeye göre açılır", () => {
    const e = { id: "e1", category: "city", title: "Kara Liman", summary: "Bir liman", content: "İçerik", deepContent: "Derin", secretContent: "GİZLİ" };
    expect(playerEntryView(e, "unknown")).toBeNull();
    const heard = playerEntryView(e, "heard")!;
    expect(heard).toMatchObject({ summary: "Bir liman", content: null, deepContent: null });
    expect(playerEntryView(e, "partial")).toMatchObject({ content: "İçerik", deepContent: null });
    expect(playerEntryView(e, "discovered")).toMatchObject({ content: "İçerik", deepContent: "Derin" });
    for (const l of ["heard", "partial", "discovered"] as const) expect(JSON.stringify(playerEntryView(e, l))).not.toContain("GİZLİ");
  });
  it("12 ansiklopedi kategorisi", () => {
    expect(ENCYCLOPEDIA_CATEGORY_KEYS).toHaveLength(12);
  });
});

describe("validateMonsterDef", () => {
  it("tüm SRD canavarları geçerli", () => {
    for (const m of MONSTERS) expect(validateMonsterDef(m), m.key).toEqual([]);
  });
  it("MO/XP uyumsuzluğunu, geçersiz zar ve saldırısız eylem listesini yakalar", () => {
    expect(validateMonsterDef({ ...wolf, xp: 999 }).join(" ")).toMatch(/XP/);
    expect(validateMonsterDef({ ...wolf, actions: [{ name: "Isırma", description: "x", attack: { bonus: 4, damage: "1d7", damageType: "piercing" } }] }).length).toBeGreaterThan(0);
    expect(validateMonsterDef({ ...wolf, actions: [{ name: "Uluma", description: "Korkutucu bir uluma." }] }).length).toBeGreaterThan(0);
    expect(validateMonsterDef({ ...wolf, str: 0 }).length).toBeGreaterThan(0);
    expect(validateMonsterDef({ ...wolf, resistances: ["laser"] }).length).toBeGreaterThan(0);
  });
});
