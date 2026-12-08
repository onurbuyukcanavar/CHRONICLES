"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, Field, Input } from "@/components/ui";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<string[]>([]);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setPending(true);
    setError(null);
    setDetails([]);
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      const res = await fetch(`/api/auth/${mode}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(json.error ?? "Bir hata oluştu");
        setDetails(Array.isArray(json.details) ? json.details : []);
        return;
      }
      router.replace("/dashboard");
      router.refresh();
    } catch {
      setError("Sunucuya ulaşılamadı");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      {mode === "register" && (
        <Field label="Maceracı adı">
          <Input name="displayName" required minLength={2} maxLength={40} autoComplete="nickname" placeholder="ör. Kara Kalem" />
        </Field>
      )}
      <Field label="E-posta">
        <Input name="email" type="email" required autoComplete="email" />
      </Field>
      <Field label="Parola" hint={mode === "register" ? "En az 8 karakter" : undefined}>
        <Input name="password" type="password" required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} />
      </Field>
      {error && (
        <div role="alert" className="rounded-lg border border-bordo-bright/50 bg-bordo/30 px-3 py-2 text-sm text-parchment">
          {error}
          {details.length > 0 && <ul className="mt-1 list-disc pl-4 text-xs text-parchment-dim">{details.map((d) => <li key={d}>{d}</li>)}</ul>}
        </div>
      )}
      <Button type="submit" disabled={pending} className="mt-2 w-full py-2.5">
        {pending ? "Bekleyin…" : mode === "login" ? "Maceraya Dön" : "Hesap Oluştur"}
      </Button>
      <p className="text-center text-sm text-text-muted">
        {mode === "login" ? (
          <>Hesabın yok mu? <Link className="text-gold hover:text-gold-bright" href="/register">Kayıt ol</Link></>
        ) : (
          <>Zaten bir hesabın var mı? <Link className="text-gold hover:text-gold-bright" href="/login">Giriş yap</Link></>
        )}
      </p>
    </form>
  );
}
