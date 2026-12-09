import { describe, expect, it } from "vitest";
import { ADVENTURE_MODULES } from "@/content/adventures";
import {
  availableChoices, choiceRef, meetsRequirement, sceneById, validateModule,
  type AdventureModule, type GamebookSnapshot,
} from "../gamebook";

const snap = (over: Partial<GamebookSnapshot> = {}): GamebookSnapshot => ({
  flags: {}, itemKeys: new Set(), gold: 0, classKey: "fighter", usedChoices: new Set(), ...over,
});

describe("hazır macera modülleri", () => {
  for (const mod of ADVENTURE_MODULES) {
    it(`${mod.key}: yapısal olarak geçerli (kırık bağlantı, çıkmaz, geçersiz SRD anahtarı yok)`, () => {
      expect(validateModule(mod)).toEqual([]);
    });
    it(`${mod.key}: en az bir zafer ve bir yenilgi sonu var`, () => {
      expect(mod.scenes.some((s) => s.ending?.kind === "victory")).toBe(true);
      expect(mod.scenes.some((s) => s.ending?.kind === "defeat")).toBe(true);
    });
  }
});

describe("meetsRequirement", () => {
  it("bayrak, bayrak-yok, eşya, altın ve sınıf koşullarını uygular", () => {
    expect(meetsRequirement(undefined, snap())).toBe(true);
    expect(meetsRequirement({ flag: "a" }, snap())).toBe(false);
    expect(meetsRequirement({ flag: "a" }, snap({ flags: { a: true } }))).toBe(true);
    expect(meetsRequirement({ notFlag: "a" }, snap({ flags: { a: true } }))).toBe(false);
    expect(meetsRequirement({ item: "rope" }, snap({ itemKeys: new Set(["rope"]) }))).toBe(true);
    expect(meetsRequirement({ minGold: 10 }, snap({ gold: 9 }))).toBe(false);
    expect(meetsRequirement({ classes: ["wizard"] }, snap())).toBe(false);
    expect(meetsRequirement({ classes: ["wizard", "fighter"] }, snap())).toBe(true);
  });
});

describe("availableChoices", () => {
  it("koşulu sağlanmayan ve bir kez kullanılmış seçimleri gizler", () => {
    const mod = ADVENTURE_MODULES[0];
    const meyhane = sceneById(mod, "meyhane")!;
    const ids = (s: GamebookSnapshot) => availableChoices(meyhane, s).map((c) => c.id);
    expect(ids(snap())).not.toContain("iksir");
    expect(ids(snap({ gold: 60 }))).toContain("iksir");
    expect(ids(snap({ gold: 60, usedChoices: new Set([choiceRef("meyhane", "iksir")]) }))).not.toContain("iksir");
  });
});

describe("validateModule", () => {
  const base = (): AdventureModule => ({
    key: "t", title: "T", summary: "", levelRange: [1, 1], estimatedMinutes: 1, start: "a",
    scenes: [
      { id: "a", title: "A", location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [{ id: "git", label: "Git", goto: "b" }] },
      { id: "b", title: "B", location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [], ending: { kind: "victory", title: "Son" } },
    ],
  });

  it("geçerli küçük modülü kabul eder", () => {
    expect(validateModule(base())).toEqual([]);
  });

  it("kırık bağlantıyı, ulaşılamayan sahneyi ve geçersiz anahtarları yakalar", () => {
    const m = base();
    m.scenes[0].choices.push({ id: "x", label: "X", goto: "yok" });
    m.scenes.push({ id: "c", title: "C", location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [], ending: { kind: "defeat", title: "" } });
    m.scenes[0].choices.push({ id: "s", label: "S", combat: { monsters: [{ key: "dragon", count: 1 }], victory: { goto: "b" } } });
    m.scenes[0].choices.push({ id: "i", label: "I", once: true, effects: [{ type: "item", key: "vorpal-sword" }] });
    const errs = validateModule(m).join("\n");
    expect(errs).toContain("kırık bağlantı → yok");
    expect(errs).toContain("Ulaşılamayan sahne: c");
    expect(errs).toContain("bilinmeyen canavar dragon");
    expect(errs).toContain('bilinmeyen eşya "vorpal-sword"');
  });

  it("oyuncuyu kilitleyebilecek sahneleri reddeder", () => {
    const m = base();
    m.scenes[0].choices = [{ id: "git", label: "Git", goto: "b", requires: { flag: "x" } }];
    expect(validateModule(m).join()).toContain("koşulsuz bir çıkış seçimi yok");
    const m2 = base();
    m2.scenes[0].choices.push({ id: "k", label: "K", check: { kind: "check", skill: "stealth", dc: 10, success: { goto: "b" }, failure: {} } });
    expect(validateModule(m2).join()).toContain('"once" olmalı');
    const m3 = base();
    m3.scenes[0].choices.push({ id: "para", label: "P", effects: [{ type: "gold", amount: 5 }] });
    expect(validateModule(m3).join()).toContain('"once" olmalı');
  });
});

describe("dünya ve atmosfer doğrulaması", () => {
  const base = (): AdventureModule => ({
    key: "t", title: "T", summary: "", levelRange: [1, 1], estimatedMinutes: 1, start: "a", world: "karacam-vadisi",
    scenes: [
      { id: "a", title: "A", location: "", place: "karacam-koyu", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [{ id: "git", label: "Git", goto: "b" }] },
      { id: "b", title: "B", location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [], ending: { kind: "victory", title: "Son" } },
    ],
  });

  it("geçerli mekân ve açma etkilerini kabul eder", () => {
    const m = base();
    m.scenes[0].onEnter = [{ type: "reveal", location: "degirmen", level: "discovered" }];
    m.scenes[0].weather = "rain";
    m.scenes[0].sound = "tavern";
    expect(validateModule(m)).toEqual([]);
  });

  it("bilinmeyen mekânı, dünyasız açma etkisini, ses profilini ve hava durumunu yakalar", () => {
    const m = base();
    m.scenes[0].place = "atlantis";
    m.scenes[0].onEnter = [{ type: "reveal", location: "yok-boyle-yer", level: "known" }];
    m.scenes[0].sound = "disko";
    (m.scenes[0] as { weather?: string }).weather = "asit yağmuru";
    const errs = validateModule(m).join("\n");
    expect(errs).toContain('bilinmeyen mekân "atlantis"');
    expect(errs).toContain('bilinmeyen mekân "yok-boyle-yer"');
    expect(errs).toContain('bilinmeyen ses profili "disko"');
    expect(errs).toContain("bilinmeyen hava");

    const noWorld = base();
    delete noWorld.world;
    noWorld.scenes[0].place = undefined;
    noWorld.scenes[0].onEnter = [{ type: "reveal", location: "degirmen", level: "known" }];
    expect(validateModule(noWorld).join()).toContain("dünyası olmayan modülde mekân açılamaz");
  });

  it("hazır macera sahnelerinin hepsi bir harita mekânına bağlı", () => {
    for (const mod of ADVENTURE_MODULES.filter((x) => x.world)) for (const s of mod.scenes) expect(s.place, `${mod.key}/${s.id}`).toBeTruthy();
  });
});

describe("koşullu olaylar, görevler ve NPC tutumu", async () => {
  const { dueTriggers, triggerRef } = await import("../gamebook");
  const mod = (): AdventureModule => ({
    key: "k", title: "K", summary: "", levelRange: [1, 1], estimatedMinutes: 1, start: "a",
    quests: { q1: { name: "Mektup", xp: 50, objectives: { o1: "Mektubu bul" } } },
    npcs: { n1: { name: "Hancı" } },
    scenes: [
      {
        id: "a", title: "A", location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "",
        triggers: [{ id: "t1", requires: { flag: "mektup" }, text: "Mektup titriyor.", goto: "e" }],
        choices: [{ id: "git", label: "Git", goto: "b", effects: [{ type: "quest", quest: "q1", status: "active" }, { type: "attitude", npc: "n1", delta: 10 }] }],
      },
      { id: "b", title: "B", location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [{ id: "son", label: "Bitir", goto: "e", requires: { quest: { id: "q1", status: "active" } } }, { id: "geri", label: "Dön", goto: "a" }] },
      { id: "e", title: "E", location: "", mood: "calm", lighting: "bright", timeOfDay: "noon", text: "", choices: [], ending: { kind: "victory", title: "Son" } },
    ],
  });

  it("geçerli görev/NPC referanslarını ve tetikleyici bağlantısını kabul eder", () => {
    expect(validateModule(mod())).toEqual([]);
  });

  it("bilinmeyen görev, hedef ve NPC'yi; kırık tetikleyiciyi yakalar", () => {
    const m = mod();
    m.scenes[0].choices[0].effects = [{ type: "quest", quest: "yok", status: "completed" }, { type: "objective", quest: "q1", objective: "o9" }, { type: "attitude", npc: "n9", delta: 500 }];
    m.scenes[0].triggers = [{ id: "t1", goto: "a" }, { id: "t1", goto: "zz" }];
    const errs = validateModule(m).join("\n");
    expect(errs).toContain("bilinmeyen görev");
    expect(errs).toContain("bilinmeyen görev hedefi");
    expect(errs).toContain("bilinmeyen NPC");
    expect(errs).toContain("-100..100");
    expect(errs).toContain("aynı sahneye yönlendiremez");
    expect(errs).toContain("yinelenen olay kimliği");
    expect(errs).toContain("kırık bağlantı → zz");
  });

  it("tetikleyici koşul sağlanınca bir kez tetiklenir; görev koşulu durumla eşleşir", () => {
    const scene = mod().scenes[0];
    expect(dueTriggers(scene, snap())).toEqual([]);
    expect(dueTriggers(scene, snap({ flags: { mektup: true } })).map((t) => t.id)).toEqual(["t1"]);
    expect(dueTriggers(scene, snap({ flags: { mektup: true }, usedChoices: new Set([triggerRef("a", "t1")]) }))).toEqual([]);
    const b = mod().scenes[1];
    expect(availableChoices(b, snap()).map((c) => c.id)).toEqual(["geri"]);
    expect(availableChoices(b, snap({ quests: { q1: "active" } })).map((c) => c.id)).toEqual(["son", "geri"]);
  });
});
