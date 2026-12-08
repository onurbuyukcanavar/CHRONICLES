import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Giriş" };

export default function LoginPage() {
  return (
    <>
      <h1 className="font-display mb-1 text-xl text-parchment">Tekrar hoş geldin</h1>
      <p className="mb-6 text-sm text-text-muted">Hikâyen kaldığın yerde seni bekliyor.</p>
      <AuthForm mode="login" />
    </>
  );
}
