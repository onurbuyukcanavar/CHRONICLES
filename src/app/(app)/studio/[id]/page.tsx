import { notFound } from "next/navigation";
import { CampaignStudio } from "@/components/studio/CampaignStudio";
import { ApiError } from "@/server/api";
import { requireUser } from "@/server/auth";
import { buildCampaignModule } from "@/server/studio/compile";
import { campaignDmView } from "@/server/studio/service";

export const metadata = { title: "Kampanya — DM Stüdyosu" };

export default async function CampaignPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  let view;
  try {
    view = await campaignDmView(user.id, id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const built = await buildCampaignModule(id);
  return <CampaignStudio view={{ ...view, errors: built?.errors ?? [] }} />;
}
