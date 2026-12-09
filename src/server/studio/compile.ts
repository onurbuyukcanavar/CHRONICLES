import "server-only";
// Kampanyayı veritabanından yükler, derler (compile-core) ve motor doğrulayıcısından geçirir.
import { analyzeModule } from "@/engine/analysis";
import { validateModule } from "@/engine/gamebook";
import { db } from "@/server/db";
import { CAMPAIGN_INCLUDE, compileCampaign } from "./compile-core";

export { campaignIdFromKey, campaignModuleKey, objectFoundFlag } from "./compile-core";

async function loadCampaign(campaignId: string) {
  return db.campaign.findUnique({ where: { id: campaignId }, include: CAMPAIGN_INCLUDE });
}

/** Kampanyayı yükleyip derler ve doğrular. Sahne adlarıyla okunur hata listesi döner. */
export async function buildCampaignModule(campaignId: string) {
  const c = await loadCampaign(campaignId);
  if (!c) return null;
  const mod = compileCampaign(c);
  const names = new Map(c.scenes.map((s) => [s.id, s.name]));
  const choiceNames = new Map(c.scenes.flatMap((s) => s.choices.map((ch) => [ch.id, ch.label] as const)));
  const pretty = (e: string) =>
    e
      .replace(/sahne ([\w-]+)\/([\w-]+)/g, (_m, sid, cid) => `“${names.get(sid) ?? sid}” › “${choiceNames.get(cid) ?? cid}”`)
      .replace(/sahne ([\w-]+)/g, (_m, sid) => `“${names.get(sid) ?? sid}”`)
      .replace(/(Ulaşılamayan sahne|kırık bağlantı →|Başlangıç sahnesi yok): ([\w-]+)/g, (_m, p, sid) => `${p} “${names.get(sid) ?? sid}”`);
  const errors = c.scenes.length ? validateModule(mod).map(pretty) : ["Kampanyada sahne yok"];
  return { mod, errors, campaign: c, pretty };
}

/** Macera doğrulama raporu (Atölye): yapısal hatalar + tasarım uyarıları, sahne adlarıyla. */
export async function campaignReport(campaignId: string) {
  const built = await buildCampaignModule(campaignId);
  if (!built) return null;
  const c = built.campaign;
  const placed = new Set(c.scenes.flatMap((s) => s.npcs.map((n) => n.npc.id)));
  const report = analyzeModule(built.mod, {
    recommendedLevel: c.recommendedLevel,
    sceneNames: Object.fromEntries(c.scenes.map((s) => [s.id, s.name])),
    unplacedNpcs: c.npcs.filter((n) => !placed.has(n.id)).map((n) => n.id),
  });
  return { ...report, items: report.items.map((i) => ({ ...i, message: built.pretty(i.message) })), status: c.status };
}
