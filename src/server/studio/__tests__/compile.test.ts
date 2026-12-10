import { describe, expect, it } from "vitest";
import { validateModule } from "@/engine/gamebook";
import { compileCampaign, objectFoundFlag, type LoadedCampaign } from "../compile-core";

// Veritabanı kaydı biçiminde küçük bir kampanya (yalnızca derleyicinin okuduğu alanlar)
const scene = (id: string, over: Record<string, unknown> = {}) => ({
  id, campaignId: "c1", locationId: null, name: id.toUpperCase(), description: `${id} metni`, isStart: false,
  environmentType: null, timeOfDay: null, weather: null, temperature: null, lightLevel: null, mood: null, visibility: null, audioProfileId: null,
  visualTheme: null, backgroundAssetId: null, illustrationAssetId: null, camera: null, layout: null, possibleEvents: null, playerOptions: null,
  triggers: null, successConditions: null, failureConditions: null, dmNotes: "SIR", hiddenInfo: null, soundKey: null, sketchKey: null, isCheckpoint: false, onEnter: null,
  endingKind: null, endingTitle: null, nodeX: null, nodeY: null, createdAt: new Date(), location: null, choices: [], objects: [], ...over,
});
const outcome = (kind: string, toSceneId: string | null, extra: Record<string, unknown> = {}) => ({ id: `o-${kind}-${toSceneId}`, choiceId: "x", kind, text: null, effects: null, toSceneId, ...extra });
const choice = (id: string, over: Record<string, unknown>) => ({
  id, sceneId: "s", order: 0, label: id, hint: null, kind: "plain", once: false, requires: null, checkKind: null, skill: null, ability: null, dc: null, encounterId: null, encounter: null, outcomes: [], ...over,
});

function fixture(): LoadedCampaign {
  return {
    id: "c1", ownerId: "u", worldId: null, name: "Kayıp Mektup", summary: "özet", mainStory: null, mainConflict: null, antagonist: null, genre: null, tone: null,
    difficulty: "normal", recommendedLevel: 2, secrets: "KAMPANYA SIRRI", status: "draft", turningPoints: null, playerIntro: "Bir mektup kayboldu.",
    createdAt: new Date(), updatedAt: new Date(), world: null,
    npcs: [{ id: "n1", name: "Hancı" }],
    quests: [{ id: "q1", campaignId: "c1", parentQuestId: null, giverNpcId: null, name: "Mektup", summary: null, description: null, kind: "main", rewards: null, xpReward: 50, isHidden: false, unlockCondition: null, objectives: [{ id: "ob1", questId: "q1", order: 0, description: "Mektubu bul", isOptional: false, isHidden: false, completion: null }] }],
    scenes: [
      scene("han", {
        isStart: true, mood: "festive", lightLevel: "dim", timeOfDay: "night", soundKey: "tavern", sketchKey: "genel-han", isCheckpoint: true,
        onEnter: [{ type: "quest", quest: "q1", status: "active" }],
        triggers: [{ id: "t1", requires: { flag: objectFoundFlag("ob-mektup") }, text: "Mektup!", effects: [{ type: "objective", quest: "q1", objective: "ob1" }] }],
        objects: [
          { id: "ob-mektup", sceneId: "han", itemId: null, name: "Katlanmış mektup", description: "Mühürlü.", isHidden: true, isInteractive: false, discoveryDc: 14, discoverySkill: "investigation", onInteract: null, position: null, item: null },
          { id: "ob-fici", sceneId: "han", itemId: null, name: "Fıçı", description: "İçi boş.", isHidden: false, isInteractive: true, discoveryDc: null, discoverySkill: null, onInteract: [{ type: "gold", amount: 3 }], position: null, item: null },
        ],
        choices: [
          choice("konus", { kind: "check", checkKind: "check", skill: "persuasion", dc: 12, once: true, outcomes: [outcome("success", "orman", { effects: [{ type: "attitude", npc: "n1", delta: 20 }] }), outcome("failure", null)] }),
          choice("cik", { outcomes: [outcome("default", "orman")] }),
        ],
      }),
      scene("orman", {
        choices: [
          choice("savas", { kind: "combat", encounter: { monsters: [{ monster: { key: "wolf" }, count: 2 }] }, outcomes: [outcome("victory", "son"), outcome("flee", "han")] }),
        ],
      }),
      scene("son", { endingKind: "victory", endingTitle: "Mektup bulundu", sketchKey: "uydurma-eskiz", isCheckpoint: true }),
    ],
  } as unknown as LoadedCampaign;
}

describe("kampanya derleyicisi", () => {
  it("DM'in seçtiği eskizi sahneye taşır, katalog dışı anahtarı yok sayar", () => {
    const mod = compileCampaign(fixture());
    expect(mod.scenes.find((s) => s.id === "han")!.illustration).toBe("genel-han");
    expect(mod.scenes.find((s) => s.id === "son")!.illustration).toBeUndefined();
    // kayıt noktası işareti taşınır; bitiş sahnesinde yok sayılır
    expect(mod.scenes.find((s) => s.id === "han")!.checkpoint).toBe(true);
    expect(mod.scenes.find((s) => s.id === "son")!.checkpoint).toBeUndefined();
    expect(mod.scenes.find((s) => s.id === "orman")!.checkpoint).toBeUndefined();
    expect(mod.scenes.find((s) => s.id === "orman")!.illustration).toBeUndefined();
  });

  it("geçerli bir oyun kitabı modülü üretir", () => {
    const mod = compileCampaign(fixture());
    expect(validateModule(mod)).toEqual([]);
    expect(mod.start).toBe("han");
    expect(mod.key).toBe("campaign:c1");
    expect(mod.levelRange).toEqual([2, 4]);
  });

  it("seçimleri, kontrolleri, savaşı ve sonları doğru eşler", () => {
    const mod = compileCampaign(fixture());
    const han = mod.scenes.find((s) => s.id === "han")!;
    expect(han.sound).toBe("tavern");
    const konus = han.choices.find((c) => c.id === "konus")!;
    expect(konus.check).toMatchObject({ kind: "check", skill: "persuasion", dc: 12, success: { goto: "orman" } });
    expect(han.choices.find((c) => c.id === "cik")!.goto).toBe("orman");
    const savas = mod.scenes.find((s) => s.id === "orman")!.choices[0];
    expect(savas.combat).toMatchObject({ monsters: [{ key: "wolf", count: 2 }], victory: { goto: "son" }, flee: { goto: "han" } });
    expect(savas.combat!.defeat).toBeUndefined();
    expect(mod.scenes.find((s) => s.id === "son")!.ending).toEqual({ kind: "victory", title: "Mektup bulundu" });
  });

  it("gizli nesne için arama kontrolü, etkileşimli nesne için bir kerelik inceleme üretir", () => {
    const han = compileCampaign(fixture()).scenes.find((s) => s.id === "han")!;
    const ara = han.choices.find((c) => c.id === "ara-han")!;
    expect(ara.once).toBe(true);
    expect(ara.check).toMatchObject({ skill: "investigation", dc: 14 });
    expect(ara.check!.success.effects).toContainEqual({ type: "flag", flag: objectFoundFlag("ob-mektup") });
    const fici = han.choices.find((c) => c.id === "nesne-ob-fici")!;
    expect(fici.once).toBe(true);
    expect(fici.effects).toContainEqual({ type: "gold", amount: 3 });
  });

  it("DM notları ve kampanya sırları modüle girmez", () => {
    const json = JSON.stringify(compileCampaign(fixture()));
    expect(json).not.toContain("SIR");
  });

  it("kırık hedefleri doğrulayıcı yakalar", () => {
    const f = fixture();
    (f.scenes[1].choices[0] as unknown as { outcomes: unknown[] }).outcomes = [outcome("victory", null)];
    expect(validateModule(compileCampaign(f)).join()).toContain("zafer sonucu başka bir sahneye gitmeli");
  });

  it("kullanılan homebrew canavarları ve kampanya dünyasına uyan ansiklopedi kayıtlarını gömer", () => {
    const c = fixture() as unknown as Record<string, unknown> & { scenes: { choices: { encounter: unknown }[] }[] };
    const hbRow = {
      id: "m1", key: "hb-0123456789ab", ownerId: "u", name: "Gölge Kurt", nameEn: null, type: "Canavar", size: "Medium", alignment: "Tarafsız",
      ac: 13, hp: 22, hitDice: "4d8+4", speed: { walk: 40 }, str: 14, dex: 15, con: 12, int: 3, wis: 12, cha: 6,
      savingThrows: null, skills: null, resistances: ["cold"], immunities: null, vulnerabilities: null, conditionImmunities: null,
      senses: "", languages: null, cr: 1, xp: 200, traits: null, actions: [{ name: "Isırma", description: "x", attack: { bonus: 4, damage: "2d4+2", damageType: "piercing" } }],
      bonusActions: null, reactions: null, legendaryActions: null, description: null, habitat: null, behavior: null, lore: null,
    };
    c.scenes[1].choices[0].encounter = { monsters: [{ monster: { key: "wolf", ownerId: null }, count: 1 }, { monster: hbRow, count: 1 }] };
    c.worldId = "w1";
    c.owner = { encyclopedia: [{ id: "e1", title: "Kara Kule", worldId: null }, { id: "e2", title: "Liman", worldId: "w1" }, { id: "e3", title: "Başka Dünya", worldId: "w2" }] };
    const mod = compileCampaign(c as unknown as LoadedCampaign);
    expect(Object.keys(mod.monsters ?? {})).toEqual(["hb-0123456789ab"]);
    expect(mod.monsters!["hb-0123456789ab"]).toMatchObject({ name: "Gölge Kurt", resistances: ["cold"], homebrew: true });
    expect(mod.codex).toEqual({ e1: { name: "Kara Kule" }, e2: { name: "Liman" } });
    expect(validateModule(mod)).toEqual([]);
  });
});
