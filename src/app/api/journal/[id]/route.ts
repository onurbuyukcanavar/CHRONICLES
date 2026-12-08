import { NextResponse } from "next/server";
import { z } from "zod";
import { notFound, parseBody, withUser } from "@/server/api";
import { db } from "@/server/db";

type Ctx = { params: Promise<{ id: string }> };

/** Girdinin sahibi, bağlı karakterin sahibidir. */
async function ownedEntry(id: string, userId: string) {
  const e = await db.journalEntry.findFirst({ where: { id, character: { ownerId: userId } } });
  if (!e) throw notFound("Günlük girdisi");
  return e;
}

const patchSchema = z.object({
  title: z.string().trim().min(1).max(100).optional(),
  content: z.string().trim().min(1).max(5000).optional(),
  isPinned: z.boolean().optional(),
});

export const PATCH = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const body = await parseBody(req, patchSchema);
  await ownedEntry(id, user.id);
  const entry = await db.journalEntry.update({ where: { id }, data: body });
  return NextResponse.json(entry);
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  await ownedEntry(id, user.id);
  await db.journalEntry.delete({ where: { id } });
  return NextResponse.json({ ok: true });
});
