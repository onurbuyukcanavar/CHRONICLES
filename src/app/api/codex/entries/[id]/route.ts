import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { deleteEntry, patchEntrySchema, updateEntry } from "@/server/codex/service";

type Ctx = { params: Promise<{ id: string }> };

export const PATCH = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  return NextResponse.json(await updateEntry(user.id, id, await parseBody(req, patchEntrySchema)));
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  await deleteEntry(user.id, id);
  return NextResponse.json({ ok: true });
});
