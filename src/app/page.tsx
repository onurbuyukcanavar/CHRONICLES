import Link from "next/link";
import { BookOpen, Castle, Dices, Map, ScrollText, Swords } from "lucide-react";
import { ButtonLink } from "@/components/ui";
import { getCurrentUser } from "@/server/auth";

const PILLARS = [
  { icon: Swords, title: "Solo Macera", text: "AI gerektirmeyen hazır maceralar ya da yapay zekâ Dungeon Master ile serbest oyun; gerçek zar, kalıcı sonuçlar." },
  { icon: Castle, title: "DM Stüdyosu", text: "Kendi dünyanı, sahnelerini, NPC'lerini ve dallanan hikâyelerini kur." },
  { icon: Dices, title: "Gerçek Kurallar", text: "D&D 2024 (SRD 5.2) kuralları deterministik bir oyun motorunda." },
  { icon: Map, title: "Yaşayan Harita", text: "Keşfettikçe açılan dünya haritası ve sis perdesi." },
  { icon: ScrollText, title: "Macera Günlüğü", text: "Karakterinin ağzından yazılan kişisel kronik." },
  { icon: BookOpen, title: "Kodeks", text: "Keşif temelli bestiary, büyü kitabı ve dünya ansiklopedisi." },
];

export default async function Landing() {
  const user = await getCurrentUser();
  return (
    <div className="relative overflow-hidden">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-[520px] bg-[radial-gradient(ellipse_at_top,rgba(154,43,59,0.28),transparent_65%)]" />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between px-5 py-6">
        <span className="font-display text-gilded text-lg tracking-[0.3em]">CHRONICLES</span>
        <nav className="flex gap-2">
          {user ? (
            <ButtonLink href="/dashboard">Karargâha Gir</ButtonLink>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost">Giriş</ButtonLink>
              <ButtonLink href="/register">Başla</ButtonLink>
            </>
          )}
        </nav>
      </header>

      <section className="relative mx-auto max-w-4xl px-5 pb-16 pt-16 text-center sm:pt-24">
        <p className="font-display mb-4 text-xs uppercase tracking-[0.4em] text-gold-dim animate-fade-in">Türkçe Masaüstü RPG Platformu</p>
        <h1 className="font-display text-gilded text-4xl font-semibold leading-tight sm:text-6xl animate-rise">
          Her kahramanın bir kroniği vardır.
        </h1>
        <p className="font-prose mx-auto mt-6 max-w-2xl text-xl text-parchment-dim sm:text-2xl animate-rise [animation-delay:120ms]">
          Kendi karakterini yarat, kendi dünyanı kur. Ya bir maceracı ol ve yapay zekâ Dungeon Master&apos;ın yönettiği bir dünyada yolunu bul —
          ya da masanın öbür tarafına geç ve hikâyeyi sen anlat.
        </p>
        <div className="mt-10 flex flex-wrap justify-center gap-3 animate-rise [animation-delay:200ms]">
          <ButtonLink href={user ? "/characters/new" : "/register"} className="px-6 py-3 text-base">Karakterini Yarat</ButtonLink>
          <ButtonLink href={user ? "/dashboard" : "/login"} variant="secondary" className="px-6 py-3 text-base">Kroniğe Dön</ButtonLink>
        </div>
      </section>

      <section className="relative mx-auto grid max-w-6xl gap-4 px-5 pb-24 sm:grid-cols-2 lg:grid-cols-3">
        {PILLARS.map(({ icon: Icon, title, text }, i) => (
          <div key={title} className="panel panel-ornate p-6 animate-rise" style={{ animationDelay: `${250 + i * 60}ms` }}>
            <Icon className="mb-4 text-gold" size={26} strokeWidth={1.4} />
            <h2 className="font-display text-lg text-parchment">{title}</h2>
            <p className="mt-1.5 text-sm text-text-muted">{text}</p>
          </div>
        ))}
      </section>

      <footer className="relative border-t border-line px-5 py-8 text-center text-xs text-text-faint">
        <p>
          Bu çalışma, Wizards of the Coast LLC tarafından hazırlanan System Reference Document 5.2&apos;den materyal içerir ve{" "}
          <Link className="underline hover:text-gold" href="https://creativecommons.org/licenses/by/4.0/legalcode" target="_blank" rel="noreferrer">
            CC-BY-4.0
          </Link>{" "}
          lisansı altında kullanılır. CHRONICLES, Wizards of the Coast ile bağlantılı değildir.
        </p>
      </footer>
    </div>
  );
}
