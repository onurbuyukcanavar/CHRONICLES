"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";

const DIFFICULTIES = [
  { value: "story", label: "Hikâye odaklı" },
  { value: "normal", label: "Dengeli (önerilen)" },
  { value: "hard", label: "Zorlu" },
];

export function NewAdventureForm({ characters, tones, disabled }: { characters: { id: string; label: string }[]; tones: { value: string; label: string }[]; disabled: boolean }) {
  const router = useRouter();
  const [form, setForm] = useState({ characterId: characters[0]?.id ?? "", title: "", premise: "", tone: "dark", difficulty: "normal" });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await fetch("/api/adventures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Macera oluşturulamadı");
      setBusy(false);
      return;
    }
    router.push(`/adventure/${data.id}`);
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field label="Karakter">
        <Select value={form.characterId} onChange={(e) => setForm({ ...form, characterId: e.target.value })} required>
          {characters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
      </Field>
      <Field label="Macera adı">
        <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Kül Vadisi'nin Sırrı" minLength={2} maxLength={80} required />
      </Field>
      <Field label="Fikir (isteğe bağlı)" hint="Boş bırakırsan DM karakterinin geçmişinden yola çıkar.">
        <Textarea rows={3} value={form.premise} onChange={(e) => setForm({ ...form, premise: e.target.value })} maxLength={1000} placeholder="Kayıp bir kervanın izini süren bir paralı asker…" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-1 2xl:grid-cols-2">
        <Field label="Ton">
          <Select value={form.tone} onChange={(e) => setForm({ ...form, tone: e.target.value })}>
            {tones.map((t) => <option key={t.value} value={t.value}>{t.label.split(" — ")[0]}</option>)}
          </Select>
        </Field>
        <Field label="Zorluk">
          <Select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
            {DIFFICULTIES.map((d) => <option key={d.value} value={d.value}>{d.label}</option>)}
          </Select>
        </Field>
      </div>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button type="submit" className="w-full" disabled={disabled || busy || !form.characterId || form.title.trim().length < 2}>
        {busy ? "Hazırlanıyor…" : "Maceraya Başla"}
      </Button>
    </form>
  );
}
