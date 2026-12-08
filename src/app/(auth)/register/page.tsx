import { AuthForm } from "@/components/AuthForm";

export const metadata = { title: "Kayıt" };

export default function RegisterPage() {
  return (
    <>
      <h1 className="font-display mb-1 text-xl text-parchment">Yeni bir kronik başlat</h1>
      <p className="mb-6 text-sm text-text-muted">Karakterlerin, dünyaların ve maceraların için bir hesap oluştur.</p>
      <AuthForm mode="register" />
    </>
  );
}
