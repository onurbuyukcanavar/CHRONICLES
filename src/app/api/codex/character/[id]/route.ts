import { NextResponse } from "next/server";
import { withUser } from "@/server/api";
import { characterCodex } from "@/server/codex/service";

/** Karakterin maceralarında öğrendiği kadarıyla kodeks (keşfedilmemiş kayıtlar dönmez). */
export const GET = withUser<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params;
  return NextResponse.json(await characterCodex(user.id, id));
});
