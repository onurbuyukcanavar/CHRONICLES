"use client";
// Sahne bağlantı grafiği: sahneler sürüklenebilir kutular, seçimler ve koşullu olaylar oklar.
// Konumlar (nodeX/nodeY) kaydedilir. Dallanan kararlar "Hızlı karar" ve Atölye'nin "Alternatif yollar" önerisiyle eklenir.
import { useRef, useState } from "react";
import { cx } from "@/components/ui";

export interface GraphScene {
  id: string;
  name: string;
  isStart: boolean;
  endingKind: string | null;
  nodeX: number | null;
  nodeY: number | null;
  edges: { to: string; label: string; kind: "plain" | "success" | "failure" | "victory" | "defeat" | "flee" | "trigger" }[];
}

const W = 168;
const H = 52;
const EDGE_COLORS: Record<GraphScene["edges"][number]["kind"], string> = {
  plain: "var(--color-gold-dim, #8a7444)",
  success: "var(--color-emerald, #3f8f6b)",
  failure: "var(--color-ember, #b8643a)",
  victory: "var(--color-emerald, #3f8f6b)",
  defeat: "var(--color-bordo, #7a2a33)",
  flee: "var(--color-text-faint, #777)",
  trigger: "var(--color-arcane, #6f62b8)",
};

export function defaultPos(i: number) {
  return { x: 40 + (i % 4) * 220, y: 40 + Math.floor(i / 4) * 110 };
}

export function SceneGraph({ scenes, selected, onSelect, onMove }: { scenes: GraphScene[]; selected: string | null; onSelect: (id: string) => void; onMove: (id: string, x: number, y: number) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ id: string; dx: number; dy: number; moved: boolean } | null>(null);
  const [local, setLocal] = useState<Record<string, { x: number; y: number }>>({});
  const pos = (s: GraphScene, i: number) => local[s.id] ?? (s.nodeX != null && s.nodeY != null ? { x: s.nodeX, y: s.nodeY } : defaultPos(i));
  const positions = new Map(scenes.map((s, i) => [s.id, pos(s, i)]));
  const width = Math.max(900, ...[...positions.values()].map((p) => p.x + W + 40));
  const height = Math.max(320, ...[...positions.values()].map((p) => p.y + H + 40));

  function toSvg(e: React.PointerEvent) {
    const svg = svgRef.current!;
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM()!.inverse());
  }

  // Aynı iki sahne arasındaki çoklu okları ayırmak için sayaç
  const pairCount = new Map<string, number>();

  return (
    <div className="overflow-auto rounded-md border border-line bg-[radial-gradient(circle_at_1px_1px,rgba(200,170,110,0.08)_1px,transparent_0)] [background-size:22px_22px]">
      <svg
        ref={svgRef}
        width={width}
        height={height}
        className="touch-none select-none"
        onPointerMove={(e) => {
          if (!drag) return;
          const p = toSvg(e);
          setLocal((l) => ({ ...l, [drag.id]: { x: Math.max(0, Math.round(p.x - drag.dx)), y: Math.max(0, Math.round(p.y - drag.dy)) } }));
          if (!drag.moved) setDrag({ ...drag, moved: true });
        }}
        onPointerUp={() => {
          if (drag?.moved && local[drag.id]) onMove(drag.id, local[drag.id].x, local[drag.id].y);
          else if (drag) onSelect(drag.id);
          setDrag(null);
        }}
        onPointerLeave={() => setDrag(null)}
        role="img"
        aria-label="Sahne bağlantı grafiği"
      >
        <defs>
          {Object.entries(EDGE_COLORS).map(([k, c]) => (
            <marker key={k} id={`arrow-${k}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" fill={c} />
            </marker>
          ))}
        </defs>
        {scenes.flatMap((s) =>
          s.edges.map((e, i) => {
            const a = positions.get(s.id);
            const b = positions.get(e.to);
            if (!a || !b) return null;
            const key = `${s.id}>${e.to}`;
            const n = pairCount.get(key) ?? 0;
            pairCount.set(key, n + 1);
            const x1 = a.x + W / 2, y1 = a.y + H / 2, x2 = b.x + W / 2, y2 = b.y + H / 2;
            // Kutunun kenarında bitir
            const dx = x2 - x1, dy = y2 - y1;
            const t = Math.min(Math.abs((W / 2 + 4) / (dx || 1e-6)), Math.abs((H / 2 + 4) / (dy || 1e-6)));
            const ex = x2 - dx * Math.min(t, 0.5), ey = y2 - dy * Math.min(t, 0.5);
            const bend = 30 + n * 22;
            const nx = -dy / (Math.hypot(dx, dy) || 1), ny = dx / (Math.hypot(dx, dy) || 1);
            const cx = (x1 + ex) / 2 + nx * bend, cy = (y1 + ey) / 2 + ny * bend;
            return (
              <g key={`${s.id}-${i}`} pointerEvents="none">
                <path d={`M${x1},${y1} Q${cx},${cy} ${ex},${ey}`} fill="none" stroke={EDGE_COLORS[e.kind]} strokeWidth={1.6} strokeDasharray={e.kind === "trigger" ? "4 3" : e.kind === "failure" || e.kind === "flee" ? "6 3" : undefined} markerEnd={`url(#arrow-${e.kind})`} opacity={0.85} />
                <title>{e.label}</title>
              </g>
            );
          }),
        )}
        {scenes.map((s) => {
          const p = positions.get(s.id)!;
          const sel = s.id === selected;
          return (
            <g
              key={s.id}
              transform={`translate(${p.x},${p.y})`}
              className="cursor-grab"
              onPointerDown={(e) => {
                (e.target as Element).setPointerCapture?.(e.pointerId);
                const q = toSvg(e);
                setDrag({ id: s.id, dx: q.x - p.x, dy: q.y - p.y, moved: false });
              }}
              data-scene={s.id}
            >
              <rect
                width={W}
                height={H}
                rx={8}
                className={cx("fill-surface", sel ? "stroke-gold-bright" : s.isStart ? "stroke-gold" : s.endingKind === "victory" ? "stroke-emerald" : s.endingKind === "defeat" ? "stroke-bordo" : s.endingKind ? "stroke-text-faint" : "stroke-line")}
                strokeWidth={sel ? 2.5 : s.isStart || s.endingKind ? 2 : 1.2}
              />
              <text x={10} y={20} className="fill-parchment text-[13px] font-medium">{s.name.length > 20 ? s.name.slice(0, 19) + "…" : s.name}</text>
              <text x={10} y={38} className="fill-text-faint text-[10px]">
                {s.isStart ? "Başlangıç · " : ""}{s.endingKind ? `Son (${s.endingKind === "victory" ? "zafer" : s.endingKind === "defeat" ? "yenilgi" : "nötr"})` : `${s.edges.length} çıkış`}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
