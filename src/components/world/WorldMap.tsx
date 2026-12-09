"use client";
// Etkileşimli dünya haritası (SVG). Görsel katman (parşömen zemin), koordinatlar ve oyun verisi ayrıdır;
// ileride özel çizilmiş harita görseli zemine eklenebilir. Oyuncu modunda keşfedilmemiş alanlar sis altında kalır.
import { useId, useRef, useState } from "react";
import {
  Anchor, Beer, Building2, Castle, Church, Columns3, EyeOff, Footprints, Gem, House, Landmark, MapPin, Mountain, Skull, Tent, Trees, Waves, type LucideIcon,
} from "lucide-react";
import { fogRadius } from "@/engine/map";

export const KIND_ICONS: Record<string, LucideIcon> = {
  city: Building2, village: House, castle: Castle, inn: Beer, temple: Church, dungeon: Skull, forest: Trees, mountain: Mountain,
  river: Waves, port: Anchor, cave: Footprints, landmark: Landmark, ruin: Columns3, camp: Tent, secret: Gem,
};

export interface MapPoint {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  /** Oyuncu modunda keşif düzeyi */
  level?: "discovered" | "known";
  /** DM modunda gizli mekân */
  hidden?: boolean;
}
export interface MapEdge {
  id: string;
  from: string;
  to: string;
  kind: string;
  hidden?: boolean;
}

const LINK_STYLE: Record<string, { stroke: string; dash?: string; width: number }> = {
  road: { stroke: "#8a6f3e", width: 3 },
  trail: { stroke: "#8a6f3e", dash: "6 6", width: 2 },
  river: { stroke: "#4f7ea8", width: 4 },
  sea: { stroke: "#4f7ea8", dash: "2 8", width: 3 },
  "secret-passage": { stroke: "#7b6bb5", dash: "3 5", width: 2 },
  portal: { stroke: "#7f8fe0", dash: "10 4", width: 2 },
};

export function WorldMap({
  width, height, points, edges, mode, selectedId, currentId, onSelect, onMove, onCanvasClick, className, ariaLabel,
}: {
  width: number;
  height: number;
  points: MapPoint[];
  edges: MapEdge[];
  mode: "player" | "dm";
  selectedId?: string | null;
  /** Kahramanın bulunduğu mekân */
  currentId?: string | null;
  onSelect?: (id: string) => void;
  /** DM: işaret sürüklendi */
  onMove?: (id: string, x: number, y: number) => void;
  /** DM: boş alana tıklandı */
  onCanvasClick?: (x: number, y: number) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const uid = useId().replace(/:/g, "");
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ id: string; x: number; y: number; moved: boolean } | null>(null);
  const byId = new Map(points.map((p) => [p.id, drag && drag.id === p.id ? { ...p, x: drag.x, y: drag.y } : p]));

  function toMap(e: React.PointerEvent | React.MouseEvent) {
    const svg = svgRef.current!;
    const r = svg.getBoundingClientRect();
    return { x: Math.round(((e.clientX - r.left) / r.width) * width), y: Math.round(((e.clientY - r.top) / r.height) * height) };
  }

  const scale = width / 1000;
  // Küçük ekranlarda okunabilirlik için işaretler ve etiketler biraz büyük tutulur
  const iconSize = 26 * scale;

  return (
    <svg
      ref={svgRef}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={ariaLabel ?? "Harita"}
      className={className ?? "block h-auto w-full touch-none select-none rounded-lg"}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as SVGElement).dataset?.bg) {
          const p = toMap(e);
          onCanvasClick?.(p.x, p.y);
        }
      }}
      onPointerMove={(e) => {
        if (!drag) return;
        const p = toMap(e);
        setDrag({ ...drag, x: Math.min(width, Math.max(0, p.x)), y: Math.min(height, Math.max(0, p.y)), moved: true });
      }}
      onPointerUp={() => {
        if (drag?.moved) onMove?.(drag.id, drag.x, drag.y);
        setDrag(null);
      }}
      onPointerLeave={() => setDrag(null)}
    >
      <defs>
        <radialGradient id={`parch-${uid}`} cx="50%" cy="45%" r="75%">
          <stop offset="0%" stopColor="#d9c9a3" />
          <stop offset="70%" stopColor="#bba67c" />
          <stop offset="100%" stopColor="#7d6a48" />
        </radialGradient>
        <filter id={`grain-${uid}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 0.35  0 0 0 0 0.27  0 0 0 0 0.16  0 0 0 0.18 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <radialGradient id={`fogHole-${uid}`}>
          <stop offset="50%" stopColor="black" />
          <stop offset="100%" stopColor="black" stopOpacity="0" />
        </radialGradient>
        <mask id={`fog-${uid}`}>
          <rect width={width} height={height} fill="white" />
          {points.map((p) => {
            const r = fogRadius(p.level ?? "known", width, height);
            return <circle key={p.id} cx={p.x} cy={p.y} r={r} fill={`url(#fogHole-${uid})`} />;
          })}
        </mask>
        <filter id={`fogBlur-${uid}`}>
          <feTurbulence type="fractalNoise" baseFrequency="0.012" numOctaves="3" seed="3" />
          <feColorMatrix values="0 0 0 0 0.09  0 0 0 0 0.07  0 0 0 0 0.06  0 0 0 0.96 0" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
      </defs>

      {/* görsel katman */}
      <rect data-bg="1" width={width} height={height} fill={`url(#parch-${uid})`} />
      <rect data-bg="1" width={width} height={height} filter={`url(#grain-${uid})`} />
      <rect data-bg="1" x={8 * scale} y={8 * scale} width={width - 16 * scale} height={height - 16 * scale} fill="none" stroke="#5a4734" strokeWidth={2 * scale} rx={6 * scale} />
      <Compass x={width - 70 * scale} y={height - 70 * scale} s={scale} />

      {/* bağlantılar */}
      {edges.map((k) => {
        const a = byId.get(k.from);
        const b = byId.get(k.to);
        if (!a || !b) return null;
        const st = LINK_STYLE[k.kind] ?? LINK_STYLE.road;
        return (
          <line
            pointerEvents="none"
            key={k.id} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
            stroke={st.stroke} strokeWidth={st.width * scale} strokeDasharray={st.dash} strokeLinecap="round" opacity={k.hidden ? 0.5 : 0.85}
          />
        );
      })}

      {/* sis perdesi (yalnızca oyuncu) */}
      {mode === "player" && (
        <g mask={`url(#fog-${uid})`} pointerEvents="none">
          <rect width={width} height={height} fill="#16120f" opacity={0.93} />
          <rect width={width} height={height} filter={`url(#fogBlur-${uid})`} opacity={0.6} />
        </g>
      )}

      {/* mekânlar */}
      {[...byId.values()].map((p) => {
        const Icon = KIND_ICONS[p.kind] ?? MapPin;
        const sel = p.id === selectedId;
        const here = p.id === currentId;
        const partial = mode === "player" && p.level === "discovered";
        return (
          <g
            key={p.id}
            transform={`translate(${p.x} ${p.y})`}
            className={onSelect || onMove ? "cursor-pointer" : undefined}
            role="button"
            tabIndex={0}
            aria-label={`${p.name}${p.hidden ? " (gizli)" : ""}${partial ? " (keşfedilmiş)" : ""}`}
            aria-pressed={sel}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onSelect?.(p.id);
              }
            }}
            onPointerDown={(e) => {
              e.stopPropagation();
              if (onMove) {
                (e.target as Element).setPointerCapture?.(e.pointerId);
                setDrag({ id: p.id, x: p.x, y: p.y, moved: false });
              }
            }}
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.(p.id);
            }}
          >
            {here && <circle r={28 * scale} fill="none" stroke="#c4362b" strokeWidth={2.5 * scale} className="animate-pulse" />}
            <circle r={20 * scale} fill={sel ? "#e6c47e" : partial ? "#a8998a" : "#2d241d"} stroke={p.hidden ? "#7b6bb5" : sel ? "#6b1d29" : "#c9a45c"} strokeWidth={2 * scale} strokeDasharray={p.hidden ? `${4 * scale} ${3 * scale}` : undefined} />
            <Icon x={-iconSize / 2} y={-iconSize / 2} width={iconSize} height={iconSize} color={sel || partial ? "#2d241d" : "#e6c47e"} strokeWidth={2} />
            {p.hidden && <EyeOff x={10 * scale} y={-22 * scale} width={13 * scale} height={13 * scale} color="#7b6bb5" />}
            <text
              y={40 * scale} textAnchor="middle" fontSize={20 * scale} fontFamily="var(--font-display)" fill="#2a1f16"
              stroke="#d9c9a3" strokeWidth={3.5 * scale} paintOrder="stroke" fontStyle={partial ? "italic" : undefined}
            >
              {p.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function Compass({ x, y, s }: { x: number; y: number; s: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={0.7} pointerEvents="none">
      <circle r={34} fill="none" stroke="#5a4734" strokeWidth={1.5} />
      <path d="M0 -30 L7 0 L0 30 L-7 0 Z" fill="#5a4734" />
      <path d="M-30 0 L0 -7 L30 0 L0 7 Z" fill="#8a6f3e" />
      <text y={-38} textAnchor="middle" fontSize={13} fill="#5a4734" fontFamily="var(--font-display)">K</text>
    </g>
  );
}
