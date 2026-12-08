import { NextResponse } from "next/server";
import { z } from "zod";
import { notFound, parseBody, withUser } from "@/server/api";
import { gamebookAct, gamebookView } from "@/server/gamebook/service";

type Ctx = { params: Promise<{ id: string }> };

const id40 = z.string().min(1).max(60);
const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("choice"), choiceId: id40 }),
  z.object({ type: z.literal("attack"), targetId: id40, weapon: z.string().max(60).optional(), spellKey: id40.optional(), slotLevel: z.number().int().min(1).max(9).optional() }),
  z.object({ type: z.literal("cast"), spellKey: id40, slotLevel: z.number().int().min(1).max(9).optional(), targetIds: z.array(id40).max(12).optional() }),
  z.object({ type: z.literal("potion") }),
  z.object({ type: z.literal("flee") }),
]);

// Hazır macera eylemi: seçim, savaş eylemi, iksir, kaçış. Tüm zarlar sunucuda atılır; yanıt güncel genel görünümdür.
export const POST = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const action = await parseBody(req, schema);
  if (action.type === "attack" && !action.weapon && !action.spellKey) return NextResponse.json({ error: "Silah veya büyü seç." }, { status: 400 });
  await gamebookAct(user.id, id, action);
  const view = await gamebookView(user.id, id);
  if (!view) throw notFound("Macera");
  return NextResponse.json(view);
});
