"use client";
// Canlı DM Kontrolü: oturum sürerken sahne/NPC/zar/savaş/görev/envanter/olay/harita müdahaleleri ve gizli notlar.
// Durum her 5 sn'de yenilenir; her müdahale sunucuda motor üzerinden uygulanır ve günlüğe yazılır.
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, BookMarked, Dices, Eye, EyeOff, Flag, Lock, MapPin, NotebookPen, Package, Radio, ScrollText, Sparkles, Swords, UserPlus, Users, Wand2 } from "lucide-react";
import { Badge, Button, Input, Meter, Panel, PanelTitle, Select, Textarea, cx } from "@/components/ui";
import { LOCATION_KIND_LABELS, LOCATION_KINDS } from "@/engine/atmosphere";
import type { Effect } from "@/engine/gamebook";
import { api, EffectsEditor, ErrorBox, StudioApiError, type EffectCtx } from "./shared";
import type { LiveView } from "./types";

export function LivePanel({ sessionId, initial }: { sessionId: string; initial: LiveView }) {
  const [v, setV] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; details: string[] } | null>(null);
  const [flash, setFlash] = useState<string | null>(null);
  const url = `/api/studio/live/${sessionId}`;

  const refresh = useCallback(async () => {
    try {
      setV(await api<LiveView>(url, "GET"));
    } catch {
      /* geçici ağ hatası: bir sonraki turda yeniden denenir */
    }
  }, [url]);

  useEffect(() => {
    const t = setInterval(refresh, 5000);
    return () => clearInterval(t);
  }, [refresh]);

  async function act(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    try {
      const r = await api<{ summary: string }>(url, "POST", body);
      setFlash(r.summary);
      await refresh();
      return true;
    } catch (e) {
      setError({ message: (e as Error).message, details: e instanceof StudioApiError ? e.details : [] });
      return false;
    } finally {
      setBusy(false);
    }
  }

  const gamebook = v.session.mode === "gamebook";
  const ended = v.session.status !== "active";
  const ctx: EffectCtx = {
    quests: v.quests.map((q) => ({ id: q.id, name: q.name, objectives: q.objectives.map((o) => ({ id: o.id, description: o.description })) })),
    npcs: v.npcs.map((n) => ({ id: n.id, name: n.name })),
    places: [],
    flags: (v.flags ?? []).map((f) => ({ key: f.key, label: f.key })),
    codex: v.codex.map((c) => ({ ref: `${c.kind}:${c.id}`, name: c.name })),
  };
  const current = v.scenes.find((s) => s.id === v.session.currentSceneId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <Link href={`/studio/${v.campaign.id}`} className="text-text-faint hover:text-parchment" aria-label="Kampanyaya dön"><ArrowLeft size={18} /></Link>
        <div>
          <p className="flex items-center gap-1.5 text-xs uppercase tracking-widest text-bordo"><Radio size={12} className={cx(!ended && "animate-pulse")} /> Canlı DM Kontrolü</p>
          <h1 className="font-display text-2xl text-parchment">{v.session.title}</h1>
        </div>
        <Badge tone={gamebook ? "gold" : "arcane"}>{gamebook ? "Hazır macera" : "AI DM"}</Badge>
        {ended && <Badge tone="bordo">Bitti</Badge>}
        <Link href={`/adventure/${sessionId}`} className="ml-auto text-sm text-text-muted hover:text-parchment" target="_blank">Oyuncu görünümü ↗</Link>
      </div>
      {flash && <p className="rounded-md border border-emerald/40 bg-emerald/10 px-3 py-2 text-sm text-emerald" role="status">{flash}</p>}
      <ErrorBox error={error} />

      <div className="grid gap-4 xl:grid-cols-[1fr_1fr_360px]">
        {/* Sol: sahne ve hikâye */}
        <div className="space-y-4">
          <Panel className="p-4">
            <PanelTitle icon={<MapPin size={16} />}>Sahne</PanelTitle>
            <p className="font-display text-lg text-parchment">{current?.name ?? v.session.sceneTitle ?? "—"}</p>
            {current?.dmNotes && <p className="mt-2 text-sm text-text-muted"><Lock size={12} className="mr-1 inline" />{current.dmNotes}</p>}
            {current?.hiddenInfo && <p className="mt-1 text-sm text-text-muted"><EyeOff size={12} className="mr-1 inline" />{current.hiddenInfo}</p>}
            {current?.possibleEvents && <p className="mt-1 text-xs text-text-faint">Olası olaylar: {current.possibleEvents}</p>}
            <SceneJump v={v} busy={busy || ended} act={act} />
          </Panel>

          <Panel className="p-4">
            <PanelTitle icon={<Users size={16} />}>NPC'ler</PanelTitle>
            {v.presentNpcs.length > 0 && <p className="mb-2 text-xs text-text-faint">Sahnede: {v.presentNpcs.map((n) => n.name).join(", ")}</p>}
            <ul className="max-h-72 space-y-1 overflow-auto">
              {v.npcs.map((n) => {
                const present = v.presentNpcs.some((p) => p.id === n.id);
                return (
                  <li key={n.id} className="flex flex-wrap items-center gap-2 rounded border border-line/60 px-2 py-1.5 text-sm">
                    <span className={cx("text-parchment", !n.isAlive && "line-through opacity-60")}>{n.name}</span>
                    <Badge tone={n.attitudeValue >= 20 ? "emerald" : n.attitudeValue <= -20 ? "bordo" : "default"}>{n.attitude} {n.attitudeValue}</Badge>
                    <div className="ml-auto flex gap-1">
                      <Button variant="ghost" className="h-7 px-2 text-xs" disabled={busy || ended} onClick={() => act({ type: "attitude", npcId: n.id, delta: -10 })} aria-label={`${n.name} tutumunu düşür`}>−10</Button>
                      <Button variant="ghost" className="h-7 px-2 text-xs" disabled={busy || ended} onClick={() => act({ type: "attitude", npcId: n.id, delta: 10 })} aria-label={`${n.name} tutumunu artır`}>+10</Button>
                      <Button variant={present ? "ghost" : "secondary"} className="h-7 px-2 text-xs" disabled={busy || ended} onClick={() => act({ type: present ? "dismiss_npc" : "call_npc", npcId: n.id })}>{present ? "Çıkar" : "Sahneye çağır"}</Button>
                    </div>
                    {(n.secrets || n.knowledge) && <p className="w-full text-xs text-text-faint">{n.knowledge && `Bilir: ${n.knowledge}`} {n.secrets && `· Sır: ${n.secrets}`}</p>}
                  </li>
                );
              })}
            </ul>
            <AddNpc busy={busy || ended} act={act} />
          </Panel>

          <Panel className="p-4">
            <PanelTitle icon={<ScrollText size={16} />}>Görevler</PanelTitle>
            <ul className="space-y-2">
              {v.quests.map((q) => (
                <li key={q.id} className="rounded border border-line/60 p-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-parchment">{q.name}</span>
                    <Badge tone={q.status === "completed" ? "emerald" : q.status === "failed" ? "bordo" : q.status === "active" ? "gold" : "default"}>{{ unknown: "Bilinmiyor", active: "Aktif", completed: "Tamamlandı", failed: "Başarısız" }[q.status] ?? q.status}</Badge>
                    <Select className="ml-auto h-7 w-32 py-0 text-xs" value="" disabled={busy || ended} onChange={(e) => e.target.value && act({ type: "quest", questId: q.id, status: e.target.value })} aria-label={`${q.name} durumunu değiştir`}>
                      <option value="">durum…</option><option value="active">Başlat</option><option value="completed">Tamamla</option><option value="failed">Başarısız</option>
                    </Select>
                  </div>
                  <ul className="mt-1 space-y-0.5 pl-2">
                    {q.objectives.map((o) => (
                      <li key={o.id} className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={o.done} disabled={o.done || busy || ended} onChange={() => act({ type: "objective", questId: q.id, objectiveId: o.id })} aria-label={`Hedef: ${o.description}`} />
                        <span className={cx(o.done ? "text-text-faint line-through" : "text-text-muted")}>{o.description}{o.hidden && " (gizli)"}</span>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
              {!v.quests.length && <p className="text-sm text-text-faint">Kampanyada görev yok.</p>}
            </ul>
          </Panel>
        </div>

        {/* Orta: kahraman, savaş, eylemler */}
        <div className="space-y-4">
          <Panel className="p-4">
            <PanelTitle>{v.character.name} · Sv {v.character.level}</PanelTitle>
            <div className="flex items-center gap-2 text-sm"><span className="w-16 text-text-muted">CP</span><Meter value={v.character.currentHp} max={v.character.maxHp} className="flex-1" /><span>{v.character.currentHp}/{v.character.maxHp}</span></div>
            <p className="mt-1 text-sm text-text-muted">{v.character.gp} altın · {v.character.xp} XP{v.character.conditions.length ? ` · ${v.character.conditions.join(", ")}` : ""}</p>
            {v.combat && (
              <div className="mt-3 rounded border border-bordo/50 p-2 text-sm">
                <p className="text-bordo">Savaş — tur {v.combat.round}</p>
                {v.combat.combatants.map((c, i) => <p key={i} className={cx("text-xs", c.defeated ? "text-text-faint line-through" : "text-text-muted")}>{c.name}: {c.hp}/{c.maxHp}</p>)}
              </div>
            )}
            <Inventory v={v} busy={busy || ended} act={act} />
          </Panel>

          <Panel className="p-4">
            <PanelTitle icon={<Dices size={16} />}>Zar ve savaş</PanelTitle>
            <DmRoll busy={busy} act={act} />
            <div className="mt-3 flex flex-wrap gap-2">
              {v.encounters.map((e) => (
                <Button key={e.id} variant="secondary" className="h-8 text-xs" disabled={busy || ended || !!v.combat} onClick={() => confirm(`"${e.name}" savaşı başlatılsın mı? (${e.monsters})`) && act({ type: "start_combat", encounterId: e.id })}>
                  <Swords size={12} /> {e.name}
                </Button>
              ))}
              {!v.encounters.length && <p className="text-xs text-text-faint">Karşılaşma yok — Stüdyo’dan ekle.</p>}
            </div>
          </Panel>

          <Panel className="p-4">
            <PanelTitle icon={<Sparkles size={16} />}>Olay tetikle</PanelTitle>
            <TriggerEvent busy={busy || ended} act={act} ctx={ctx} gamebook={gamebook} />
          </Panel>

          <Panel className="p-4">
            <PanelTitle icon={<BookMarked size={16} />}>Kodeks: bilgi aç</PanelTitle>
            <CodexReveal v={v} busy={busy || ended} act={act} />
          </Panel>

          <Panel className="p-4">
            <PanelTitle icon={<Eye size={16} />}>Oyuncuya özel bilgi</PanelTitle>
            <PrivateInfo busy={busy || ended} act={act} />
          </Panel>

          {v.session.hasWorld && (
            <Panel className="p-4">
              <PanelTitle icon={<MapPin size={16} />}>Haritaya yeni yer</PanelTitle>
              <AddLocation busy={busy || ended} act={act} />
            </Panel>
          )}

          <Panel className="p-4">
            <PanelTitle icon={<Wand2 size={16} />}>Hikâye akışı</PanelTitle>
            {gamebook ? <Flags v={v} busy={busy || ended} act={act} /> : <Directive busy={busy || ended} act={act} />}
            <EndAdventure busy={busy || ended} act={act} />
          </Panel>
        </div>

        {/* Sağ: gizli notlar ve günlük */}
        <div className="space-y-4">
          <Panel className="p-4">
            <PanelTitle icon={<NotebookPen size={16} />}>Gizli DM notu</PanelTitle>
            <DmNote busy={busy} act={act} />
          </Panel>
          <Panel className="p-4">
            <PanelTitle>Oturum günlüğü</PanelTitle>
            <ol className="max-h-[70vh] space-y-1.5 overflow-auto text-xs">
              {v.log.map((e) => (
                <li key={e.id} className={cx("rounded border-l-2 px-2 py-1", e.visibility === "dm" ? "border-bordo bg-bordo/5" : "border-line")}>
                  <span className="text-text-faint">{new Date(e.at).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" })} </span>
                  {e.visibility === "dm" && <Lock size={10} className="mr-1 inline text-bordo" />}
                  <span className="text-text-muted">{e.summary}</span>
                  {e.text && e.visibility === "dm" && e.text !== e.summary && <p className="whitespace-pre-wrap text-parchment">{e.text}</p>}
                </li>
              ))}
            </ol>
          </Panel>
        </div>
      </div>
    </div>
  );
}

type Act = (body: Record<string, unknown>) => Promise<boolean>;

function SceneJump({ v, busy, act }: { v: LiveView; busy: boolean; act: Act }) {
  const [to, setTo] = useState("");
  return (
    <div className="mt-3 flex gap-2">
      <Select className="h-8 flex-1 py-1 text-sm" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Geçilecek sahne">
        <option value="">Sahneye geç…</option>
        {v.scenes.filter((s) => s.id !== v.session.currentSceneId).map((s) => <option key={s.id} value={s.id}>{s.name}{s.endingKind ? " (son)" : ""}</option>)}
      </Select>
      <Button className="h-8 text-xs" disabled={busy || !to || !!v.combat} onClick={async () => (await act({ type: "goto_scene", sceneId: to })) && setTo("")}>Sahneyi değiştir</Button>
    </div>
  );
}

function AddNpc({ busy, act }: { busy: boolean; act: Act }) {
  const [name, setName] = useState("");
  const [occupation, setOccupation] = useState("");
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <Input className="h-8 w-40 py-1 text-sm" value={name} placeholder="Yeni NPC adı" maxLength={80} onChange={(e) => setName(e.target.value)} aria-label="Yeni NPC adı" />
      <Input className="h-8 w-32 py-1 text-sm" value={occupation} placeholder="Meslek" maxLength={80} onChange={(e) => setOccupation(e.target.value)} aria-label="Meslek" />
      <Button variant="secondary" className="h-8 text-xs" disabled={busy || !name.trim()} onClick={async () => (await act({ type: "add_npc", name, ...(occupation.trim() ? { occupation } : {}) })) && (setName(""), setOccupation(""))}>
        <UserPlus size={12} /> Ekle ve çağır
      </Button>
    </div>
  );
}

function Inventory({ v, busy, act }: { v: LiveView; busy: boolean; act: Act }) {
  const [item, setItem] = useState(v.items[0]?.key ?? "");
  const [gold, setGold] = useState(10);
  return (
    <div className="mt-3 space-y-2">
      <p className="flex items-center gap-1 text-xs text-text-faint"><Package size={12} /> Envanter</p>
      <ul className="flex flex-wrap gap-1">
        {v.character.inventory.map((i, n) => (
          <li key={n} className="flex items-center gap-1 rounded border border-line/60 px-1.5 py-0.5 text-xs text-text-muted">
            {i.name}{i.quantity > 1 && ` ×${i.quantity}`}
            {i.key && <button type="button" className="text-text-faint hover:text-danger" disabled={busy} onClick={() => act({ type: "item", itemKey: i.key, quantity: -1 })} aria-label={`${i.name} çıkar`}>−</button>}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2">
        <Select className="h-8 w-44 py-1 text-xs" value={item} onChange={(e) => setItem(e.target.value)} aria-label="Verilecek eşya">{v.items.map((i) => <option key={i.key} value={i.key}>{i.name}</option>)}</Select>
        <Button variant="ghost" className="h-8 text-xs" disabled={busy} onClick={() => act({ type: "item", itemKey: item, quantity: 1 })}>Eşya ver</Button>
        <Input className="h-8 w-20 py-1 text-xs" type="number" value={gold} onChange={(e) => setGold(Number(e.target.value))} aria-label="Altın miktarı" />
        <Button variant="ghost" className="h-8 text-xs" disabled={busy || !gold} onClick={() => act({ type: "gold", amount: gold })}>Altın {gold >= 0 ? "ver" : "al"}</Button>
      </div>
    </div>
  );
}

function DmRoll({ busy, act }: { busy: boolean; act: Act }) {
  const [dice, setDice] = useState("1d20");
  const [label, setLabel] = useState("Rastgele karşılaşma");
  const [secret, setSecret] = useState(true);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input className="h-8 w-20 py-1 text-sm" value={dice} onChange={(e) => setDice(e.target.value)} aria-label="Zar" />
      <Input className="h-8 min-w-32 flex-1 py-1 text-sm" value={label} maxLength={80} onChange={(e) => setLabel(e.target.value)} aria-label="Zar açıklaması" />
      <label className="flex items-center gap-1 text-xs text-text-muted"><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} /> gizli</label>
      <Button className="h-8 text-xs" disabled={busy || !label.trim()} onClick={() => act({ type: "roll", dice, label, secret })}><Dices size={12} /> At</Button>
    </div>
  );
}

function TriggerEvent({ busy, act, ctx, gamebook }: { busy: boolean; act: Act; ctx: EffectCtx; gamebook: boolean }) {
  const [text, setText] = useState("");
  const [effects, setEffects] = useState<Effect[]>([]);
  return (
    <div className="space-y-2">
      <Textarea rows={2} value={text} placeholder="Olay metni — oyuncuya anlatılır (ör. Kapı birden açılıyor…)" onChange={(e) => setText(e.target.value)} aria-label="Olay metni" />
      <EffectsEditor value={effects} onChange={setEffects} ctx={ctx} allowFlags={gamebook} />
      <Button className="h-8 text-xs" disabled={busy || (!text.trim() && !effects.length)} onClick={async () => (await act({ type: "event", ...(text.trim() ? { text } : {}), effects })) && (setText(""), setEffects([]))}>
        <Sparkles size={12} /> Tetikle
      </Button>
    </div>
  );
}

const CODEX_LEVEL_TR: Record<string, string> = { unknown: "Bilinmiyor", heard: "Duyulmuş", partial: "Kısmen biliniyor", discovered: "Keşfedilmiş" };

function CodexReveal({ v, busy, act }: { v: LiveView; busy: boolean; act: Act }) {
  const [ref, setRef] = useState(v.codex[0] ? `${v.codex[0].kind}:${v.codex[0].id}` : "");
  const [level, setLevel] = useState("heard");
  if (!v.codex.length) return <p className="text-xs text-text-faint">Bestiary'de canavar ya da ansiklopedide kayıt yok.</p>;
  const cur = v.codex.find((c) => `${c.kind}:${c.id}` === ref);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Select className="h-8 min-w-40 flex-1 py-1 text-xs" value={ref} onChange={(e) => setRef(e.target.value)} aria-label="Kodeks kaydı">
          <optgroup label="Canavarlar">{v.codex.filter((c) => c.kind === "monster").map((c) => <option key={c.id} value={`monster:${c.id}`}>{c.name} — {CODEX_LEVEL_TR[c.level]}</option>)}</optgroup>
          <optgroup label="Ansiklopedi">{v.codex.filter((c) => c.kind === "entry").map((c) => <option key={c.id} value={`entry:${c.id}`}>{c.name} — {CODEX_LEVEL_TR[c.level]}</option>)}</optgroup>
        </Select>
        <Select className="h-8 w-36 py-1 text-xs" value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Bilgi düzeyi">
          <option value="heard">Duyulmuş</option><option value="partial">Kısmen biliniyor</option><option value="discovered">Keşfedilmiş</option>
        </Select>
        <Button variant="secondary" className="h-8 text-xs" disabled={busy || !cur} onClick={() => cur && act({ type: "codex", kind: cur.kind, id: cur.id, level })}>Aç</Button>
      </div>
      <p className="text-xs text-text-faint">Kahraman bir NPC'den duyduğunda ya da bir şey öğrendiğinde kaydı aç; bilgi yalnızca yükselir.</p>
    </div>
  );
}

function PrivateInfo({ busy, act }: { busy: boolean; act: Act }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <Input className="h-8 py-1 text-sm" value={title} placeholder="Başlık (ör. Bir fısıltı)" maxLength={80} onChange={(e) => setTitle(e.target.value)} aria-label="Bilgi başlığı" />
      <Textarea rows={2} value={text} placeholder="Yalnızca kahramanın bildiği bilgi" onChange={(e) => setText(e.target.value)} aria-label="Bilgi metni" />
      <Button className="h-8 text-xs" disabled={busy || !title.trim() || !text.trim()} onClick={async () => (await act({ type: "private_info", title, text })) && (setTitle(""), setText(""))}>Gönder</Button>
    </div>
  );
}

function AddLocation({ busy, act }: { busy: boolean; act: Act }) {
  const [f, setF] = useState({ name: "", kind: "landmark", summary: "", level: "discovered" });
  return (
    <div className="flex flex-wrap gap-2">
      <Input className="h-8 w-40 py-1 text-sm" value={f.name} placeholder="Mekân adı" maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} aria-label="Mekân adı" />
      <Select className="h-8 w-32 py-1 text-xs" value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} aria-label="Mekân türü">{LOCATION_KINDS.map((k) => <option key={k} value={k}>{LOCATION_KIND_LABELS[k]}</option>)}</Select>
      <Select className="h-8 w-28 py-1 text-xs" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })} aria-label="Keşif düzeyi"><option value="discovered">Keşfedildi</option><option value="known">Biliniyor</option></Select>
      <Input className="h-8 min-w-40 flex-1 py-1 text-sm" value={f.summary} placeholder="Kısa özet" maxLength={300} onChange={(e) => setF({ ...f, summary: e.target.value })} aria-label="Mekân özeti" />
      <Button variant="secondary" className="h-8 text-xs" disabled={busy || !f.name.trim()} onClick={async () => (await act({ type: "add_location", name: f.name, kind: f.kind, level: f.level, ...(f.summary.trim() ? { summary: f.summary } : {}), x: 300 + Math.round(Math.random() * 400), y: 200 + Math.round(Math.random() * 300) })) && setF({ ...f, name: "", summary: "" })}>
        Ekle ve aç
      </Button>
      <p className="w-full text-xs text-text-faint">Mekân haritanın ortasına yakın yerleşir; konumunu Dünya düzenleyicisinden taşıyabilirsin.</p>
    </div>
  );
}

function Flags({ v, busy, act }: { v: LiveView; busy: boolean; act: Act }) {
  const [flag, setFlag] = useState("");
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1">
        {(v.flags ?? []).filter((f) => f.value).map((f) => (
          <button key={f.key} type="button" disabled={busy} onClick={() => act({ type: "flag", flag: f.key, value: false })} className="rounded-full border border-gold/50 px-2 py-0.5 text-xs text-gold hover:border-danger hover:text-danger" title="Kaldır">
            <Flag size={10} className="mr-1 inline" />{f.key} ×
          </button>
        ))}
        {!(v.flags ?? []).length && <p className="text-xs text-text-faint">Henüz bayrak yok.</p>}
      </div>
      <div className="flex gap-2">
        <Input className="h-8 flex-1 py-1 text-sm" value={flag} placeholder="bayrak-adi" onChange={(e) => setFlag(e.target.value.replace(/\s+/g, "-"))} aria-label="Bayrak" />
        <Button variant="secondary" className="h-8 text-xs" disabled={busy || !flag} onClick={async () => (await act({ type: "flag", flag, value: true })) && setFlag("")}>Bayrak kur</Button>
      </div>
      <p className="text-xs text-text-faint">Bayraklar seçeneklerin koşullarını ve koşullu olayları açar/kapatır.</p>
    </div>
  );
}

function Directive({ busy, act }: { busy: boolean; act: Act }) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <Textarea rows={2} value={text} placeholder="AI DM'e talimat (ör. Antagonist bu gece köye saldırsın)" maxLength={1000} onChange={(e) => setText(e.target.value)} aria-label="AI DM talimatı" />
      <Button variant="secondary" className="h-8 text-xs" disabled={busy || !text.trim()} onClick={async () => (await act({ type: "directive", text })) && setText("")}>Talimatı gönder</Button>
      <p className="text-xs text-text-faint">AI DM bu talimatı oyuncunun bir sonraki eyleminde görür; oyuncu görmez.</p>
    </div>
  );
}

function EndAdventure({ busy, act }: { busy: boolean; act: Act }) {
  const [kind, setKind] = useState("victory");
  const [title, setTitle] = useState("");
  return (
    <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-3">
      <Select className="h-8 w-28 py-1 text-xs" value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Son türü"><option value="victory">Zafer</option><option value="defeat">Yenilgi</option><option value="neutral">Nötr</option></Select>
      <Input className="h-8 min-w-32 flex-1 py-1 text-sm" value={title} placeholder="Son başlığı" maxLength={80} onChange={(e) => setTitle(e.target.value)} aria-label="Son başlığı" />
      <Button variant="danger" className="h-8 text-xs" disabled={busy || !title.trim()} onClick={() => confirm("Macera bitirilsin mi?") && act({ type: "end", kind, title })}>Macerayı bitir</Button>
    </div>
  );
}

function DmNote({ busy, act }: { busy: boolean; act: Act }) {
  const [text, setText] = useState("");
  return (
    <div className="space-y-2">
      <Textarea rows={3} value={text} placeholder="Yalnızca sen görürsün" maxLength={2000} onChange={(e) => setText(e.target.value)} aria-label="Gizli not" />
      <Button variant="secondary" className="h-8 text-xs" disabled={busy || !text.trim()} onClick={async () => (await act({ type: "dm_note", text })) && setText("")}><Lock size={12} /> Not al</Button>
    </div>
  );
}
