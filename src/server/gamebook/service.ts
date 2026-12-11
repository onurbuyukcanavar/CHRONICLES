import "server-only";
// Hazır macera (oyun kitabı) servisi — AI gerektirmez. Seçimleri, beceri kontrollerini ve savaşı sunucuda,
// AI DM ile aynı yürütücüyle (execute.ts) çözer. İstemci yalnızca genel görünümü alır; KS ve canavar CP'si gizlidir.
//
// Oyun kitabı modunda 0 CP kuralı (ADR-17): kahraman 0 CP'ye düşünce ölüm kurtarması turu oynanmaz.
// Savaşta: savaş yenilgiyle biter ve sahnenin yenilgi sonucu uygulanır (kahraman 1 CP ile uyanır).
// Savaş dışında: kahraman bir süre sonra 1 CP ile uyanır. Ağır hasarla anında ölüm ise kalıcıdır.
import { ENDING_SKETCH, isSceneSketch } from "@/content/sketches";
import { Prisma } from "@prisma/client";
import { MODULE_BY_KEY } from "@/content/adventures";
import { SKILLS, ABILITY_INFO } from "@/content/srd/core";
import { SPELL_BY_KEY } from "@/content/srd/spells";
import {
  availableChoices, choiceRef, dueTriggers, initialState, moduleMonsterLookup, modulePlaces, sceneById, triggerRef,
  type AdventureModule, type Choice, type CombatSpec, type Effect, type GamebookSnapshot, type GamebookState, type Outcome, type QuestStatus, type Scene,
} from "@/engine/gamebook";
import type { PublicEvent } from "@/ai/loop";
import type { DmToolInput, DmToolName } from "@/ai/dm-tools";
import { ApiError, notFound } from "@/server/api";
import { getOwnedCharacter, sheetFor, type FullCharacter } from "@/server/characters";
import { db } from "@/server/db";
import { executeTool, resolvePlayerRoll, type DmContext } from "@/server/dm/execute";
import { loadCombat, publicView } from "@/server/dm/state";
import { DISCOVERY_LABELS, type DiscoveryLevel } from "@/engine/map";
import { revealLocations } from "@/server/world/discovery";
import { buildCampaignModule, campaignIdFromKey } from "@/server/studio/compile";
import { sessionLocks } from "@/server/locks";
import { codexEvents, revealCodex } from "@/server/codex/discovery";
import { monsterLookup } from "@/server/codex/monsters";
import { parseCodexRef } from "@/engine/codex";
import { createCheckpoint, listCheckpoints, restoreCheckpoint, saveCheckpoint } from "@/server/gamebook/checkpoints";
import { saveBlocker } from "@/engine/checkpoint";
import { changeAttitude, completeObjective, sessionQuestStatuses, setQuestStatus, QUEST_STATUS_LABELS } from "@/server/studio/progress";

const running = sessionLocks;
/** Canlı DM'in başlattığı savaşın seçim kimliği (sahnede karşılığı yoktur) */
export const DM_COMBAT = "__dm";
const MAX_MONSTER_TURNS = 30;
/** Tetikleyici zincirlerinde sonsuz döngüye karşı üst sınır */
const MAX_SCENE_HOPS = 8;

/**
 * Modülü anahtarından yükler. "campaign:<id>" anahtarları DM Stüdyosu kampanyasıdır: her istekte veritabanından derlenir
 * (DM'in canlı düzenlemeleri hemen yansır) ve yalnızca kampanya sahibine açıktır.
 */
export async function loadModule(key: string, userId: string): Promise<{ mod: AdventureModule; campaignId: string | null; worldId: string | null; errors: string[] } | null> {
  const campaignId = campaignIdFromKey(key);
  if (!campaignId) {
    const mod = MODULE_BY_KEY[key];
    return mod ? { mod, campaignId: null, worldId: null, errors: [] } : null;
  }
  const built = await buildCampaignModule(campaignId);
  if (!built || built.campaign.ownerId !== userId) return null;
  return { mod: built.mod, campaignId, worldId: built.campaign.worldId, errors: built.errors };
}

export type GamebookAction =
  | { type: "choice"; choiceId: string }
  | { type: "attack"; targetId: string; weapon?: string; spellKey?: string; slotLevel?: number }
  | { type: "cast"; spellKey: string; slotLevel?: number; targetIds?: string[] }
  | { type: "potion" }
  | { type: "flee" };

// ─────────────────────────────── yardımcılar ───────────────────────────────

/** Oturumda saklanan sahne atmosferi (AI DM'in set_scene biçimiyle aynı). */
function sceneJson(mod: AdventureModule, scene: Scene) {
  const kind = scene.place ? modulePlaces(mod)?.[scene.place]?.kind ?? null : null;
  return {
    title: scene.title, location: scene.location, mood: scene.mood, lighting: scene.lighting, timeOfDay: scene.timeOfDay,
    weather: scene.weather ?? null, temperature: scene.temperature ?? null, visibility: scene.visibility ?? null, locationKind: kind, sound: scene.sound ?? null, placeId: scene.place ?? null,
    ...(scene.npcs?.length ? { npcs: scene.npcs } : {}),
  };
}

export class Runner {
  private hops = 0;
  /** Bu eylemde girilen kayıt noktası sahnesinin adı; eylem bitince kayıt alınır. */
  pendingCheckpoint: string | null = null;
  constructor(public ctx: DmContext, public mod: AdventureModule, public state: GamebookState, public sceneId: string, public quests: Record<string, QuestStatus> = {}) {}

  async event(ev: PublicEvent) {
    await db.storyEvent.create({ data: { gameSessionId: this.ctx.sessionId, type: "engine", summary: ev.title, payload: ev as unknown as Prisma.InputJsonValue, visibility: "player" } });
  }
  async narrate(text: string, title?: string, illustration?: string) {
    await db.storyEvent.create({ data: { gameSessionId: this.ctx.sessionId, type: "narration", summary: title ?? text.slice(0, 80), payload: { text, ...(title ? { title } : {}), ...(illustration ? { illustration } : {}) }, visibility: "player" } });
  }
  async playerAction(text: string) {
    await db.storyEvent.create({ data: { gameSessionId: this.ctx.sessionId, type: "player-action", summary: text.slice(0, 80), payload: { text }, visibility: "player" } });
  }
  /** soft: motor reddederse (ör. yetersiz altın) akış durmaz, oyuncuya bilgi kartı gösterilir. */
  async tool<N extends DmToolName>(name: N, input: DmToolInput<N>, soft = false) {
    const out = await executeTool(this.ctx, name, input);
    for (const ev of out.events ?? []) await this.event(ev);
    if (out.isError) {
      if (!soft) throw new ApiError(409, out.content);
      await this.event({ kind: "info", title: "Etki uygulanamadı", detail: out.content, tone: "neutral" });
    }
    return out;
  }

  async applyEffects(effects: Effect[] | undefined) {
    for (const e of effects ?? []) {
      switch (e.type) {
        case "item":
          await this.tool("give_item", { item_key: e.key, quantity: e.qty ?? 1, reason: this.mod.title }, true);
          break;
        case "gold":
          await this.tool("change_gold", { gp: e.amount, reason: this.mod.title }, true);
          break;
        case "xp":
          await this.tool("award_xp", { amount: e.amount, reason: e.reason }, true);
          break;
        case "damage":
          await this.tool("damage_player", { dice: e.dice, damage_type: e.damageType, reason: e.reason }, true);
          break;
        case "heal":
          await this.tool("heal_player", { dice: e.dice, reason: e.reason }, true);
          break;
        case "condition":
          await this.tool("set_condition", { target: "player", condition: e.condition, active: e.active }, true);
          break;
        case "rest":
          await this.tool("rest", { kind: e.kind }, true);
          break;
        case "flag":
          this.state.flags[e.flag] = e.value ?? true;
          break;
        case "reveal":
          await this.reveal(e.location, e.level);
          break;
        case "quest":
          await this.questStatus(e.quest, e.status);
          break;
        case "objective": {
          const r = await completeObjective(this.ctx.sessionId, e.quest, e.objective);
          if (!r) break;
          if (r.activated) await this.event({ kind: "journal", title: `Yeni görev: ${r.quest.name}`, tone: "neutral" });
          await this.event({ kind: "info", title: `Hedef tamamlandı: ${r.objective.description}`, detail: r.quest.name, tone: "good" });
          break;
        }
        case "attitude": {
          const r = await changeAttitude(this.ctx.sessionId, this.ctx.characterId, e.npc, e.delta);
          if (r) await this.event({ kind: "info", title: `${r.npc.name}: ${r.label}`, detail: e.delta > 0 ? "Sana karşı tutumu yumuşadı." : "Sana karşı tutumu sertleşti.", tone: e.delta > 0 ? "good" : "bad" });
          break;
        }
        case "codex": {
          const ref = parseCodexRef(e.ref);
          if (!ref) break;
          const name = ref.type === "monster" ? moduleMonsterLookup(this.mod)[ref.id]?.name : this.mod.codex?.[ref.id]?.name;
          if (!name) break;
          const changed = await revealCodex(this.ctx.sessionId, [{ kind: ref.type, id: ref.id, name, level: e.level }]);
          for (const ev of codexEvents(changed)) await this.event(ev);
          break;
        }
        case "journal": {
          const scene = sceneById(this.mod, this.sceneId);
          await db.journalEntry.create({
            data: { characterId: this.ctx.characterId, gameSessionId: this.ctx.sessionId, kind: "auto", category: e.category, title: e.title, content: e.content, locationName: scene?.location ?? null },
          });
          await this.event({ kind: "journal", title: `Günlüğe yazıldı: ${e.title}`, tone: "neutral" });
          break;
        }
      }
    }
  }

  async questStatus(questId: string, status: Exclude<QuestStatus, "unknown">) {
    const r = await setQuestStatus(this.ctx.sessionId, questId, status);
    if (!r) return;
    this.quests[questId] = status;
    if (status === "active") await this.event({ kind: "journal", title: `Yeni görev: ${r.quest.name}`, detail: r.quest.summary ?? undefined, tone: "neutral" });
    else await this.event({ kind: "info", title: `Görev ${QUEST_STATUS_LABELS[status].toLocaleLowerCase("tr")}: ${r.quest.name}`, tone: status === "completed" ? "good" : "bad" });
    if (status === "completed" && r.quest.xpReward > 0) await this.tool("award_xp", { amount: r.quest.xpReward, reason: r.quest.name }, true);
  }

  /** Haritada mekân açar; yalnızca düzey yükseldiyse oyuncuya bildirim gösterir. */
  async reveal(locationKey: string, level: Exclude<DiscoveryLevel, "unknown">) {
    const changed = await revealLocations(this.ctx.sessionId, [{ id: locationKey, level }]);
    const loc = modulePlaces(this.mod)?.[locationKey];
    for (const c of changed) {
      if (!loc) continue;
      await this.event({ kind: "info", title: c.previous === "unknown" ? `Haritaya eklendi: ${loc.name}` : `Artık biliyorsun: ${loc.name}`, detail: DISCOVERY_LABELS[c.level], tone: "neutral" });
    }
  }

  async enterScene(id: string) {
    const scene = sceneById(this.mod, id);
    if (!scene) throw new Error(`Sahne yok: ${id}`);
    const first = !this.state.visited.includes(id);
    this.sceneId = id;
    await db.gameSession.update({
      where: { id: this.ctx.sessionId },
      data: { currentSceneId: id, inGameTime: scene.timeOfDay, scene: sceneJson(this.mod, scene) },
    });
    await this.narrate(scene.text, scene.title, scene.illustration);
    if (scene.place) await this.reveal(scene.place, "known");
    if (first) {
      this.state.visited.push(id);
      if (scene.checkpoint && !scene.ending) this.pendingCheckpoint = scene.title;
      await this.applyEffects(scene.onEnter);
    }
    if (await this.runTriggers(scene)) return;
    if (scene.ending) {
      this.state.ending = scene.ending;
      await this.event({ kind: "info", title: `Macera sona erdi: ${scene.ending.title}`, tone: scene.ending.kind === "victory" ? "good" : scene.ending.kind === "defeat" ? "bad" : "neutral" });
    }
  }

  /** Sahnenin koşullu olaylarını değerlendirir. true: bir olay başka sahneye geçirdi. */
  async runTriggers(scene: Scene): Promise<boolean> {
    if (!scene.triggers?.length || scene.ending) return false;
    const c = await getOwnedCharacter(this.ctx.characterId, this.ctx.userId);
    for (const t of dueTriggers(scene, snapshotOf(c, this.state, this.quests))) {
      this.state.usedChoices.push(triggerRef(scene.id, t.id));
      if (t.text) await this.narrate(t.text);
      await this.applyEffects(t.effects);
      if (await this.handleDown(false)) return true;
      if (t.goto && t.goto !== scene.id && this.hops < MAX_SCENE_HOPS) {
        this.hops++;
        await this.enterScene(t.goto);
        return true;
      }
    }
    return false;
  }

  /** Bir sonucu uygular: metin → etkiler → (varsa) yeni sahne. Kahraman öldüyse/bayıldıysa araya girer. */
  async applyOutcome(o: Outcome) {
    if (o.text) await this.narrate(o.text);
    await this.applyEffects(o.effects);
    if (await this.handleDown(false)) return;
    if (o.goto && o.goto !== this.sceneId) await this.enterScene(o.goto);
    else await this.checkTriggers();
  }

  /** Sahnede kalınan durumlarda (ör. gizli nesne bulundu, DM bayrak kurdu) koşullu olayları yeniden değerlendirir. */
  async checkTriggers() {
    const scene = sceneById(this.mod, this.sceneId);
    if (scene && !this.state.ending) await this.runTriggers(scene);
  }

  /** 0 CP kontrolü (savaş dışı). true: akış durdu (ölüm). */
  async handleDown(inCombat: boolean): Promise<boolean> {
    const c = await getOwnedCharacter(this.ctx.characterId, this.ctx.userId);
    if (c.deathSaveFailures >= 3) {
      await this.narrate("Aldığın darbe ölümcül oldu. Kahramanının hikâyesi burada sona eriyor.", "Son");
      this.state.ending = { kind: "defeat", title: "Kahraman düştü" };
      await this.event({ kind: "info", title: "Kahramanın öldü", tone: "bad" });
      return true;
    }
    if (c.currentHp === 0 && !inCombat) {
      await reviveAtOne(c);
      await this.narrate("Gözlerin karardı… Bir süre sonra, sızlayan bir bedenle kendine geliyorsun. Zar zor da olsa ayaktasın.");
      await this.event({ kind: "heal", title: "1 CP ile kendine geldin", tone: "neutral" });
    }
    return false;
  }

  // ─────────────── savaş ───────────────

  combatSpec(): CombatSpec | null {
    const ref = this.state.combat;
    if (!ref) return null;
    return sceneById(this.mod, ref.sceneId)?.choices.find((c) => c.id === ref.choiceId)?.combat ?? null;
  }

  async startCombat(choice: Choice) {
    this.state.combat = { sceneId: this.sceneId, choiceId: choice.id };
    await this.tool("start_combat", { monsters: choice.combat!.monsters as DmToolInput<"start_combat">["monsters"] });
    await this.afterPlayerAction(false);
  }

  /** Oyuncu eyleminden sonra: zafer/yenilgi kontrolü, sonra sıra oyuncuya gelene kadar canavarlar oynar. */
  async afterPlayerAction(advance = true) {
    if (await this.resolveCombatEnd()) return;
    if (advance) await this.tool("next_turn", {});
    for (let i = 0; i < MAX_MONSTER_TURNS; i++) {
      const combat = await loadCombat(this.ctx.sessionId);
      if (!combat) return;
      const sorted = [...combat.combatants].sort((a, b) => a.initiativeOrder - b.initiativeOrder);
      const active = sorted[combat.turnIndex];
      if (!active || active.kind === "character") return;
      if (!active.isDefeated) {
        const def = moduleMonsterLookup(this.mod)[active.refId] ?? (await monsterLookup(this.ctx.userId, [active.refId]))[active.refId];
        if (!def) throw new ApiError(500, `Canavar tanımı bulunamadı: ${active.refId}`);
        const action = def.actions.find((a) => a.attack);
        if (action) await this.tool("monster_attack", { combatant_id: active.id, action: action.name });
        if (await this.resolveCombatEnd()) return;
      }
      await this.tool("next_turn", {});
    }
  }

  /** true: savaş bitti (zafer veya yenilgi uygulandı). */
  async resolveCombatEnd(): Promise<boolean> {
    const combat = await loadCombat(this.ctx.sessionId);
    if (!combat) return true;
    const spec = this.combatSpec();
    const dmCombat = this.state.combat?.choiceId === DM_COMBAT;
    const c = await getOwnedCharacter(this.ctx.characterId, this.ctx.userId);
    if (c.deathSaveFailures >= 3) {
      await this.tool("end_combat", { outcome: "defeat" });
      this.state.combat = null;
      await this.handleDown(true);
      return true;
    }
    if (c.currentHp === 0) {
      await this.tool("end_combat", { outcome: "defeat" });
      this.state.combat = null;
      await reviveAtOne(c);
      if (spec?.defeat) await this.applyOutcome(spec.defeat);
      else if (dmCombat) {
        await this.narrate("Yere yığılıyorsun. Gözlerini açtığında düşmanların çoktan gitmiş; yaralı ama hayattasın.");
        await this.event({ kind: "heal", title: "1 CP ile kendine geldin", tone: "neutral" });
      } else {
        await this.narrate("Yere yığılıyorsun. Gözlerini açtığında düşmanların çoktan gitmiş; ama görevin yarım kaldı.", "Yenilgi");
        this.state.ending = { kind: "defeat", title: "Yenilgi" };
        await this.event({ kind: "info", title: "Macera sona erdi: Yenilgi", tone: "bad" });
      }
      return true;
    }
    if (combat.combatants.filter((x) => x.kind === "monster").every((x) => x.isDefeated)) {
      await this.tool("end_combat", { outcome: "victory" });
      this.state.combat = null;
      if (spec) await this.applyOutcome(spec.victory);
      return true;
    }
    return false;
  }
}

async function reviveAtOne(c: FullCharacter) {
  await db.character.update({ where: { id: c.id }, data: { currentHp: 1, deathSaveSuccesses: 0, deathSaveFailures: 0 } });
  await db.characterCondition.deleteMany({ where: { characterId: c.id, condition: "unconscious" } });
}

function snapshotOf(c: FullCharacter, state: GamebookState, quests: Record<string, QuestStatus> = {}): GamebookSnapshot {
  return {
    quests,
    flags: state.flags,
    itemKeys: new Set(c.inventory.filter((i) => i.quantity > 0 && i.item?.key).map((i) => i.item!.key!)),
    gold: c.gp,
    classKey: c.classes[0]?.classKey ?? null,
    usedChoices: new Set(state.usedChoices),
  };
}

function hintFor(choice: Choice): string | undefined {
  if (choice.hint) return choice.hint;
  if (choice.check?.skill) return SKILLS[choice.check.skill].tr;
  if (choice.check?.ability) return `${ABILITY_INFO[choice.check.ability].tr}${choice.check.kind === "save" ? " kurtarması" : ""}`;
  return undefined;
}

async function loadOwned(userId: string, sessionId: string) {
  const session = await db.gameSession.findFirst({ where: { id: sessionId, ownerId: userId } });
  if (!session) throw notFound("Macera");
  if (session.mode !== "gamebook") throw new ApiError(409, "Bu bir hazır macera değil.");
  if (!session.characterId) throw new ApiError(409, "Bu macerada karakter yok.");
  const state = session.flags as unknown as GamebookState | null;
  const loaded = state ? await loadModule(state.moduleKey, session.ownerId) : null;
  if (!state || !loaded || !session.currentSceneId) throw new ApiError(409, "Macera verisi bozuk.");
  if (!sceneById(loaded.mod, session.currentSceneId)) throw new ApiError(409, "Bulunduğun sahne kampanyadan silinmiş. DM'in seni başka bir sahneye taşıması gerekiyor.");
  const quests = loaded.campaignId ? await sessionQuestStatuses(session.id) : {};
  return { session, state, mod: loaded.mod, characterId: session.characterId, quests };
}

async function saveState(sessionId: string, r: Runner) {
  await db.gameSession.update({
    where: { id: sessionId },
    data: {
      flags: r.state as unknown as Prisma.InputJsonValue,
      lastPlayedAt: new Date(),
      ...(r.state.ending ? { status: "completed" } : {}),
    },
  });
}

// ─────────────────────────────── genel API ───────────────────────────────

export async function createGamebook(userId: string, input: { characterId: string; moduleKey: string; title?: string }) {
  const loaded = await loadModule(input.moduleKey, userId);
  if (!loaded) throw new ApiError(400, "Bilinmeyen macera.");
  if (loaded.errors.length) throw new ApiError(422, "Kampanya henüz oynanabilir değil; Stüdyo'daki doğrulama hatalarını düzelt.", loaded.errors);
  const mod = loaded.mod;
  const character = await getOwnedCharacter(input.characterId, userId);
  if (character.deathSaveFailures >= 3) throw new ApiError(400, "Ölü bir karakterle maceraya çıkılamaz.");
  if (character.currentHp === 0) throw new ApiError(400, "Karakterin 0 CP'de. Önce dinlen.");
  if (await db.combatSession.findFirst({ where: { status: "active", combatants: { some: { kind: "character", refId: character.id } } } }))
    throw new ApiError(409, "Bu karakter başka bir maceradaki savaşın ortasında.");
  const state = initialState(mod);
  const session = await db.gameSession.create({
    data: {
      ownerId: userId, characterId: character.id, mode: "gamebook", title: input.title?.trim() || mod.title, premise: mod.summary,
      currentSceneId: mod.start, flags: state as unknown as Prisma.InputJsonValue,
      campaignId: loaded.campaignId, worldId: loaded.worldId,
    },
  });
  const r = new Runner({ userId, sessionId: session.id, characterId: character.id, monsters: mod.monsters }, mod, state, mod.start);
  await r.enterScene(mod.start);
  await saveState(session.id, r);
  await createCheckpoint(session.id, "auto", `Başlangıç: ${sceneById(mod, mod.start)?.title ?? mod.title}`, r.state).catch(() => null);
  await db.auditLog.create({ data: { userId, action: "gamebook.create", entityType: "GameSession", entityId: session.id, data: { characterId: character.id, module: mod.key } } });
  return session;
}

export async function gamebookAct(userId: string, sessionId: string, action: GamebookAction) {
  const { session, state, mod, characterId, quests } = await loadOwned(userId, sessionId);
  if (session.status !== "active" || state.ending) throw new ApiError(409, "Bu macera tamamlanmış.");
  if (running.has(sessionId)) throw new ApiError(409, "Önceki eylem hâlâ işleniyor.");
  running.add(sessionId);
  try {
    const ctx: DmContext = { userId, sessionId, characterId, monsters: mod.monsters };
    const r = new Runner(ctx, mod, state, session.currentSceneId!, quests);
    const combat = await loadCombat(sessionId);

    if (action.type === "choice") {
      if (combat) throw new ApiError(409, "Savaş sürüyor.");
      const scene = sceneById(mod, r.sceneId)!;
      const c = await getOwnedCharacter(characterId, userId);
      const choice = availableChoices(scene, snapshotOf(c, state, quests)).find((x) => x.id === action.choiceId);
      if (!choice) throw new ApiError(409, "Bu seçim şu anda mümkün değil.");
      state.usedChoices.push(choiceRef(scene.id, choice.id));
      await r.playerAction(choice.label);
      if (choice.check) {
        const ch = choice.check;
        const rolled = await resolvePlayerRoll(ctx, "gamebook", { kind: ch.kind, reason: choice.label, skill: ch.skill, ability: ch.ability, dc: ch.dc });
        if (rolled.result.is_error) throw new ApiError(409, rolled.result.content);
        for (const ev of rolled.events) await r.event(ev);
        await r.applyOutcome(rolled.success ? ch.success : ch.failure);
      } else if (choice.combat) {
        if (choice.text) await r.narrate(choice.text);
        await r.startCombat(choice);
      } else {
        await r.applyOutcome(choice);
      }
    } else if (action.type === "potion") {
      await drinkPotion(r, !!combat);
      if (combat) await r.afterPlayerAction();
    } else {
      if (!combat) throw new ApiError(409, "Savaş yok.");
      const sorted = [...combat.combatants].sort((a, b) => a.initiativeOrder - b.initiativeOrder);
      if (sorted[combat.turnIndex]?.kind !== "character") throw new ApiError(409, "Sıra sende değil.");
      if (action.type === "flee") {
        const spec = r.combatSpec();
        if (!spec?.flee) throw new ApiError(409, "Bu savaştan kaçılamaz.");
        await r.playerAction("Kaçmaya çalışıyorum!");
        await r.tool("end_combat", { outcome: "fled" });
        state.combat = null;
        await r.applyOutcome(spec.flee);
      } else if (action.type === "attack") {
        const target = combat.combatants.find((x) => x.id === action.targetId);
        const label = action.spellKey ? SPELL_BY_KEY[action.spellKey]?.name ?? action.spellKey : action.weapon;
        await r.playerAction(`${label} ile ${target?.name ?? "hedefe"} saldırıyorum.`);
        const rolled = await resolvePlayerRoll(ctx, "gamebook", {
          kind: "attack", reason: "Saldırı", target_id: action.targetId, weapon: action.weapon, spell_key: action.spellKey, slot_level: action.slotLevel,
        });
        if (rolled.result.is_error) throw new ApiError(409, rolled.result.content);
        for (const ev of rolled.events) await r.event(ev);
        await r.afterPlayerAction();
      } else if (action.type === "cast") {
        const def = SPELL_BY_KEY[action.spellKey];
        await r.playerAction(`${def?.name ?? action.spellKey} büyüsünü yapıyorum.`);
        await r.tool("cast_spell", { spell_key: action.spellKey, slot_level: action.slotLevel, target_ids: action.targetIds });
        await r.afterPlayerAction();
      }
    }
    await saveState(sessionId, r);
    if (r.pendingCheckpoint && !r.state.ending) {
      // Savaş başladıysa ya da kahraman bilinçsizse kayıt alınmaz (createCheckpoint engeller); akış bundan etkilenmez.
      const cp = await createCheckpoint(sessionId, "auto", r.pendingCheckpoint, r.state).catch(() => null);
      if (cp) await r.event({ kind: "info", title: `Kayıt noktası: ${cp.label}`, detail: "İlerlemen kaydedildi. Yenilirsen buradan devam edebilirsin.", tone: "good" });
    }
  } finally {
    running.delete(sessionId);
  }
}

export type CheckpointAction = { type: "save" } | { type: "restore"; checkpointId: string };

/** Elle kayıt ya da kayda dönüş. */
export async function gamebookCheckpoint(userId: string, sessionId: string, action: CheckpointAction) {
  const session = await db.gameSession.findFirst({ where: { id: sessionId, ownerId: userId } });
  if (!session) throw notFound("Macera");
  if (session.mode !== "gamebook") throw new ApiError(409, "Bu bir hazır macera değil.");
  const state = session.flags as unknown as GamebookState | null;
  const loaded = state ? await loadModule(state.moduleKey, userId) : null;
  if (!state || !loaded) throw new ApiError(409, "Macera verisi bozuk.");
  const mod = loaded.mod;
  if (action.type === "save") return saveCheckpoint(userId, sessionId, mod, state);
  return restoreCheckpoint(userId, sessionId, action.checkpointId, mod, (id) => sceneJson(mod, sceneById(mod, id)!) as unknown as Prisma.InputJsonValue);
}

async function drinkPotion(r: Runner, inCombat: boolean) {
  const c = await getOwnedCharacter(r.ctx.characterId, r.ctx.userId);
  if (inCombat) {
    const combat = await loadCombat(r.ctx.sessionId);
    const sorted = [...(combat?.combatants ?? [])].sort((a, b) => a.initiativeOrder - b.initiativeOrder);
    if (combat && sorted[combat.turnIndex]?.kind !== "character") throw new ApiError(409, "Sıra sende değil.");
  }
  const potion = c.inventory.find((i) => i.item?.key === "potion-of-healing" && i.quantity > 0);
  if (!potion) throw new ApiError(409, "İyileştirme iksirin yok.");
  if (c.currentHp >= c.maxHp) throw new ApiError(409, "Zaten tam sağlıktasın.");
  if (potion.quantity > 1) await db.characterItem.update({ where: { id: potion.id }, data: { quantity: potion.quantity - 1 } });
  else await db.characterItem.delete({ where: { id: potion.id } });
  await r.playerAction("Bir iyileştirme iksiri içiyorum.");
  await r.tool("heal_player", { dice: "2d4+2", reason: "İyileştirme İksiri" });
}

// ─────────────────────────────── görünüm ───────────────────────────────

export async function gamebookView(userId: string, sessionId: string) {
  const base = await publicView(sessionId, userId);
  if (!base || base.mode !== "gamebook") return null;
  const { session, state, mod, characterId, quests } = await loadOwned(userId, sessionId);
  const c = await getOwnedCharacter(characterId, userId);
  const scene = sceneById(mod, session.currentSceneId!) as Scene;
  const combat = await loadCombat(sessionId);
  const ended = !!state.ending || session.status !== "active";

  const choices = combat || ended
    ? []
    : availableChoices(scene, snapshotOf(c, state, quests)).map((ch) => ({ id: ch.id, label: ch.label, hint: hintFor(ch), kind: ch.check ? "check" : ch.combat ? "combat" : "plain" }));

  let combatActions = null;
  if (combat) {
    const sorted = [...combat.combatants].sort((a, b) => a.initiativeOrder - b.initiativeOrder);
    const sheet = sheetFor(c);
    const castable = c.spells
      .filter((s) => s.spell.level === 0 || s.prepared || s.alwaysPrepared)
      .map((s) => (s.spell.key ? SPELL_BY_KEY[s.spell.key] : undefined))
      .filter((d): d is NonNullable<typeof d> => !!d?.mechanics && !!(d.mechanics.attack || d.mechanics.save || d.mechanics.heal));
    const freeSlots = c.spellSlots.filter((s) => s.used < s.max).map((s) => s.slotLevel);
    combatActions = {
      yourTurn: sorted[combat.turnIndex]?.kind === "character",
      canFlee: !!(state.combat && sceneById(mod, state.combat.sceneId)?.choices.find((x) => x.id === state.combat!.choiceId)?.combat?.flee),
      targets: combat.combatants.filter((x) => x.kind === "monster" && !x.isDefeated).map((x) => ({ id: x.id, name: x.name })),
      weapons: sheet.attacks.map((a) => ({ name: a.name, attackBonus: a.attackBonus, damage: `${a.damage} ${a.damageType}` })),
      spells: castable
        .map((d) => ({
          key: d.key, name: d.name, level: d.level,
          mode: d.mechanics!.attack ? ("attack" as const) : d.mechanics!.save ? ("save" as const) : ("heal" as const),
          slotLevels: d.level === 0 ? [] : [...new Set(freeSlots.filter((l) => l >= d.level))].sort((a, b) => a - b),
        }))
        .filter((s) => s.level === 0 || s.slotLevels.length),
    };
  }
  const potions = c.inventory.filter((i) => i.item?.key === "potion-of-healing").reduce((n, i) => n + i.quantity, 0);
  const checkpoints = await listCheckpoints(sessionId, characterId, state.ending ?? null);
  const saveBlocked = saveBlocker({ status: session.status, ending: state.ending?.kind ?? null, inCombat: !!combat, currentHp: c.currentHp, dead: c.deathSaveFailures >= 3 });

  return {
    ...base,
    gamebook: {
      module: { key: mod.key, title: mod.title },
      sceneId: scene.id,
      choices,
      combatActions,
      potions,
      checkpoints,
      /** Elle kaydı engelleyen durum (null: kaydedilebilir) */
      saveBlocked,
      ending: state.ending ?? null,
      /** Son ekranındaki büyük eskiz: bitiş sahnesinin eskizi, yoksa sonun türüne göre genel çizim */
      endingSketch: state.ending ? (scene.ending && isSceneSketch(scene.illustration) ? scene.illustration : ENDING_SKETCH[state.ending.kind]) : null,
    },
  };
}

export type GamebookView = NonNullable<Awaited<ReturnType<typeof gamebookView>>>;
