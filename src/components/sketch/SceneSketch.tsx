"use client";
// Anlatımın yanında küçük bir defter sayfası gibi duran sahne eskizi; tıklayınca büyür (Esc ya da tıkla: kapat).
import { useEffect, useState } from "react";
import { Maximize2, Pencil, X } from "lucide-react";
import { SCENE_SKETCHES, type SceneSketchKey } from "@/content/sketches";
import { cx } from "@/components/ui";
import { SketchSvg } from "./SketchFrame";
import { SceneDrawing, SCENE_H, SCENE_W } from "./scenes";

export function SceneSketch({ name, className, draw = false }: { name: SceneSketchKey; className?: string; /** Yeni sahnede eskiz çiziliyormuş gibi belirir */ draw?: boolean }) {
  const [open, setOpen] = useState(false);
  const caption = SCENE_SKETCHES[name];

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <figure className={cx(draw ? "sketch-draw" : "animate-rise", className)}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Eskizi büyüt: ${caption}`}
        className="group relative block w-full overflow-hidden rounded-md border border-gold-dim/40 shadow-[0_6px_20px_-10px_rgba(0,0,0,0.8)] transition-transform hover:-rotate-[0.6deg] focus-visible:outline focus-visible:outline-2 focus-visible:outline-gold"
      >
        <SketchSvg width={SCENE_W} height={SCENE_H} label={caption} className="block h-auto w-full">
          <SceneDrawing name={name} />
        </SketchSvg>
        <Maximize2 size={13} className="absolute right-1.5 top-1.5 text-[#2b241c] opacity-0 transition-opacity group-hover:opacity-60" aria-hidden />
      </button>
      <figcaption className="mt-1 flex items-center gap-1 text-[11px] italic text-text-faint">
        <Pencil size={10} aria-hidden /> {caption}
      </figcaption>

      {open && (
        <div role="dialog" aria-modal="true" aria-label={caption} className="fixed inset-0 z-50 grid place-items-center bg-night/85 p-4 backdrop-blur-sm" onClick={() => setOpen(false)}>
          <div className="w-full max-w-4xl animate-rise" onClick={(e) => e.stopPropagation()}>
            <div className="overflow-hidden rounded-lg border border-gold-dim/50 shadow-2xl">
              <SketchSvg width={SCENE_W} height={SCENE_H} label={caption} className="block h-auto w-full">
                <SceneDrawing name={name} />
              </SketchSvg>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm text-text-muted">
              <span className="italic">{caption}</span>
              <button type="button" onClick={() => setOpen(false)} className="inline-flex items-center gap-1 rounded px-2 py-1 hover:text-parchment" autoFocus>
                <X size={14} /> Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </figure>
  );
}
