import { withUser } from "@/server/api";
import { ndjsonResponse, prepareAction } from "@/server/dm/session";

/** DM'in istediği zarı at: sunucu RNG'siyle çözülür, sonuç modele iletilir ve anlatım akışla döner. */
export const POST = withUser<{ params: Promise<{ id: string }> }>(async (_req, user, { params }) => {
  const { id } = await params;
  const run = await prepareAction(user.id, id, { kind: "roll" });
  return ndjsonResponse(run);
});
