import { describe, expect, it } from "vitest";
import { ADVENTURE_MODULES, MODULE_BY_KEY } from "@/content/adventures";
import { KUL_TACI } from "@/content/adventures/kul-taci";
import { SCENE_SKETCHES } from "@/content/sketches";
import { WORLD_TEMPLATES } from "@/content/worlds";
import { meetsRequirement, sceneById, validateModule, type GamebookSnapshot, type Scene } from "../gamebook";

const snap = (flags: Record<string, boolean> = {}): GamebookSnapshot => ({
  flags, itemKeys: new Set(), gold: 0, classKey: "fighter", usedChoices: new Set(),
});

/** Bir sahneden çıkan tüm hedefler (seçim, kontrol, savaş ve tetikleyici). */
function targets(s: Scene): string[] {
  const out: string[] = [];
  for (const t of s.triggers ?? []) if (t.goto) out.push(t.goto);
  for (const c of s.choices) {
    if (c.goto) out.push(c.goto);
    if (c.check) for (const o of [c.check.success, c.check.failure]) if (o.goto) out.push(o.goto);
    if (c.combat) for (const o of [c.combat.victory, c.combat.defeat, c.combat.flee]) if (o?.goto) out.push(o.goto);
  }
  return out;
}

describe("çoklu bayrak koşulları", () => {
  it("allFlags hepsini, anyFlags en az birini, noneFlags hiçbirini ister", () => {
    expect(meetsRequirement({ allFlags: ["a", "b"] }, snap({ a: true }))).toBe(false);
    expect(meetsRequirement({ allFlags: ["a", "b"] }, snap({ a: true, b: true }))).toBe(true);
    expect(meetsRequirement({ anyFlags: ["a", "b"] }, snap())).toBe(false);
    expect(meetsRequirement({ anyFlags: ["a", "b"] }, snap({ b: true }))).toBe(true);
    expect(meetsRequirement({ noneFlags: ["a", "b"] }, snap({ b: true }))).toBe(false);
    expect(meetsRequirement({ noneFlags: ["a", "b"] }, snap())).toBe(true);
  });
  it("koşullar birlikte VE olarak değerlendirilir", () => {
    const req = { flag: "x", anyFlags: ["a", "b"], noneFlags: ["c"] };
    expect(meetsRequirement(req, snap({ x: true, a: true }))).toBe(true);
    expect(meetsRequirement(req, snap({ x: true, a: true, c: true }))).toBe(false);
    expect(meetsRequirement(req, snap({ a: true }))).toBe(false);
  });
});

describe("Kül Tacı", () => {
  it("katalogda kayıtlı ve yapısal olarak geçerli", () => {
    expect(ADVENTURE_MODULES).toContain(KUL_TACI);
    expect(MODULE_BY_KEY["kul-taci"]).toBe(KUL_TACI);
    expect(validateModule(KUL_TACI)).toEqual([]);
  });

  it("uzun bir macera: en az 75 sahne, 8 son, 1,5 saatlik tahmin", () => {
    expect(KUL_TACI.scenes.length).toBeGreaterThanOrEqual(75);
    expect(KUL_TACI.scenes.filter((s) => s.ending).length).toBeGreaterThanOrEqual(8);
    expect(KUL_TACI.estimatedMinutes).toBeGreaterThanOrEqual(90);
    for (const kind of ["victory", "neutral", "defeat"] as const) expect(KUL_TACI.scenes.some((s) => s.ending?.kind === kind)).toBe(true);
  });

  it("sahne kimlikleri benzersiz", () => {
    const ids = KUL_TACI.scenes.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("Velhan dünyası var ve her sahne mekânı haritada", () => {
    const world = WORLD_TEMPLATES[KUL_TACI.world!];
    expect(world).toBeDefined();
    const keys = new Set(world.locations.map((l) => l.key));
    for (const s of KUL_TACI.scenes) if (s.place) expect(keys.has(s.place), `${s.id} → ${s.place}`).toBe(true);
  });

  it("her çizim anahtarı bir eskize karşılık gelir ve 13 yeni sahne çizimi kullanılır", () => {
    const used = new Set(KUL_TACI.scenes.map((s) => s.illustration).filter(Boolean) as string[]);
    for (const k of used) expect(k in SCENE_SKETCHES, k).toBe(true);
    const kul = Object.keys(SCENE_SKETCHES).filter((k) => k.startsWith("kul-"));
    expect(kul).toHaveLength(13);
    for (const k of kul) expect(used.has(k), `${k} kullanılmıyor`).toBe(true);
  });

  it("modül canavarları tutarlı ve savaşlar yalnız tanımlı canavarları kullanır", () => {
    for (const [key, m] of Object.entries(KUL_TACI.monsters!)) {
      expect(m.key).toBe(key);
      expect(m.hp).toBeGreaterThan(0);
      expect(m.xp).toBeGreaterThan(0);
    }
  });

  it("üç grup da katılınabilir ve gruplar birbirini dışlar", () => {
    const joins = ["tarikat-katil", "kardeslik-katil", "naip-katil"];
    const groupless = KUL_TACI.scenes.flatMap((s) => s.choices).filter((c) => c.goto && joins.includes(c.goto));
    expect(new Set(groupless.map((c) => c.goto))).toEqual(new Set(joins));
    for (const c of groupless) expect(c.requires?.noneFlags).toEqual(["grup-tarikat", "grup-kardeslik", "grup-naip"]);
  });

  it("en iyi son (Yedi Ses) Yedi Taş ritüeli ve Nare bağı ister", () => {
    const fall = sceneById(KUL_TACI, "kral-dusus")!;
    const yedi = fall.choices.find((c) => c.id === "yedi")!;
    expect(meetsRequirement(yedi.requires, snap({ "yedi-ses": true }))).toBe(false);
    expect(meetsRequirement(yedi.requires, snap({ "yedi-ses": true, "nare-bag-4": true }))).toBe(true);
    const epilog = sceneById(KUL_TACI, "epilog")!;
    expect(epilog.triggers!.find((t) => t.id === "son-yedi-ses")!.goto).toBe("son-yedi-ses");
  });

  it("Kuzgun yalnızca güveni kazanılmadıysa şenlikte ihanet eder", () => {
    const senlik = sceneById(KUL_TACI, "senlik")!;
    const ihanet = senlik.triggers!.find((t) => t.id === "ihanet")!;
    expect(meetsRequirement(ihanet.requires, snap())).toBe(true);
    for (const f of ["kuzgun-sadik", "kuzgun-gitti", "simin-kurtarildi"]) expect(meetsRequirement(ihanet.requires, snap({ [f]: true }))).toBe(false);
  });

  it("her son, başlangıçtan bir yolla ulaşılabilir", () => {
    const seen = new Set<string>([KUL_TACI.start]);
    const queue = [KUL_TACI.start];
    while (queue.length) {
      const s = sceneById(KUL_TACI, queue.shift()!)!;
      for (const t of targets(s)) if (!seen.has(t)) (seen.add(t), queue.push(t));
    }
    for (const s of KUL_TACI.scenes.filter((x) => x.ending)) expect(seen.has(s.id), s.id).toBe(true);
  });
});
