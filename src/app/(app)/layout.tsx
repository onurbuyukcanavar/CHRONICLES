import { AppShell } from "@/components/layout/AppShell";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const settings = await db.userSettings.findUnique({ where: { userId: user.id }, select: { showEnglishTerms: true, reduceMotion: true } });
  // Arayüz tercihleri globals.css'teki [data-*] kurallarıyla uygulanır
  return (
    <div className="contents" data-english-terms={String(settings?.showEnglishTerms ?? true)} data-reduce-motion={String(settings?.reduceMotion ?? false)}>
      <AppShell user={{ displayName: user.displayName, email: user.email }}>{children}</AppShell>
    </div>
  );
}
