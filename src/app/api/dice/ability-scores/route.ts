import { NextResponse } from "next/server";
import { withUser } from "@/server/api";
import { serverRng, sign } from "@/server/crypto";
import { rollNotation } from "@/engine/dice";
import { db } from "@/server/db";

/** Karakter oluşturma için 6 × (4d6, en düşüğü at). Havuz imzalanır; istemci değeri değiştiremez. */
export const POST = withUser(async (_req, user) => {
  const rolls = Array.from({ length: 6 }, () => rollNotation("4d6dl1", serverRng));
  const pool = rolls.map((r) => r.total);
  await db.diceRoll.createMany({
    data: rolls.map((r) => ({
      userId: user.id, actor: user.displayName, notation: "4d6dl1", rollType: "custom", reason: "Yetenek puanı atışı",
      rolls: r.terms.map((t) => ({ die: t.sides, results: t.results, kept: t.kept })), total: r.total,
    })),
  });
  return NextResponse.json({
    pool,
    details: rolls.map((r) => ({ results: r.terms[0].results, kept: r.terms[0].kept })),
    signature: sign(`${user.id}:${pool.join(",")}`),
  });
});
