import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { createLocation, locationSchema } from "@/server/world/service";

export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const loc = await createLocation(user.id, id, await parseBody(req, locationSchema));
  return NextResponse.json({ id: loc.id }, { status: 201 });
});
