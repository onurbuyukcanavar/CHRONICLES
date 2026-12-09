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
