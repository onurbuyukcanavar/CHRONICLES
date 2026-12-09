import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, withUser } from "@/server/api";
import { WORKSHOP_KINDS } from "@/server/workshop/kinds";
import { generateDraft, generateSchema, listDrafts } from "@/server/workshop/service";

const listQuery = z.object({ campaignId: z.string().max(40).optional(), kind: z.enum(WORKSHOP_KINDS).optional() });

export const GET = withUser(async (req, user) => {
  const q = listQuery.parse(Object.fromEntries(new URL(req.url).searchParams));
  const drafts = await listDrafts(user.id, { ...(q.campaignId ? { campaignId: q.campaignId } : {}), ...(q.kind ? { kinds: [q.kind] } : {}) });
  return NextResponse.json({ drafts });
});

/** AI önerisi üret (taslak olarak saklanır; oyuna eklenmez). */
export const POST = withUser(async (req, user) => {
  const body = await parseBody(req, generateSchema);
  return NextResponse.json(await generateDraft(user.id, body), { status: 201 });
});
