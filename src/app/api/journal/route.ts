import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, withUser } from "@/server/api";
import { getOwnedCharacter } from "@/server/characters";
import { db } from "@/server/db";
import { JOURNAL_CATEGORIES } from "@/lib/journal";

const createSchema = z.object({
  characterId: z.string().min(1).max(40),
  title: z.string().trim().min(1).max(100),
  content: z.string().trim().min(1).max(5000),
  category: z.enum(JOURNAL_CATEGORIES).optional(),
  locationName: z.string().trim().max(80).optional(),
});

export const POST = withUser(async (req, user) => {
  const body = await parseBody(req, createSchema);
  await getOwnedCharacter(body.characterId, user.id); // sahiplik
  const entry = await db.journalEntry.create({ data: { ...body, kind: "manual" } });
  return NextResponse.json(entry, { status: 201 });
});
