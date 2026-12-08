import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm animate-rise">
        <Link href="/" className="font-display text-gilded mb-8 block text-center text-2xl tracking-[0.25em]">CHRONICLES</Link>
        <div className="panel panel-ornate p-6 sm:p-8">{children}</div>
      </div>
    </div>
  );
}
