import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, parseBody, withUser } from "@/server/api";
import { serverRng } from "@/server/crypto";
import { DiceNotationError, rollD20, rollNotation } from "@/engine/dice";
import { db } from "@/server/db";

const schema = z.object({
  notation: z.string().trim().min(1).max(64),
  reason: z.string().trim().max(120).optional(),
  rollType: z.enum(["check", "save", "attack", "damage", "initiative", "death", "hitdie", "custom"]).default("custom"),
  advantage: z.enum(["none", "advantage", "disadvantage"]).default("none"),
  targetDc: z.number().int().min(1).max(40).optional(),
  characterId: z.string().max(40).optional(),
  isHidden: z.boolean().default(false),
});

/** Tüm gerçek atışlar sunucuda yapılır ve kaydedilir. */
export const POST = withUser(async (req, user) => {
  const body = await parseBody(req, schema);
  let actor = user.displayName;
  if (body.characterId) {
    const c = await db.character.findFirst({ where: { id: body.characterId, ownerId: user.id }, select: { name: true } });
    if (!c) throw new ApiError(404, "Karakter bulunamadı");
    actor = c.name;
  }

  try {
    // "1d20+X" biçimindeki d20 testlerinde avantaj/dezavantaj uygulanır
    const d20 = body.notation.replace(/\s+/g, "").match(/^1?d20([+-]\d+)?$/i);
    let rolls: { die: number; results: number[]; kept: number[] }[];
    let total: number;
    let modifier = 0;
    let natural: number | null = null;
    if (d20) {
      modifier = d20[1] ? parseInt(d20[1], 10) : 0;
      const r = rollD20(modifier, body.advantage, serverRng);
      rolls = [{ die: 20, results: r.rolls, kept: [r.natural] }];
      total = r.total;
      natural = r.natural;
    } else {
      const r = rollNotation(body.notation, serverRng);
      rolls = r.terms.map((t) => ({ die: t.sides * t.sign, results: t.results, kept: t.kept }));
      total = r.total;
      modifier = r.modifier;
    }
    const success = body.targetDc != null ? total >= body.targetDc : null;
    const saved = await db.diceRoll.create({
      data: {
        userId: user.id, characterId: body.characterId, actor, notation: body.notation, rollType: body.rollType,
        reason: body.reason, advantage: d20 ? body.advantage : "none", rolls, modifier, total, natural,
        targetDc: body.targetDc, success, isHidden: body.isHidden,
      },
    });
    return NextResponse.json({ roll: saved });
  } catch (e) {
    if (e instanceof DiceNotationError) throw new ApiError(400, e.message);
    throw e;
  }
});

export const GET = withUser(async (req, user) => {
  const url = new URL(req.url);
  const characterId = url.searchParams.get("characterId") ?? undefined;
  const rolls = await db.diceRoll.findMany({
    where: { userId: user.id, ...(characterId ? { characterId } : {}) },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
  return NextResponse.json({ rolls });
});
