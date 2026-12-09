"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { BookOpen, Sparkles } from "lucide-react";
import { Button, Field, Input, Select, Textarea, cx } from "@/components/ui";

const DIFFICULTIES = [
  { value: "story", label: "Hikâye odaklı" },
  { value: "normal", label: "Dengeli (önerilen)" },
  { value: "hard", label: "Zorlu" },
];

type ModuleOption = { key: string; title: string; summary: string; levels: string; minutes: number };
type CampaignOption = { id: string; name: string; summary: string; levels: string; scenes: number; draft: boolean };

export function NewAdventureForm({
  characters, tones, modules, aiReady, aiLabel, worlds = [], campaigns = [], initialCampaign,
}: {
  worlds?: { id: string; name: string }[];
  /** DM Stüdyosu kampanyaları (yayınlanmış + test edilen taslak) */
  campaigns?: CampaignOption[];
  initialCampaign?: string;
  characters: { id: string; label: string }[];
  tones: { value: string; label: string }[];
  modules: ModuleOption[];
  aiReady: boolean;
  aiLabel: string | null;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<"gamebook" | "solo">(initialCampaign || !aiReady ? "gamebook" : "solo");
  const [form, setForm] = useState({
    characterId: characters[0]?.id ?? "", title: "", premise: "", tone: "dark", difficulty: "normal",
    moduleKey: initialCampaign ? `campaign:${initialCampaign}` : modules[0]?.key ?? "", worldId: "", campaignId: initialCampaign ?? "",
  });
  const camp = form.moduleKey.startsWith("campaign:") ? campaigns.find((c) => `campaign:${c.id}` === form.moduleKey) : undefined;
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mod = modules.find((m) => m.key === form.moduleKey);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const body =
      mode === "gamebook"
        ? { mode, characterId: form.characterId, moduleKey: form.moduleKey }
        : { mode, characterId: form.characterId, title: form.title, premise: form.premise, tone: form.tone, difficulty: form.difficulty, worldId: form.campaignId ? null : form.worldId || null, campaignId: form.campaignId || null };
    const res = await fetch("/api/adventures", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError([data.error ?? "Macera oluşturulamadı", ...(Array.isArray(data.details) ? data.details.slice(0, 3) : [])].join(" — "));
      setBusy(false);
      return;
    }
    router.push(`/adventure/${data.id}`);
  }

  const tab = (value: "gamebook" | "solo", icon: React.ReactNode, label: string, sub: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === value}
      onClick={() => setMode(value)}
      className={cx(
        "flex flex-1 flex-col items-start gap-0.5 rounded-lg border px-3 py-2 text-left transition-colors",
        mode === value ? "border-gold-dim bg-gold/10 text-parchment" : "border-line text-text-muted hover:border-gold-dim/60",
      )}
    >
      <span className="flex items-center gap-1.5 font-display text-sm">{icon} {label}</span>
      <span className="text-[11px] text-text-faint">{sub}</span>
    </button>
  );

  return (
    <form onSubmit={submit} className="space-y-4">
      <div role="tablist" aria-label="Macera türü" className="flex gap-2">
        {tab("gamebook", <BookOpen size={14} />, "Hazır Macera", "AI gerekmez")}
        {tab("solo", <Sparkles size={14} />, "Serbest Macera", aiLabel ? `AI DM · ${aiLabel}` : "AI DM gerekir")}
      </div>

      <Field label="Karakter">
        <Select value={form.characterId} onChange={(e) => setForm({ ...form, characterId: e.target.value })} required>
          {characters.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
        </Select>
      </Field>

      {mode === "gamebook" ? (
        <>
          <Field label="Macera">
            <Select value={form.moduleKey} onChange={(e) => setForm({ ...form, moduleKey: e.target.value })}>
              <optgroup label="Hazır maceralar">
                {modules.map((m) => <option key={m.key} value={m.key}>{m.title}</option>)}
              </optgroup>
              {campaigns.length > 0 && (
                <optgroup label="Kampanyalarım (DM Stüdyosu)">
                  {campaigns.map((c) => <option key={c.id} value={`campaign:${c.id}`}>{c.name}{c.draft ? " (taslak — test)" : ""}</option>)}
                </optgroup>
              )}
            </Select>
          </Field>
          {camp && (
            <div className="rounded-lg border border-line bg-night/40 p-3 text-sm">
              <p className="text-parchment-dim">{camp.summary || "Stüdyo'da hazırladığın kampanya."}</p>
              <p className="mt-2 text-[11px] text-text-faint">Önerilen seviye {camp.levels} · {camp.scenes} sahne · Canlı DM panelinden yönetebilirsin</p>
            </div>
          )}
          {mod && (
            <div className="rounded-lg border border-line bg-night/40 p-3 text-sm">
              <p className="text-parchment-dim">{mod.summary}</p>
              <p className="mt-2 text-[11px] text-text-faint">Seviye {mod.levels} · yaklaşık {mod.minutes} dakika · zarlar, savaş ve günlük oyun motoruyla</p>
            </div>
          )}
        </>
      ) : !aiReady ? (
        <div className="rounded-lg border border-ember/40 bg-ember/10 p-3 text-sm text-parchment-dim">
          Serbest Macera'da hikâyeyi bir AI anlatıcı yönetir. <Link href="/settings" className="text-gold hover:text-gold-bright">Ayarlar</Link>'dan Claude (API anahtarı) ya da bilgisayarında çalışan ücretsiz bir yerel model (Ollama) seç. O zamana kadar Hazır Maceralar'ı oynayabilirsin.
        </div>
      ) : (
        <>
          <Field label="Macera adı">
            <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Kül Vadisi'nin Sırrı" minLength={2} maxLength={80} required />
          </Field>
          {campaigns.length > 0 && (
            <Field label="Kampanya" hint="Seçersen AI DM, Stüdyo'daki sahneleri, NPC'leri ve görevleri hikâye iskeleti olarak kullanır.">
              <Select value={form.campaignId} onChange={(e) => setForm({ ...form, campaignId: e.target.value })}>
                <option value="">Kampanya yok — serbest hikâye</option>
                {campaigns.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </Field>
          )}
          {!form.campaignId && <Field label="Dünya" hint={worlds.length ? "Kendi dünyanı seçersen DM mekânlarını kullanır ve keşfettikçe haritan açılır." : "Dünya Kütüphanesi'nde bir dünya kurarsan burada seçebilirsin."}>
            <Select value={form.worldId} onChange={(e) => setForm({ ...form, worldId: e.target.value })} disabled={!worlds.length}>
              <option value="">DM özgün bir dünya kursun</option>
              {worlds.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
            </Select>
          </Field>}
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
        </>
      )}

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      <Button
        type="submit"
        className="w-full"
        disabled={busy || !form.characterId || (mode === "solo" ? !aiReady || form.title.trim().length < 2 : !form.moduleKey)}
      >
        {busy ? "Hazırlanıyor…" : "Maceraya Başla"}
      </Button>
    </form>
  );
}
