import { NextResponse } from "next/server";
import { parseBody, withUser } from "@/server/api";
import { quickBranch, quickBranchSchema } from "@/server/workshop/service";

/** Hızlı karar: seçili sahneden 2–4 yeni sahneye dallanan seçimler (AI kullanılmaz). */
export const POST = withUser<{ params: Promise<{ id: string }> }>(async (req, user, { params }) => {
  const { id } = await params;
  const body = await parseBody(req, quickBranchSchema);
  return NextResponse.json({ sceneIds: await quickBranch(user.id, id, body) }, { status: 201 });
});
