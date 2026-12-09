import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { createMonster, monsterCatalog, monsterInputSchema } from "@/server/codex/monsters";

export const GET = withUser(async (_req, user) => NextResponse.json({ monsters: await monsterCatalog(user.id) }));

/** Homebrew canavar oluştur (motor doğrulamasından geçer). */
export const POST = withUser(async (req, user) => {
  const input = await parseBody(req, monsterInputSchema);
  return NextResponse.json(await createMonster(user.id, input), { status: 201 });
});
