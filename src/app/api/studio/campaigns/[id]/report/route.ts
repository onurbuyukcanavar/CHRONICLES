import { NextResponse } from "next/server";
import { notFound, withUser } from "@/server/api";
import { campaignReport } from "@/server/studio/compile";
import { getOwnedCampaign } from "@/server/studio/service";

/** Macera doğrulama raporu (yalnızca kampanya sahibi). */
export const GET = withUser<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params;
  await getOwnedCampaign(id, user.id);
  const report = await campaignReport(id);
  if (!report) throw notFound("Kampanya");
  return NextResponse.json(report);
});
