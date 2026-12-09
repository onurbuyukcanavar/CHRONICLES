"use client";
// Macera doğrulama raporu: kopuk sahneler, ulaşılamayan görev/sonlar, eksik tetikleyiciler, çelişkili olaylar,
// mantıksız ödüller, seviye dengesizliği, eksik NPC referansları. Hesaplama tamamen motorda (AI yok).
import { useCallback, useEffect, useState } from "react";
import { AlertOctagon, AlertTriangle, Info, RefreshCw } from "lucide-react";
import { Badge, Button, Stat, cx } from "@/components/ui";
import { REPORT_CATEGORY_LABELS, type AdventureReport, type ReportCategory } from "@/engine/analysis";
import { api, ErrorBox, StudioApiError } from "./shared";
import type { StudioView } from "./types";

type Report = AdventureReport & { status: string };

const SEVERITY = {
  error: { label: "Hata", icon: <AlertOctagon size={14} />, cls: "text-danger" },
  warning: { label: "Uyarı", icon: <AlertTriangle size={14} />, cls: "text-ember" },
  info: { label: "Bilgi", icon: <Info size={14} />, cls: "text-arcane" },
} as const;

export function ReportPanel({ view, onJump }: { view: StudioView; onJump: () => void }) {
  const [report, setReport] = useState<Report | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; details: string[] } | null>(null);
  const [filter, setFilter] = useState<ReportCategory | "all">("all");

  const load = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      setReport(await api<Report>(`/api/studio/campaigns/${view.campaign.id}/report`, "GET"));
    } catch (e) {
      setError({ message: (e as Error).message, details: e instanceof StudioApiError ? e.details : [] });
    } finally {
      setBusy(false);
    }
  }, [view.campaign.id]);

  useEffect(() => {
    void load(); // eslint-disable-line react-hooks/set-state-in-effect
  }, [load, view]);

  const items = report?.items.filter((i) => filter === "all" || i.category === filter) ?? [];
  const cats = report ? (Object.keys(REPORT_CATEGORY_LABELS) as ReportCategory[]).filter((c) => report.items.some((i) => i.category === c)) : [];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div>
          <h2 className="font-display text-xl text-parchment">Doğrulama Raporu</h2>
          <p className="text-sm text-text-muted">Kural motoru maceranı tarar: yapı, görevler, tetikleyiciler, çelişkiler, ödüller, denge, NPC'ler ve sonlar.</p>
        </div>
        <Button variant="ghost" className="ml-auto" disabled={busy} onClick={load}><RefreshCw size={14} className={cx(busy && "animate-spin")} /> Yeniden tara</Button>
      </div>
      <ErrorBox error={error} />
      {report && (
        <>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <Stat label="Oynanabilir" value={report.playable ? "Evet" : "Hayır"} sub={report.counts.error ? `${report.counts.error} hata` : "hata yok"} />
            <Stat label="Sahne" value={report.stats.scenes} sub={`${report.stats.choices} seçenek`} />
            <Stat label="Son" value={`${report.stats.reachableEndings}/${report.stats.endings}`} sub="ulaşılabilir" />
            <Stat label="Görev" value={report.stats.quests} />
            <Stat label="Savaş" value={report.stats.combats} />
            <Stat label="Uyarı" value={report.counts.warning} sub={`${report.counts.info} bilgi notu`} />
          </div>
          {cats.length > 0 && (
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Kategori filtresi">
              <FilterChip active={filter === "all"} onClick={() => setFilter("all")}>Tümü ({report.items.length})</FilterChip>
              {cats.map((c) => <FilterChip key={c} active={filter === c} onClick={() => setFilter(c)}>{REPORT_CATEGORY_LABELS[c]} ({report.items.filter((i) => i.category === c).length})</FilterChip>)}
            </div>
          )}
          {report.items.length === 0 ? (
            <p className="rounded-md border border-emerald/40 bg-emerald/5 p-4 text-sm text-emerald">Sorun bulunmadı. Macera tutarlı görünüyor.</p>
          ) : (
            <ul className="divide-y divide-line rounded-md border border-line">
              {items.map((i, idx) => {
                const s = SEVERITY[i.severity];
                return (
                  <li key={idx} className="flex items-start gap-3 p-3 text-sm">
                    <span className={cx("mt-0.5 flex items-center gap-1", s.cls)}>{s.icon}</span>
                    <div className="min-w-0 flex-1">
                      <p className="text-parchment">{i.message}</p>
                      <p className="text-xs text-text-faint">{s.label} · {REPORT_CATEGORY_LABELS[i.category]}</p>
                    </div>
                    {i.sceneId && <Button variant="ghost" className="h-7 px-2 text-xs" onClick={onJump}>Sahnelere git</Button>}
                  </li>
                );
              })}
            </ul>
          )}
          {report.playable && <Badge tone="emerald">Solo modda tek tıkla oynanabilir — üstteki “Oyna / test et”.</Badge>}
        </>
      )}
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={cx("rounded-full border px-3 py-1 text-xs", active ? "border-gold bg-gold/10 text-parchment" : "border-line text-text-muted hover:text-parchment")}>
      {children}
    </button>
  );
}
