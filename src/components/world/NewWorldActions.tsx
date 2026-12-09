"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Copy, Plus, X } from "lucide-react";
import { Button, Field, Input, Textarea } from "@/components/ui";

export function NewWorldActions({ templates }: { templates: { key: string; name: string; summary: string; locations: number }[] }) {
  const router = useRouter();
  const [open, setOpen] = useState<null | "blank" | "template">(null);
  const [name, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(body: object) {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/worlds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Dünya oluşturulamadı");
      setBusy(false);
      return;
    }
    router.push(`/worlds/${data.id}`);
  }

  return (
    <div className="relative z-30 flex flex-wrap gap-2">
      <Button variant="secondary" onClick={() => setOpen(open === "template" ? null : "template")}><Copy size={16} />Hazır bölge kopyala</Button>
      <Button onClick={() => setOpen(open === "blank" ? null : "blank")}><Plus size={16} />Yeni Dünya</Button>
      {open && (
        <div className="panel absolute left-0 top-12 z-30 w-[min(92vw,24rem)] sm:left-auto sm:right-0 p-4 shadow-2xl animate-fade-in">
          <div className="mb-3 flex items-center justify-between">
            <p className="font-display text-parchment">{open === "blank" ? "Yeni dünya" : "Hazır bölgeler"}</p>
            <button aria-label="Kapat" onClick={() => setOpen(null)} className="text-text-muted hover:text-gold-bright"><X size={16} /></button>
          </div>
          {open === "blank" ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                create({ name, summary: summary || null });
              }}
            >
              <Field label="Dünya adı"><Input required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. Kül Denizi Kıyıları" /></Field>
              <Field label="Kısa özet"><Textarea maxLength={300} value={summary} onChange={(e) => setSummary(e.target.value)} className="min-h-16" /></Field>
              <Button type="submit" disabled={busy || !name.trim()} className="w-full">Oluştur</Button>
            </form>
          ) : (
            <ul className="space-y-2">
              {templates.map((t) => (
                <li key={t.key} className="rounded-lg border border-line p-3">
                  <p className="font-display text-sm text-parchment">{t.name}</p>
                  <p className="mt-0.5 text-xs text-text-muted">{t.summary}</p>
                  <Button variant="secondary" className="mt-2 w-full" disabled={busy} onClick={() => create({ template: t.key })}>
                    Kopyala ({t.locations} mekân)
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {error && <p className="mt-2 text-xs text-danger" role="alert">{error}</p>}
        </div>
      )}
    </div>
  );
}
