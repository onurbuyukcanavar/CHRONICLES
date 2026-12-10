"use client";
// Hazır macerada kayıt noktaları: elle kaydetme ve bir kayda dönme. Kurallar sunucuda uygulanır; buradaki engeller
// yalnızca düğmeyi kapatıp nedenini göstermek içindir.
import { History, Save } from "lucide-react";
import { Badge, Button, Panel } from "@/components/ui";
import type { GamebookView } from "@/server/gamebook/service";

export type Checkpoint = GamebookView["gamebook"]["checkpoints"][number];

const timeFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export const RESTORE_CONFIRM = "Bu kayda dönülsün mü? Kayıttan sonraki ilerlemen (seçimler, eşyalar, altın, XP, can puanı) kayıttaki hâline döner. Haritada ve kodekste öğrendiklerin ile günlüğün korunur.";

export function CheckpointPanel({ checkpoints, saveBlocked, busy, onSave, onRestore }: {
  checkpoints: Checkpoint[];
  saveBlocked: string | null;
  busy: boolean;
  onSave: () => void;
  onRestore: (cp: Checkpoint) => void;
}) {
  return (
    <Panel className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display flex items-center gap-2 text-sm uppercase tracking-widest text-gold"><History size={14} /> Kayıtlar</p>
        <Button variant="secondary" disabled={busy || !!saveBlocked} title={saveBlocked ?? "İlerlemeni şimdi kaydet"} onClick={onSave}>
          <Save size={14} /> Kaydet
        </Button>
      </div>
      {saveBlocked && <p className="mt-2 text-[11px] text-text-faint">{saveBlocked}</p>}
      {checkpoints.length === 0 ? (
        <p className="mt-3 text-sm text-text-faint">Henüz kayıt yok. Önemli sahnelere girince ilerlemen otomatik kaydedilir.</p>
      ) : (
        <ul className="mt-3 space-y-2">
          {checkpoints.map((cp) => (
            <li key={cp.id} className="flex items-center gap-2 rounded-md border border-line bg-night/40 px-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-parchment">{cp.label}</p>
                <p className="flex items-center gap-2 text-[11px] text-text-faint">
                  <Badge tone={cp.kind === "auto" ? "default" : "gold"}>{cp.kind === "auto" ? "Otomatik" : "Elle"}</Badge>
                  <time dateTime={cp.createdAt}>{timeFmt.format(new Date(cp.createdAt))}</time>
                </p>
              </div>
              <Button variant="ghost" disabled={busy || !!cp.blocked} title={cp.blocked ?? "Bu kayıttan devam et"} onClick={() => onRestore(cp)}>
                Dön
              </Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] text-text-faint">Her türden en yeni üç kayıt saklanır. Savaşta ya da bilinçsizken kayıt alınamaz.</p>
    </Panel>
  );
}
