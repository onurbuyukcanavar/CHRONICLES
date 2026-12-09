import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { createLink, linkSchema } from "@/server/world/service";

export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const link = await createLink(user.id, id, await parseBody(req, linkSchema));
  return NextResponse.json({ id: link.id }, { status: 201 });
});
