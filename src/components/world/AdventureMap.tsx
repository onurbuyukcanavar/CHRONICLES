"use client";
// Oyuncunun keşif haritası: yalnızca keşfedilmiş/bilinen mekânlar sunucudan gelir (sis perdesi sunucuda uygulanır).
import { useEffect, useState } from "react";
import { Expand, Map as MapIcon, X } from "lucide-react";
import { Badge, Panel, PanelTitle } from "@/components/ui";
import { LOCATION_KIND_LABELS, type LocationKind } from "@/engine/atmosphere";
import { DISCOVERY_LABELS, type PlayerMapData } from "@/engine/map";
import { WorldMap } from "./WorldMap";

export function AdventureMap({ map, currentId }: { map: PlayerMapData; currentId: string | null }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [big, setBig] = useState(false);
  const sel = map.locations.find((l) => l.id === selected) ?? null;
  const points = map.locations.map((l) => ({ id: l.id, name: l.name, kind: l.kind, x: l.x, y: l.y, level: l.level }));

  useEffect(() => {
    if (!big) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setBig(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [big]);

  const details = sel && (
    <div className="mt-3 rounded-lg border border-line bg-night/50 p-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-display text-parchment">{sel.name}</p>
        <Badge>{LOCATION_KIND_LABELS[sel.kind as LocationKind] ?? sel.kind}</Badge>
        <Badge tone={sel.level === "known" ? "gold" : "default"}>{DISCOVERY_LABELS[sel.level]}</Badge>
        {sel.id === currentId && <Badge tone="bordo">Buradasın</Badge>}
      </div>
      {sel.summary && <p className="mt-1.5 text-text-muted">{sel.summary}</p>}
      {sel.description && <p className="mt-1.5 text-text">{sel.description}</p>}
      {sel.history && <p className="mt-1.5 text-xs italic text-text-muted">{sel.history}</p>}
      {sel.level === "discovered" && <p className="mt-1.5 text-xs text-text-faint">Burayı yalnızca duydun; ayrıntıları ancak gidince öğreneceksin.</p>}
    </div>
  );

  const mapEl = (cls?: string) => (
    <WorldMap
      mode="player" width={map.width} height={map.height} points={points} edges={map.links} selectedId={selected} currentId={currentId}
      onSelect={(id) => setSelected(id === selected ? null : id)} onCanvasClick={() => setSelected(null)} className={cls}
      ariaLabel={`${map.name} — keşif haritası`}
    />
  );

  return (
    <Panel className="p-4">
      <PanelTitle icon={<MapIcon size={14} />} action={<button onClick={() => setBig(true)} className="inline-flex items-center gap-1 text-xs text-gold hover:text-gold-bright"><Expand size={12} />Büyüt</button>}>
        {map.name}
      </PanelTitle>
      {map.locations.length === 0 ? (
        <p className="text-sm text-text-faint">Henüz hiçbir yer keşfetmedin.</p>
      ) : (
        <>
          <div className="overflow-hidden rounded-lg border border-line">{mapEl()}</div>
          {!big && details}
        </>
      )}

      {big && (
        <div role="dialog" aria-modal="true" aria-label={`${map.name} haritası`} className="fixed inset-0 z-50 flex items-center justify-center bg-ink/85 p-3 backdrop-blur-sm animate-fade-in" onClick={() => setBig(false)}>
          <div className="panel panel-ornate max-h-full w-full max-w-5xl overflow-y-auto p-3 sm:p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center justify-between">
              <p className="font-display text-lg text-parchment">{map.name}</p>
              <button aria-label="Kapat" onClick={() => setBig(false)} className="text-text-muted hover:text-gold-bright"><X size={18} /></button>
            </div>
            <div className="overflow-hidden rounded-lg border border-line">{mapEl("block h-auto w-full touch-none select-none")}</div>
            {details}
            <p className="mt-2 text-xs text-text-faint">Sisli alanlar henüz keşfetmediğin yerler. İtalik adlar yalnızca duyduğun mekânlar.</p>
          </div>
        </div>
      )}
    </Panel>
  );
}
