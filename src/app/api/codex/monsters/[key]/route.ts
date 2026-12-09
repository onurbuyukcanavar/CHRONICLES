import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { deleteMonster, monsterInputSchema, updateMonster } from "@/server/codex/monsters";

type Ctx = { params: Promise<{ key: string }> };

export const PUT = withUser<Ctx>(async (req, user, { params }) => {
  const { key } = await params;
  return NextResponse.json(await updateMonster(user.id, key, await parseBody(req, monsterInputSchema)));
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { key } = await params;
  await deleteMonster(user.id, key);
  return NextResponse.json({ ok: true });
});
