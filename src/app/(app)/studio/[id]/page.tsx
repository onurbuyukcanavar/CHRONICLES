import { notFound } from "next/navigation";
import { CampaignStudio, type Tab } from "@/components/studio/CampaignStudio";
import { ApiError } from "@/server/api";
import { requireUser } from "@/server/auth";
import { buildCampaignModule } from "@/server/studio/compile";
import { campaignDmView } from "@/server/studio/service";

export const metadata = { title: "Kampanya — DM Stüdyosu" };

const TABS: Tab[] = ["overview", "scenes", "npcs", "quests", "encounters", "workshop", "report", "sessions"];

export default async function CampaignPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  const { tab } = await searchParams;
  let view;
  try {
    view = await campaignDmView(user.id, id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const built = await buildCampaignModule(id);
  return <CampaignStudio view={{ ...view, errors: built?.errors ?? [] }} initialTab={TABS.includes(tab as Tab) ? (tab as Tab) : "scenes"} />;
}
