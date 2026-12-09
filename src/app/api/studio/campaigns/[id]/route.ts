import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { buildCampaignModule } from "@/server/studio/compile";
import { patchCampaignSchema } from "@/server/studio/schemas";
import { campaignDmView, deleteCampaign, updateCampaign } from "@/server/studio/service";

type Ctx = { params: Promise<{ id: string }> };

/** Yalnızca sahibine: sırlar dahil tam kampanya + doğrulama sonucu. */
export const GET = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const view = await campaignDmView(user.id, id);
  const built = await buildCampaignModule(id);
  return NextResponse.json({ ...view, errors: built?.errors ?? [] });
});

export const PATCH = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  await updateCampaign(user.id, id, await parseBody(req, patchCampaignSchema));
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  await deleteCampaign(user.id, id);
  return NextResponse.json({ ok: true });
});
