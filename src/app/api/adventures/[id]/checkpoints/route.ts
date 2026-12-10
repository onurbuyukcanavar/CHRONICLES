import { NextResponse } from "next/server";
import { z } from "zod";
import { notFound, parseBody, withUser } from "@/server/api";
import { gamebookCheckpoint, gamebookView } from "@/server/gamebook/service";

type Ctx = { params: Promise<{ id: string }> };

const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("save") }),
  z.object({ type: z.literal("restore"), checkpointId: z.string().min(1).max(60) }),
]);

// Hazır macerada elle kayıt alma ya da bir kayda dönme. Yanıt güncel genel görünümdür.
export const POST = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  await gamebookCheckpoint(user.id, id, await parseBody(req, schema));
  const view = await gamebookView(user.id, id);
  if (!view) throw notFound("Macera");
  return NextResponse.json(view);
});
