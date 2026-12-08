import { notFound } from "next/navigation";
import { AdventurePlay } from "@/components/adventure/AdventurePlay";
import { aiStatus } from "@/ai/registry";
import { requireUser } from "@/server/auth";
import { publicView } from "@/server/dm/state";

export const metadata = { title: "Macera" };

export default async function AdventureSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const [view, ai] = await Promise.all([publicView(id, user.id), aiStatus(user.id)]);
  if (!view) notFound();
  return <AdventurePlay initial={view} aiReady={!!(ai.configured && ai.supported)} />;
}
