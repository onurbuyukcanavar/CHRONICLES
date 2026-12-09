import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { createWorld, createWorldSchema, listWorlds } from "@/server/world/service";

export const GET = withUser(async (_req, user) => NextResponse.json({ worlds: await listWorlds(user.id) }));

/** Boş dünya ya da hazır şablonun kopyası. */
export const POST = withUser(async (req, user) => {
  const input = await parseBody(req, createWorldSchema);
  const world = await createWorld(user.id, input);
  return NextResponse.json({ id: world.id }, { status: 201 });
});
