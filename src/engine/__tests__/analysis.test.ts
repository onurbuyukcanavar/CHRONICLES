import { describe, expect, it } from "vitest";
import { ADVENTURE_MODULES } from "@/content/adventures";
import { MONSTER_BY_KEY } from "../encounter";
import { analyzeModule } from "../analysis";
import { validateModule, type AdventureModule, type Scene } from "../gamebook";

const sc = (id: string, over: Partial<Scene> = {}): Scene => ({ id, title: id.toUpperCase(), location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [], ...over });
const mod = (scenes: Scene[], over: Partial<AdventureModule> = {}): AdventureModule => ({ key: "t", title: "T", summary: "", levelRange: [1, 1], estimatedMinutes: 1, start: scenes[0].id, scenes, ...over });
const has = (r: ReturnType<typeof analyzeModule>, sev: string, cat: string, re: RegExp) => r.items.some((i) => i.severity === sev && i.category === cat && re.test(i.message));

describe("macera doğrulama raporu", () => {
  it("hazır maceralar oynanabilir ve hatasız", () => {
    for (const m of ADVENTURE_MODULES) {
      const r = analyzeModule(m, { recommendedLevel: m.levelRange[0] });
      expect(r.playable, m.key).toBe(true);
      expect(r.counts.error, m.key).toBe(0);
      expect(r.stats.reachableEndings).toBeGreaterThanOrEqual(2);
    }
  });

  it("kopuk sahneyi hata olarak raporlar ve oynanamaz der", () => {
    const r = analyzeModule(mod([sc("a", { choices: [{ id: "g", label: "Git", goto: "b" }] }), sc("b", { ending: { kind: "victory", title: "Son" } }), sc("yalniz", { ending: { kind: "defeat", title: "x" } })]), { recommendedLevel: 1, sceneNames: { yalniz: "Unutulmuş Oda" } });
    expect(r.playable).toBe(false);
    expect(r.items[0].severity).toBe("error");
    expect(r.stats).toMatchObject({ scenes: 3, endings: 2, reachableEndings: 1 });
  });

  it("sona çıkmayan kapalı döngüyü ve tek sonu bildirir", () => {
    const r = analyzeModule(mod([
      sc("a", { choices: [{ id: "x", label: "Sol", goto: "b" }, { id: "y", label: "Sağ", goto: "son" }] }),
      sc("b", { choices: [{ id: "z", label: "Geri", goto: "c" }] }),
      sc("c", { choices: [{ id: "w", label: "Tekrar", goto: "b" }] }),
      sc("son", { ending: { kind: "victory", title: "Son" } }),
    ]), { recommendedLevel: 1, sceneNames: { b: "Labirent" } });
    expect(has(r, "warning", "structure", /Labirent.*hiçbir sona/)).toBe(true);
    expect(has(r, "info", "endings", /tek bir sonu/)).toBe(true);
  });

  it("hiç kurulmayan bayrağı ve aynı bayrağı hem isteyen hem istemeyen koşulu yakalar", () => {
    const r = analyzeModule(mod([
      sc("a", { choices: [
        { id: "kapi", label: "Gizli kapı", goto: "son", requires: { flag: "anahtar-bulundu" } },
        { id: "imkansiz", label: "İmkânsız", goto: "son", requires: { flag: "q", notFlag: "q" } },
        { id: "yol", label: "Yürü", goto: "son" },
      ] }),
      sc("son", { ending: { kind: "victory", title: "Son" } }),
    ]), { recommendedLevel: 1 });
    expect(has(r, "warning", "triggers", /anahtar-bulundu/)).toBe(true);
    expect(has(r, "error", "contradictions", /hem olmasını hem olmamasını/)).toBe(true);
  });

  it("aynı anda tamamlanan ve başarısız olan görevi, ulaşılamayan görev ve mantıksız ödülleri bildirir", () => {
    const r = analyzeModule(mod([
      sc("a", { choices: [{ id: "g", label: "Bitir", goto: "son", effects: [{ type: "quest", quest: "q1", status: "completed" }, { type: "quest", quest: "q1", status: "failed" }, { type: "gold", amount: 5000 }] }] }),
      sc("son", { ending: { kind: "victory", title: "Son" } }),
    ], { quests: { q1: { name: "Kayıp Kuzu", xp: 50, objectives: {} }, q2: { name: "Unutulan İş", xp: 5000, objectives: { o1: "Bul" } } } }), { recommendedLevel: 1 });
    expect(has(r, "error", "contradictions", /Kayıp Kuzu/)).toBe(true);
    expect(has(r, "warning", "quests", /Unutulan İş.*başlatılmıyor/)).toBe(true);
    expect(has(r, "warning", "rewards", /5000 altın/)).toBe(true);
    expect(has(r, "warning", "rewards", /Unutulan İş.*çok yüksek/)).toBe(true);
  });

  it("seviye dengesizliği: ölümcül karşılaşma ve çok yüksek KS", () => {
    const r = analyzeModule(mod([
      sc("a", { choices: [
        { id: "savas", label: "Sürüye saldır", combat: { monsters: [{ key: "wolf", count: 6 }], victory: { goto: "son" } } },
        { id: "tirman", label: "Uçuruma tırman", once: true, check: { kind: "check", skill: "athletics", dc: 28, success: { goto: "son" }, failure: { text: "Düştün" } } },
        { id: "yol", label: "Yürü", goto: "son" },
      ] }),
      sc("son", { ending: { kind: "victory", title: "Son" } }),
    ]), { recommendedLevel: 1 });
    expect(has(r, "warning", "balance", /Sürüye saldır.*Ölümcül/)).toBe(true);
    expect(has(r, "warning", "balance", /KS 28/)).toBe(true);
    expect(has(r, "info", "balance", /kaçış ya da yenilgi/)).toBe(true);
  });

  it("eksik NPC referansı ve sahnesiz NPC", () => {
    const r = analyzeModule(mod([
      sc("a", { choices: [{ id: "g", label: "Konuş", goto: "son", effects: [{ type: "attitude", npc: "n1", delta: 10 }] }] }),
      sc("son", { ending: { kind: "victory", title: "Son" } }),
    ], { npcs: { n1: { name: "Bilge Ayla" }, n2: { name: "Sessiz Orhan" } } }), { recommendedLevel: 1, unplacedNpcs: ["n2"] });
    expect(has(r, "info", "npcs", /Bilge Ayla.*hiçbir sahnede/)).toBe(true);
    expect(has(r, "info", "npcs", /Sessiz Orhan.*yerleştirilmemiş/)).toBe(true);
  });
});

describe("kodeks etkisi ve homebrew canavar doğrulaması", () => {
  const base = () => mod([sc("a", { choices: [{ id: "g", label: "Git", goto: "b" }] }), sc("b", { ending: { kind: "victory", title: "Son" } })]);
  it("geçerli canavar/kayıt referanslarını kabul eder, bilinmeyenleri yakalar", () => {
    const m = base();
    m.codex = { e1: { name: "Kara Kule" } };
    m.scenes[0].onEnter = [{ type: "codex", ref: "monster:wolf", level: "heard" }, { type: "codex", ref: "entry:e1", level: "partial" }];
    expect(validateModule(m)).toEqual([]);
    m.scenes[0].onEnter.push({ type: "codex", ref: "entry:yok", level: "heard" }, { type: "codex", ref: "monster:ejderha", level: "heard" });
    const errs = validateModule(m).join("\n");
    expect(errs).toContain("bilinmeyen ansiklopedi kaydı");
    expect(errs).toMatch(/ejderha/);
  });
  it("modüle gömülü homebrew canavarla savaş geçerli", () => {
    const m = base();
    const hb = { ...MONSTER_BY_KEY.wolf, key: "hb-0123456789ab", name: "Gölge Kurt", homebrew: true };
    m.scenes[0].choices.push({ id: "s", label: "Savaş", combat: { monsters: [{ key: hb.key, count: 1 }], victory: { goto: "b" } } });
    expect(validateModule(m).join()).toContain("bilinmeyen canavar");
    m.monsters = { [hb.key]: hb };
    expect(validateModule(m)).toEqual([]);
  });
});
