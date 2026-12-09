import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, withUser } from "@/server/api";
import { acceptDraft, acceptSchema, rejectDraft } from "@/server/workshop/service";

const bodySchema = z.discriminatedUnion("action", [
  acceptSchema.extend({ action: z.literal("accept") }),
  z.object({ action: z.literal("reject") }).strict(),
]);

/** Öneriyi (düzenlenmiş hâliyle) kabul et ya da reddet. */
export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const body = await parseBody(req, bodySchema);
  if (body.action === "reject") {
    await rejectDraft(user.id, id);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json(await acceptDraft(user.id, id, { payload: body.payload, ...(body.pick ? { pick: body.pick } : {}) }));
});
