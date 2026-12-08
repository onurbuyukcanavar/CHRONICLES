import { notFound } from "next/navigation";
import { AdventurePlay } from "@/components/adventure/AdventurePlay";
import { GamebookPlay } from "@/components/adventure/GamebookPlay";
import { credentialFor, isProviderId } from "@/ai/registry";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { publicView } from "@/server/dm/state";
import { gamebookView } from "@/server/gamebook/service";

export const metadata = { title: "Macera" };

export default async function AdventureSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const view = await publicView(id, user.id);
  if (!view) notFound();
  if (view.mode === "gamebook") {
    const gb = await gamebookView(user.id, id);
    if (!gb) notFound();
    return <GamebookPlay initial={gb} />;
  }
  // AI DM oturumu başladığı sağlayıcıya sabitlidir: o sağlayıcı hâlâ kullanılabilir mi?
  const s = await db.gameSession.findUnique({ where: { id }, select: { aiProvider: true } });
  const provider = isProviderId(s?.aiProvider) ? s.aiProvider : "anthropic";
  const aiReady = (await credentialFor(user.id, provider)) !== null;
  return <AdventurePlay initial={view} aiReady={aiReady} />;
}
