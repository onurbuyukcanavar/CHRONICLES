import { NextResponse } from "next/server";
import { z } from "zod";
import { notFound, parseBody, withUser } from "@/server/api";
import { db } from "@/server/db";
import { publicView } from "@/server/dm/state";
import { gamebookView } from "@/server/gamebook/service";

type Ctx = { params: Promise<{ id: string }> };

export const GET = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const view = await publicView(id, user.id);
  if (!view) throw notFound("Macera");
  if (view.mode === "gamebook") return NextResponse.json(await gamebookView(user.id, id));
  return NextResponse.json(view);
});

const patchSchema = z.object({ status: z.enum(["active", "completed"]).optional(), title: z.string().trim().min(2).max(80).optional() });

export const PATCH = withUser<Ctx>(async (req, user, { params }) => {
  const { id } = await params;
  const body = await parseBody(req, patchSchema);
  const r = await db.gameSession.updateMany({ where: { id, ownerId: user.id }, data: body });
  if (!r.count) throw notFound("Macera");
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id } = await params;
  const r = await db.gameSession.deleteMany({ where: { id, ownerId: user.id } });
  if (!r.count) throw notFound("Macera");
  await db.auditLog.create({ data: { userId: user.id, action: "adventure.delete", entityType: "GameSession", entityId: id } });
  return NextResponse.json({ ok: true });
});
