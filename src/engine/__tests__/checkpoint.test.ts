import { describe, expect, it } from "vitest";
import { MAX_AUTO_CHECKPOINTS, MAX_MANUAL_CHECKPOINTS, checkpointsToPrune, restoreBlocker, restoredSlotUse, restoredVitals, saveBlocker } from "../checkpoint";
import { KARACAM_DEGIRMENI } from "@/content/adventures/karacam-degirmeni";

const ok = { status: "active", ending: null, inCombat: false, currentHp: 7, dead: false } as const;

describe("kayıt alma kuralı", () => {
  it("sakin anda kaydedilebilir", () => expect(saveBlocker(ok)).toBeNull());
  it("savaşta, bilinçsizken, ölüyken ve macera bitince kaydedilemez", () => {
    expect(saveBlocker({ ...ok, inCombat: true })).toMatch(/Savaş/);
    expect(saveBlocker({ ...ok, currentHp: 0 })).toMatch(/Bilinçsiz/);
    expect(saveBlocker({ ...ok, dead: true })).toMatch(/Bilinçsiz/);
    expect(saveBlocker({ ...ok, ending: "defeat" })).toMatch(/sona erdi/);
    expect(saveBlocker({ ...ok, status: "completed" })).toMatch(/sona erdi/);
  });
});

describe("kayda dönme kuralı", () => {
  const base = { ending: null, playedElsewhere: false, inCombatElsewhere: false } as const;
  it("yenilgide ve macera sürerken dönülebilir", () => {
    expect(restoreBlocker(base)).toBeNull();
    expect(restoreBlocker({ ...base, ending: "defeat" })).toBeNull();
    expect(restoreBlocker({ ...base, ending: "neutral" })).toBeNull();
  });
  it("zaferden, başka macerada oynandıktan sonra ve başka savaştayken dönülmez", () => {
    expect(restoreBlocker({ ...base, ending: "victory" })).toMatch(/Zafer/);
    expect(restoreBlocker({ ...base, playedElsewhere: true })).toMatch(/başka bir maceraya/);
    expect(restoreBlocker({ ...base, inCombatElsewhere: true })).toMatch(/savaşın ortasında/);
  });
});

describe("kayıt budama", () => {
  it("her türden yalnızca en yeni kayıtları tutar", () => {
    const at = (m: number) => new Date(2026, 0, 1, 0, m);
    const list = [
      ...Array.from({ length: 5 }, (_, i) => ({ id: `a${i}`, kind: "auto", createdAt: at(i) })),
      ...Array.from({ length: 4 }, (_, i) => ({ id: `m${i}`, kind: "manual", createdAt: at(10 + i) })),
    ];
    const pruned = checkpointsToPrune(list);
    expect(pruned.sort()).toEqual(["a0", "a1", "m0"]);
    expect(5 - 2).toBe(MAX_AUTO_CHECKPOINTS);
    expect(4 - 1).toBe(MAX_MANUAL_CHECKPOINTS);
    expect(checkpointsToPrune(list.slice(0, 2))).toEqual([]);
  });
});

describe("geri yüklenen değerler", () => {
  it("aynı seviyede kayıttaki XP ve CP döner", () => {
    expect(restoredVitals({ level: 2, xp: 450, maxHp: 18, currentHp: 9 }, { level: 2, maxHp: 18 })).toEqual({ level: 2, xp: 450, maxHp: 18, currentHp: 9 });
  });
  it("kayıttan sonra seviye atlandıysa seviye düşmez, XP alt sınıra çekilir, kazanılan azami CP eklenir", () => {
    expect(restoredVitals({ level: 1, xp: 250, maxHp: 10, currentHp: 4 }, { level: 2, maxHp: 17 })).toEqual({ level: 2, xp: 300, maxHp: 17, currentHp: 11 });
  });
  it("CP en az 1, en çok azami CP olur", () => {
    expect(restoredVitals({ level: 1, xp: 0, maxHp: 10, currentHp: 0 }, { level: 1, maxHp: 10 }).currentHp).toBe(1);
    expect(restoredVitals({ level: 1, xp: 0, maxHp: 12, currentHp: 12 }, { level: 1, maxHp: 10 }).currentHp).toBe(10);
  });
  it("büyü yuvası kullanımı güncel yuva sayısıyla sınırlanır", () => {
    const cur = [{ slotLevel: 1, isPact: false, max: 2 }, { slotLevel: 2, isPact: false, max: 1 }];
    expect(restoredSlotUse(cur, [{ slotLevel: 1, isPact: false, used: 3 }])).toEqual([
      { slotLevel: 1, isPact: false, used: 2 },
      { slotLevel: 2, isPact: false, used: 0 },
    ]);
  });
});

describe("Karaçam Değirmeni kayıt noktaları", () => {
  it("savaşlardan önceki önemli sahnelerde otomatik kayıt var, bitişlerde yok", () => {
    const cps = KARACAM_DEGIRMENI.scenes.filter((s) => s.checkpoint).map((s) => s.id);
    expect(cps).toEqual(expect.arrayContaining(["orman-yolu", "degirmen-onu", "mahzen-kapisi"]));
    for (const s of KARACAM_DEGIRMENI.scenes) if (s.ending) expect(s.checkpoint).toBeFalsy();
  });
});
