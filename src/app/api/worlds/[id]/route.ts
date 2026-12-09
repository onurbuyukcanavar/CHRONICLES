import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { deleteWorld, patchWorldSchema, updateWorld, worldDmView } from "@/server/world/service";

type Ctx = { params: Promise<{ id: string }> };

/** Yalnızca sahibine: gizli mekânlar ve sırlar dahil DM görünümü. */
export const GET = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  return NextResponse.json(await worldDmView(user.id, id));
});

export const PATCH = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  await updateWorld(user.id, id, await parseBody(req, patchWorldSchema));
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  await deleteWorld(user.id, id);
  return NextResponse.json({ ok: true });
});
