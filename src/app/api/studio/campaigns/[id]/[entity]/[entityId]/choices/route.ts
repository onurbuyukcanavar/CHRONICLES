import { NextResponse } from "next/server";
import { notFound, parseBody, withUser } from "@/server/api";
import { choicesSchema } from "@/server/studio/schemas";
import { replaceChoices } from "@/server/studio/service";

/** Sahnenin oyuncu seçeneklerini (geçişlerini) toptan yazar. */
export const PUT = withUser<{ params: Promise<{ id: string; entity: string; entityId: string }> }>(async (req, user, { params }) => {
  const { id, entity, entityId } = await params;
  if (entity !== "scenes") throw notFound("Kaynak");
  await replaceChoices(user.id, id, entityId, await parseBody(req, choicesSchema));
  return NextResponse.json({ ok: true });
});
