import { z } from "zod";
import { parseBody, withUser } from "@/server/api";
import { ndjsonResponse, prepareAction } from "@/server/dm/session";

const schema = z.union([z.object({ opening: z.literal(true) }), z.object({ action: z.string().trim().min(1).max(2000) })]);

/** Oyuncu eylemi (veya açılış). Yanıt NDJSON akışıdır: anlatım parçaları, motor olayları, son durum. */
export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const body = await parseBody(req, schema);
  const run = await prepareAction(user.id, id, "opening" in body ? { kind: "opening" } : { kind: "action", text: body.action });
  return ndjsonResponse(run);
});
