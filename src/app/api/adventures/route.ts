import { NextResponse } from "next/server";
import { z } from "zod";
import { parseBody, withUser } from "@/server/api";
import { db } from "@/server/db";
import { createAdventure } from "@/server/dm/session";
import { DIFFICULTIES, TONES } from "@/server/dm/prompt";
import { createGamebook } from "@/server/gamebook/service";

const aiSchema = z.object({
  mode: z.literal("solo").optional(),
  characterId: z.string().min(1).max(40),
  title: z.string().trim().min(2).max(80),
  premise: z.string().max(1000).optional(),
  tone: z.enum(Object.keys(TONES) as [keyof typeof TONES, ...(keyof typeof TONES)[]]),
  difficulty: z.enum(Object.keys(DIFFICULTIES) as [keyof typeof DIFFICULTIES, ...(keyof typeof DIFFICULTIES)[]]),
  /** İsteğe bağlı: kullanıcının kendi dünyası (sahiplik sunucuda doğrulanır) */
  worldId: z.string().min(1).max(40).nullable().optional(),
  /** İsteğe bağlı: DM Stüdyosu kampanyası (AI DM bağlamı) */
  campaignId: z.string().min(1).max(40).nullable().optional(),
});

const gamebookSchema = z.object({
  mode: z.literal("gamebook"),
  characterId: z.string().min(1).max(40),
  moduleKey: z.string().min(1).max(60), // hazır modül anahtarı veya "campaign:<id>"
  title: z.string().trim().min(2).max(80).optional(),
});

const createSchema = z.union([gamebookSchema, aiSchema]);

export const GET = withUser(async (_req, user) => {
  const sessions = await db.gameSession.findMany({
    where: { ownerId: user.id, mode: { in: ["solo", "gamebook"] } },
    orderBy: { lastPlayedAt: "desc" },
    select: { id: true, mode: true, title: true, status: true, tone: true, lastPlayedAt: true, character: { select: { id: true, name: true, level: true } } },
  });
  return NextResponse.json({ sessions });
});

export const POST = withUser(async (req, user) => {
  const body = await parseBody(req, createSchema);
  const session = body.mode === "gamebook" ? await createGamebook(user.id, body) : await createAdventure(user.id, body);
  return NextResponse.json({ id: session.id }, { status: 201 });
});
