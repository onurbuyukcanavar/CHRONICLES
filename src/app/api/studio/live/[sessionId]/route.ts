import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { liveAction, liveActionSchema, liveView } from "@/server/studio/live";

type Ctx = { params: Promise<{ sessionId: string }> };

/** Canlı DM paneli verisi — yalnızca kampanya sahibine (DM sırları dahil). */
export const GET = withUser<Ctx>(async (_req, user, { params }) => {
  const { sessionId } = await params;
  return NextResponse.json(await liveView(user.id, sessionId));
});

/** Canlı müdahale: motor üzerinden uygulanır, DM günlüğüne ve denetim kaydına yazılır. */
export const POST = withUser<Ctx>(async (req, user, { params }) => {
  const { sessionId } = await params;
  const result = await liveAction(user.id, sessionId, await parseBody(req, liveActionSchema));
  return NextResponse.json(result);
});
