"use client";
// DM Stüdyosu: sahneye hazır eskizlerden birini seçme.
import { Check } from "lucide-react";
import { cx } from "@/components/ui";
import { SCENE_SKETCHES, SCENE_SKETCH_GROUPS } from "@/content/sketches";
import { SketchSvg } from "./SketchFrame";
import { SCENE_H, SCENE_W, SceneDrawing } from "./scenes";

export function SketchPicker({ value, onChange }: { value: string; onChange: (key: string) => void }) {
  return (
    <div className="mt-3 space-y-3">
      <button type="button" onClick={() => onChange("")} className={cx("rounded-md border px-3 py-1.5 text-xs", !value ? "border-gold bg-gold/10 text-gold" : "border-line text-text-muted hover:border-gold-dim")}>
        Eskiz yok
      </button>
      {SCENE_SKETCH_GROUPS.map((g) => (
        <div key={g.label}>
          <p className="mb-1.5 text-[11px] uppercase tracking-widest text-text-faint">{g.label}</p>
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {g.keys.map((k) => (
              <li key={k}>
                <button
                  type="button"
                  aria-pressed={value === k}
                  onClick={() => onChange(k)}
                  className={cx("group relative block w-full overflow-hidden rounded-md border text-left transition-colors", value === k ? "border-gold ring-1 ring-gold" : "border-line hover:border-gold-dim")}
                >
                  <SketchSvg width={SCENE_W} height={SCENE_H} label={SCENE_SKETCHES[k]} className="block h-auto w-full">
                    <SceneDrawing name={k} />
                  </SketchSvg>
                  <span className="block truncate bg-night/70 px-2 py-1 text-[11px] text-text-muted">{SCENE_SKETCHES[k]}</span>
                  {value === k && <Check size={14} className="absolute right-1.5 top-1.5 rounded-full bg-gold p-0.5 text-night" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
