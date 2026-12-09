import { NextResponse } from "next/server";
import { withUser } from "@/server/api";
import { deleteLink } from "@/server/world/service";

export const DELETE = withUser<{ params: Promise<{ id: string; linkId: string }> }>(async (_req, user, { params }) => {
  const { id, linkId } = await params;
  await deleteLink(user.id, id, linkId);
  return NextResponse.json({ ok: true });
});
