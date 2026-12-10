import clsx from "clsx";
import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";

export { clsx as cx };

type Variant = "primary" | "secondary" | "ghost" | "danger";
const BTN_BASE =
  "inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all duration-150 disabled:opacity-40 disabled:pointer-events-none select-none";
const BTN: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-gold-bright to-gold text-ink shadow-[0_0_0_1px_rgba(0,0,0,0.4),0_6px_20px_-8px_rgba(201,164,92,0.6)] hover:brightness-110 active:translate-y-px",
  secondary: "border border-line-strong bg-surface-2 text-text hover:border-gold-dim hover:text-gold-bright",
  ghost: "text-text-muted hover:text-gold-bright hover:bg-surface-2",
  danger: "border border-bordo-bright/60 bg-bordo/40 text-parchment hover:bg-bordo/70",
};

export function buttonClass(variant: Variant = "primary", className?: string) {
  return clsx(BTN_BASE, BTN[variant], className);
}

export function Button({ variant = "primary", className, ...props }: ComponentProps<"button"> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({ variant = "primary", className, ...props }: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}

export function Panel({ className, ornate, ...props }: ComponentProps<"div"> & { ornate?: boolean }) {
  return <div className={clsx("panel", ornate && "panel-ornate", className)} {...props} />;
}

export function PanelTitle({ children, icon, action }: { children: ReactNode; icon?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h3 className="font-display flex items-center gap-2 text-sm uppercase text-gold">
        {icon}
        {children}
      </h3>
      {action}
    </div>
  );
}

export function PageHeader({ title, subtitle, eyebrow, actions }: { title: string; subtitle?: ReactNode; eyebrow?: string; actions?: ReactNode }) {
  return (
    <header className="relative z-20 mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between animate-rise">
      <div>
        {eyebrow && <p lang="en" className="font-display mb-1 text-xs uppercase tracking-[0.25em] text-gold-dim">{eyebrow}</p>}
        <h1 className="font-display text-gilded text-3xl font-semibold sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-text-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </header>
  );
}

export function Badge({ children, tone = "default", className }: { children: ReactNode; tone?: "default" | "gold" | "bordo" | "arcane" | "emerald" | "ember"; className?: string }) {
  const tones = {
    default: "border-line-strong text-text-muted",
    gold: "border-gold-dim/70 text-gold-bright bg-gold/5",
    bordo: "border-bordo-bright/60 text-parchment bg-bordo/30",
    arcane: "border-arcane/50 text-arcane bg-arcane/5",
    emerald: "border-emerald/50 text-emerald bg-emerald/5",
    ember: "border-ember/50 text-ember bg-ember/5",
  };
  return <span className={clsx("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium", tones[tone], className)}>{children}</span>;
}

export function Field({ label, hint, error, children, className }: { label: string; hint?: string; error?: string; children: ReactNode; className?: string }) {
  return (
    <label className={clsx("block", className)}>
      <span className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-text-muted">{label}</span>
      {children}
      {hint && !error && <span className="mt-1 block text-xs text-text-faint">{hint}</span>}
      {error && <span className="mt-1 block text-xs text-danger">{error}</span>}
    </label>
  );
}

export function Input(props: ComponentProps<"input">) {
  return <input {...props} className={clsx("field", props.className)} />;
}
export function Textarea(props: ComponentProps<"textarea">) {
  return <textarea {...props} className={clsx("field min-h-24 resize-y", props.className)} />;
}
export function Select(props: ComponentProps<"select">) {
  return <select {...props} className={clsx("field cursor-pointer", props.className)} />;
}

export function Divider({ children }: { children?: ReactNode }) {
  return <div className="divider-ornament my-6 text-xs">{children ?? <span className="text-gold-dim">✦</span>}</div>;
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel panel-ornate flex flex-col items-center px-6 py-14 text-center animate-fade-in">
      {icon && <div className="mb-4 text-gold-dim">{icon}</div>}
      <h3 className="font-display text-lg text-parchment">{title}</h3>
      {children && <div className="mt-2 max-w-md text-sm text-text-muted">{children}</div>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={clsx("panel flex flex-col items-center justify-center px-3 py-3 text-center", className)}>
      <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-text-muted">{label}</span>
      <span className="font-display mt-1 text-2xl text-parchment">{value}</span>
      {sub && <span className="mt-0.5 text-[11px] text-text-faint">{sub}</span>}
    </div>
  );
}

/** Türkçe terim + İngilizce orijinal */
export function Term({ tr, en, show = true }: { tr: string; en?: string; show?: boolean }) {
  return (
    <span>
      {tr}
      {show && en && en !== tr && <span lang="en" className="term-en ml-1 text-text-faint">({en})</span>}
    </span>
  );
}

export function Meter({ value, max, tone = "emerald", className }: { value: number; max: number; tone?: "emerald" | "ember" | "arcane" | "gold"; className?: string }) {
  const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
  const color = pct <= 25 ? "bg-danger" : pct <= 50 ? "bg-ember" : tone === "arcane" ? "bg-arcane" : tone === "gold" ? "bg-gold" : "bg-emerald";
  return (
    <div className={clsx("h-2 w-full overflow-hidden rounded-full bg-night ring-1 ring-line", className)}>
      <div className={clsx("h-full rounded-full transition-[width] duration-500", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}
