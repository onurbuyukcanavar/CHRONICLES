"use client";
// Atölye ana sayfası: AI ile yeni macera fikri (önizle → seç → kampanya olarak kur).
import { DraftCard, GenerateForm, useDrafts } from "./Workshop";
import { ErrorBox } from "./shared";

export function IdeaLab({ aiReady }: { aiReady: boolean }) {
  const { drafts, error, reload } = useDrafts("?kind=idea");
  const pending = drafts?.filter((d) => d.status === "pending" && !d.campaignId) ?? [];
  if (!aiReady)
    return <p className="rounded-md border border-line p-4 text-sm text-text-muted">AI önerileri için <a className="text-gold hover:underline" href="/settings">Ayarlar</a>'dan Claude, OpenAI ya da yerel model (Ollama) seç. Atölyenin geri kalanı — sahne grafiği, doğrulama raporu, Bestiary, Ansiklopedi — AI olmadan çalışır.</p>;
  return (
    <div className="space-y-4">
      <GenerateForm kinds={["idea"]} campaignId={null} onCreated={reload} />
      <ErrorBox error={error} />
      {pending.map((d) => <DraftCard key={d.id} draft={d} onDone={reload} />)}
    </div>
  );
}
