"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, RefreshCw, Sparkles, Volume2 } from "lucide-react";
import { Badge, Button, Field, Input, Panel, PanelTitle, Select } from "@/components/ui";

type Initial = {
  aiProvider: string; aiModel: string | null; narrationStyle: string; showEnglishTerms: boolean; reduceMotion: boolean;
  masterVolume: number; musicVolume: number; ambientVolume: number; effectsVolume: number;
};

type ProviderOption = { id: string; label: string; models: { id: string; label: string }[]; supported: boolean; local: boolean };
type LocalModels = { state: "loading" } | { state: "ready"; reachable: boolean; models: { id: string; label: string; slow?: boolean; tools?: boolean }[] };

export function SettingsForm({ initial, providers, keyStatus }: { initial: Initial; providers: ProviderOption[]; keyStatus: string | null }) {
  const router = useRouter();
  const [s, setS] = useState(initial);
  const [apiKey, setApiKey] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [local, setLocal] = useState<LocalModels | null>(null);
  const provider = providers.find((p) => p.id === s.aiProvider);
  const models = provider?.local ? (local?.state === "ready" ? local.models : []) : provider?.models ?? [];

  const loadLocal = useCallback(async () => {
    setLocal({ state: "loading" });
    const res = await fetch("/api/ai/ollama/models").catch(() => null);
    const data = res?.ok ? ((await res.json()) as { reachable: boolean; models: { id: string; label: string; slow?: boolean; tools?: boolean }[] }) : { reachable: false, models: [] };
    setLocal({ state: "ready", ...data });
  }, []);

  useEffect(() => {
    if (provider?.local && !local) void loadLocal();
  }, [provider?.local, local, loadLocal]);

  async function save(extra: Record<string, unknown> = {}) {
    setSaving(true);
    setMsg(null);
    const res = await fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...s, aiModel: s.aiProvider === "none" ? null : s.aiModel ?? models[0]?.id ?? null, ...(apiKey && !provider?.local ? { apiKey } : {}), ...extra }),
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
          Serbest Macera'da anlatıcı olarak Claude'u, OpenAI'ı ya da bilgisayarında çalışan ücretsiz bir yerel modeli (Ollama) kullanabilirsin.
          AI çağrıları yalnızca sunucuda yapılır; kişisel anahtarın AES-256-GCM ile şifrelenerek saklanır ve tarayıcıya asla geri gönderilmez.
          AI kapalıyken de <strong className="text-parchment">Hazır Maceralar</strong>, karakterler ve zarlar tam olarak çalışır.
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
              Bu sağlayıcının AI DM bağdaştırıcısı yok. Anahtarını saklayabilirsin; ancak Serbest Macera başka bir sağlayıcıyla çalışır.
            </p>
          )}
          {provider?.local && (
            <div className="space-y-3">
              {local?.state !== "ready" ? (
                <p className="text-sm text-text-muted">Yerel modeller aranıyor…</p>
              ) : !local.reachable ? (
                <div className="rounded-md border border-ember/40 bg-ember/10 p-3 text-sm text-parchment-dim">
                  <p>Ollama'ya ulaşılamadı. Yerel modeli kullanmak için:</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5">
                    <li><a href="https://ollama.com/download" target="_blank" rel="noreferrer" className="text-gold hover:text-gold-bright">ollama.com</a> adresinden Ollama'yı kur ve çalıştır.</li>
                    <li>Araç çağırmayı destekleyen bir model indir, ör. <code className="rounded bg-night px-1">ollama pull qwen3:4b-instruct</code></li>
                    <li>Bu sayfada “Yeniden dene”ye bas.</li>
                  </ol>
                  <Button variant="ghost" className="mt-2" onClick={() => void loadLocal()}><RefreshCw size={14} /> Yeniden dene</Button>
                </div>
              ) : local.models.length === 0 ? (
                <div className="rounded-md border border-ember/40 bg-ember/10 p-3 text-sm text-parchment-dim">
                  Ollama çalışıyor ama yüklü model yok. Örneğin <code className="rounded bg-night px-1">ollama pull qwen3:4b-instruct</code> komutuyla bir model indir.
                  <Button variant="ghost" className="mt-2" onClick={() => void loadLocal()}><RefreshCw size={14} /> Yeniden dene</Button>
                </div>
              ) : (
                <p className="text-xs text-text-faint">Anahtar gerekmez. Küçük yerel modeller kuralları ve araçları Claude kadar tutarlı kullanamayabilir; zar ve mekanikleri yine oyun motoru çözer.</p>
              )}
            </div>
          )}
          {provider && models.length > 0 && (
            <Field label="Model">
              <Select value={s.aiModel && models.some((m) => m.id === s.aiModel) ? s.aiModel : models[0].id} onChange={(e) => setS({ ...s, aiModel: e.target.value })}>
                {models.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </Select>
            </Field>
          )}
          {provider?.local && local?.state === "ready" && (() => {
            const sel = local.models.find((m) => m.id === (s.aiModel ?? local.models[0]?.id));
            if (!sel || (!sel.slow && sel.tools !== false)) return null;
            return (
              <p className="rounded-md border border-ember/40 bg-ember/10 p-3 text-sm text-parchment-dim">
                {sel.tools === false
                  ? "Bu model araç çağırmayı desteklemiyor; AI DM zar ve mekanikleri isteyemez. Araç destekli bir model seç."
                  : "Bu model her yanıttan önce uzun uzun düşünür; sıradan bir bilgisayarda bir yanıt dakikalar sürebilir. Daha hızlı bir deneyim için düşünmeyen sürümü indir:"}{" "}
                {sel.tools !== false && <code className="rounded bg-night px-1">ollama pull qwen3:4b-instruct</code>}
              </p>
            );
          })()}
          {provider && !provider.local && (
            <>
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
          <p className="mb-4 text-sm text-text-muted">Sesler tarayıcı izinleri nedeniyle yalnızca macera ekranında “Sesi aç” dediğinde çalar. Tüm ortam sesleri ve müzik tarayıcıda üretilir; ses dosyası kullanılmaz.</p>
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
