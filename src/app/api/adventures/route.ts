import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, withUser } from "@/server/api";
import { db } from "@/server/db";
import { createAdventure } from "@/server/dm/session";
import { DIFFICULTIES, TONES } from "@/server/dm/prompt";

const createSchema = z.object({
  characterId: z.string().min(1).max(40),
  title: z.string().trim().min(2).max(80),
  premise: z.string().max(1000).optional(),
  tone: z.enum(Object.keys(TONES) as [keyof typeof TONES, ...(keyof typeof TONES)[]]),
  difficulty: z.enum(Object.keys(DIFFICULTIES) as [keyof typeof DIFFICULTIES, ...(keyof typeof DIFFICULTIES)[]]),
});

export const GET = withUser(async (_req, user) => {
  const sessions = await db.gameSession.findMany({
    where: { ownerId: user.id, mode: "solo" },
    orderBy: { lastPlayedAt: "desc" },
    select: { id: true, title: true, status: true, tone: true, lastPlayedAt: true, character: { select: { id: true, name: true, level: true } } },
  });
  return NextResponse.json({ sessions });
});

export const POST = withUser(async (req, user) => {
  const body = await parseBody(req, createSchema);
  const session = await createAdventure(user.id, body);
  return NextResponse.json({ id: session.id }, { status: 201 });
});
