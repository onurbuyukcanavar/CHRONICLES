import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { deleteLocation, patchLocationSchema, updateLocation } from "@/server/world/service";

type Ctx = { params: Promise<{ id: string; locationId: string }> };

/** Alan güncelleme ve/veya haritada taşıma (x, y). */
export const PATCH = withUser<Ctx>(async (req, user, { params }) => {
  const { id, locationId } = await params;
  await updateLocation(user.id, id, locationId, await parseBody(req, patchLocationSchema));
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id, locationId } = await params;
  await deleteLocation(user.id, id, locationId);
  return NextResponse.json({ ok: true });
});
