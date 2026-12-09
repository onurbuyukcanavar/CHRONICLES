import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { createEntry, entrySchema, listEntries } from "@/server/codex/service";

export const GET = withUser(async (_req, user) => NextResponse.json({ entries: await listEntries(user.id) }));

export const POST = withUser(async (req, user) => {
  const input = await parseBody(req, entrySchema);
  return NextResponse.json(await createEntry(user.id, input), { status: 201 });
});
