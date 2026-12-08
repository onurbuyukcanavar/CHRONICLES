"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Sparkles, Volume2 } from "lucide-react";
import { Badge, Button, Field, Input, Panel, PanelTitle, Select } from "@/components/ui";

type Initial = {
  aiProvider: string; aiModel: string | null; narrationStyle: string; showEnglishTerms: boolean; reduceMotion: boolean;
  masterVolume: number; musicVolume: number; ambientVolume: number; effectsVolume: number;
};

export function SettingsForm({ initial, providers, keyStatus }: { initial: Initial; providers: { id: string; label: string; models: { id: string; label: string }[]; supported: boolean }[]; keyStatus: string | null }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [apiKey, setApiKey] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const provider = providers.find((p) => p.id === s.aiProvider);

  async function save(extra: Record<string, unknown> = {}) {
    setSaving(true);
    setMsg(null);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...s, aiModel: s.aiProvider === "none" ? null : s.aiModel ?? provider?.models[0].id, ...(apiKey ? { apiKey } : {}), ...extra }),
    });
    const json = await res.json().catch(() => ({}));
    setSaving(false);
    if (res.ok) {
      setApiKey("");
      setMsg({ ok: true, text: "Ayarlar kaydedildi" });
      router.refresh();
    } else setMsg({ ok: false, text: [json.error, ...(json.details ?? [])].join(" · ") });
  }

  const vol = (k: keyof Initial, label: string) => (
    <Field label={`${label}: ${s[k]}%`}>
      <input type="range" min={0} max={100} value={s[k] as number} onChange={(e) => setS({ ...s, [k]: Number(e.target.value) })} className="w-full accent-[#c9a45c]" />
    </Field>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Panel ornate className="p-5">
        <PanelTitle icon={<Sparkles size={14} />}>Yapay Zekâ Dungeon Master</PanelTitle>
        <p className="mb-4 text-sm text-text-muted">
          AI çağrıları yalnızca sunucuda yapılır. Kişisel anahtarın AES-256-GCM ile şifrelenerek saklanır ve tarayıcıya asla geri gönderilmez.
          AI yapılandırılmasa da oyun motoru, karakterler ve zarlar çalışmaya devam eder.
        </p>
        <div className="space-y-4">
          <Field label="Sağlayıcı">
            <Select value={s.aiProvider} onChange={(e) => setS({ ...s, aiProvider: e.target.value, aiModel: null })}>
              <option value="none">Kapalı</option>
              {providers.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
            </Select>
          </Field>
          {provider && !provider.supported && (
            <p className="rounded-md border border-ember/40 bg-ember/10 p-3 text-sm text-parchment-dim">
              Bu sağlayıcının AI DM bağdaştırıcısı henüz yazılmadı. Anahtarını saklayabilirsin; ancak Solo Macera şimdilik yalnızca Anthropic Claude ile çalışır.
            </p>
          )}
          {provider && (
            <>
              <Field label="Model">
                <Select value={s.aiModel ?? provider.models[0].id} onChange={(e) => setS({ ...s, aiModel: e.target.value })}>
                  {provider.models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
                </Select>
              </Field>
              <Field label="API anahtarı" hint={keyStatus ? `Şu an: ${keyStatus}` : "Anahtar girilmezse sunucudaki ortam değişkeni kullanılır (varsa)."}>
                <div className="flex gap-2">
                  <Input type="password" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder="Yeni anahtar…" autoComplete="off" />
                  {keyStatus?.startsWith("kişisel") && <Button variant="ghost" onClick={() => save({ removeKey: true })}>Sil</Button>}
                </div>
              </Field>
              <div className="flex items-center gap-2 text-sm">
                <KeyRound size={14} className="text-gold-dim" />
                {keyStatus ? <Badge tone="emerald">Yapılandırıldı</Badge> : <Badge tone="ember">Anahtar bekleniyor</Badge>}
              </div>
            </>
          )}
          <Field label="Anlatım tarzı">
            <Select value={s.narrationStyle} onChange={(e) => setS({ ...s, narrationStyle: e.target.value })}>
              <option value="concise">Kısa ve öz</option>
              <option value="balanced">Dengeli</option>
              <option value="rich">Zengin ve atmosferik</option>
            </Select>
          </Field>
        </div>
      </Panel>

      <div className="space-y-6">
        <Panel className="p-5">
          <PanelTitle icon={<Volume2 size={14} />}>Ses</PanelTitle>
          <p className="mb-4 text-sm text-text-muted">Sesler tarayıcı izinleri nedeniyle yalnızca sen başlattığında çalar (Phase 3 atmosfer motoru).</p>
          <div className="space-y-3">
            {vol("masterVolume", "Ana ses")}
            {vol("musicVolume", "Müzik")}
            {vol("ambientVolume", "Ortam sesleri")}
            {vol("effectsVolume", "Efektler")}
          </div>
        </Panel>
        <Panel className="p-5">
          <PanelTitle>Arayüz</PanelTitle>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={s.showEnglishTerms} onChange={(e) => setS({ ...s, showEnglishTerms: e.target.checked })} className="accent-[#c9a45c]" />
            İngilizce orijinal terimleri göster (ör. Zırh Sınıfı — Armor Class)
          </label>
          <label className="mt-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={s.reduceMotion} onChange={(e) => setS({ ...s, reduceMotion: e.target.checked })} className="accent-[#c9a45c]" />
            Animasyonları azalt
          </label>
        </Panel>
        <div className="flex items-center gap-3">
          <Button onClick={() => save()} disabled={saving}>{saving ? "Kaydediliyor…" : "Ayarları Kaydet"}</Button>
          {msg && <span className={msg.ok ? "text-sm text-emerald" : "text-sm text-danger"}>{msg.text}</span>}
        </div>
      </div>
    </div>
  );
}
