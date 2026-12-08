import type { ReactNode } from "react";

/**
 * Anlatım için güvenli, küçük Markdown alt kümesi: paragraflar, **kalın**, *italik*, başlık (#), madde (-).
 * HTML asla yorumlanmaz (dangerouslySetInnerHTML yok) — model çıktısı düz metin olarak kalır.
 */
export function Narration({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="font-prose space-y-3 text-lg leading-relaxed text-parchment-dim">
      {blocks.map((b, i) => {
        if (/^#{1,3}\s/.test(b)) return <p key={i} className="font-display text-base uppercase tracking-wider text-gold">{inline(b.replace(/^#{1,3}\s/, ""))}</p>;
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-•]\s/.test(l))) {
          return <ul key={i} className="list-disc space-y-1 pl-6">{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-•]\s/, ""))}</li>)}</ul>;
        }
        return <p key={i}>{lines.map((l, j) => <span key={j}>{j > 0 && <br />}{inline(l)}</span>)}</p>;
      })}
    </div>
  );
}

export function inline(s: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|_([^_]+)_/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push(s.slice(last, m.index));
    if (m[1]) out.push(<strong key={k++} className="text-parchment">{m[1]}</strong>);
    else out.push(<em key={k++} className="text-parchment">{m[2] ?? m[3]}</em>);
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
