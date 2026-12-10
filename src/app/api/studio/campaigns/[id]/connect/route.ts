import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { connectSchema } from "@/server/studio/schemas";
import { connectScenes } from "@/server/studio/service";

/** Düğüm düzenleyici: iki sahneyi düz bir seçimle bağlar. */
export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const choiceId = await connectScenes(user.id, id, await parseBody(req, connectSchema));
  return NextResponse.json({ choiceId }, { status: 201 });
});
