import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { favoriteSchema, toggleFavorite } from "@/server/codex/service";

/** Favoriyi aç/kapat. */
export const POST = withUser(async (req, user) => {
  const { kind, ref } = await parseBody(req, favoriteSchema);
  return NextResponse.json({ favorite: await toggleFavorite(user.id, kind, ref) });
});
