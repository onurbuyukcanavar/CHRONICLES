"use client";
// Favori yıldızı — Kodeks sayfalarında (canavar, büyü, eşya, ansiklopedi) ortak.
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { cx } from "@/components/ui";

export function FavoriteStar({ kind, refKey, initial, className }: { kind: "monster" | "spell" | "item" | "entry"; refKey: string; initial: boolean; className?: string }) {
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try {
      const res = await fetch("/api/codex/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind, ref: refKey }) });
      if (res.ok) {
        setOn((await res.json()).favorite);
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <button type="button" disabled={busy} onClick={toggle} aria-pressed={on} aria-label={on ? "Favorilerden çıkar" : "Favorilere ekle"} title={on ? "Favorilerden çıkar" : "Favorilere ekle"}
      className={cx("rounded p-1 transition-colors disabled:opacity-50", on ? "text-gold" : "text-text-faint hover:text-gold", className)}>
      <Star size={16} fill={on ? "currentColor" : "none"} />
    </button>
  );
}
