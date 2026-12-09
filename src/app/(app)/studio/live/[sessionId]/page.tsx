import { notFound } from "next/navigation";
import { LivePanel } from "@/components/studio/LivePanel";
import { ApiError } from "@/server/api";
import { requireUser } from "@/server/auth";
import { liveView } from "@/server/studio/live";

export const metadata = { title: "Canlı DM Kontrolü" };

export default async function LivePage({ params }: { params: Promise<{ sessionId: string }> }) {
  const user = await requireUser();
  const { sessionId } = await params;
  let view;
  try {
    view = await liveView(user.id, sessionId);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  // RSC sınırında tarih nesneleri istemci tarafındaki JSON yanıtıyla aynı biçime (string) getirilir
  return <LivePanel sessionId={sessionId} initial={JSON.parse(JSON.stringify(view))} />;
}
