import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { createCampaignSchema } from "@/server/studio/schemas";
import { createCampaign, listCampaigns } from "@/server/studio/service";

export const GET = withUser(async (_req, user) => NextResponse.json({ campaigns: await listCampaigns(user.id) }));

export const POST = withUser(async (req, user) => {
  const c = await createCampaign(user.id, await parseBody(req, createCampaignSchema));
  return NextResponse.json({ id: c.id }, { status: 201 });
});
