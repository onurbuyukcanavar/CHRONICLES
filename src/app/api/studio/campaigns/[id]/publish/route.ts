import { NextResponse } from "next/server";
import { ApiError, withUser } from "@/server/api";
import { db } from "@/server/db";
import { buildCampaignModule } from "@/server/studio/compile";
import { auditStudio, getOwnedCampaign } from "@/server/studio/service";

/** Doğrulamadan geçen kampanya "yayınlanır" ve Solo Macera'da oynanabilir hâle gelir. */
export const POST = withUser<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params;
  await getOwnedCampaign(id, user.id);
  const built = await buildCampaignModule(id);
  if (!built || built.errors.length) throw new ApiError(422, "Kampanya doğrulamadan geçmedi", built?.errors ?? []);
  await db.campaign.update({ where: { id }, data: { status: "published" } });
  await auditStudio(user.id, "campaign.publish", id);
  return NextResponse.json({ ok: true });
});
