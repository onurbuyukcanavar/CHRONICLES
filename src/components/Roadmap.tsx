import { Compass } from "lucide-react";
import { ButtonLink, PageHeader } from "@/components/ui";

/** Henüz geliştirilmemiş modüller için dürüst yol haritası ekranı (sahte buton içermez). */
export function Roadmap({ title, en, phase, summary, features }: { title: string; en: string; phase: number; summary: string; features: string[] }) {
  return (
    <>
      <PageHeader eyebrow={en} title={title} subtitle={summary} />
      <div className="panel panel-ornate p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <Compass className="text-gold" size={22} />
          <p className="font-display text-sm uppercase tracking-widest text-gold">Phase {phase} kapsamında geliştiriliyor</p>
        </div>
        <ul className="grid gap-2 sm:grid-cols-2">
          {features.map((f) => (
            <li key={f} className="flex items-start gap-2 text-sm text-text-muted">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-gold-dim" />
              {f}
            </li>
          ))}
        </ul>
        <p className="mt-6 border-t border-line pt-5 text-sm text-text-faint">
          Veri modeli ve oyun motoru bu modül için şimdiden hazır. Bu arada karakterini oluşturabilir ve zar masasını kullanabilirsin.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <ButtonLink href="/characters/new">Karakter Yarat</ButtonLink>
          <ButtonLink href="/dice" variant="secondary">Zar Masası</ButtonLink>
        </div>
      </div>
    </>
  );
}
