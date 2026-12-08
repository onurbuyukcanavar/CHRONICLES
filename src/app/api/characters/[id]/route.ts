import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, withUser } from "@/server/api";
import { audit, getOwnedCharacter } from "@/server/characters";
import { db } from "@/server/db";

const text = (max: number) => z.string().trim().max(max).nullable().optional();
const patchSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  pronouns: text(40), age: text(40), height: text(40), appearance: text(1000), hair: text(80), eyes: text(80), skin: text(80),
  distinguishingMarks: text(500), description: text(2000), alignment: text(4),
  personalityTraits: text(2000), ideals: text(2000), bonds: text(2000), flaws: text(2000), motivations: text(2000),
  fears: text(2000), family: text(2000), relationships: text(2000), goals: text(2000), backstory: text(10000),
}).strict();

/** Yalnızca anlatısal alanlar düzenlenebilir — mekanik değerler eylem uç noktasından geçer. */
export const PATCH = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const data = await parseBody(req, patchSchema);
  await getOwnedCharacter(id, user.id);
  await db.character.update({ where: { id }, data });
  await audit(user.id, "character.update", id, Object.keys(data));
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params;
  const c = await getOwnedCharacter(id, user.id);
  await db.character.delete({ where: { id } });
  await audit(user.id, "character.delete", id, { name: c.name });
  return NextResponse.json({ ok: true });
});
