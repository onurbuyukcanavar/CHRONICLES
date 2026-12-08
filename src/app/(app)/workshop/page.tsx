import { Roadmap } from "@/components/Roadmap";

export const metadata = { title: "Macera Atölyesi" };

export default function Page() {
  return (
    <Roadmap
      title="Macera Atölyesi"
      en="Adventure Workshop"
      phase={5}
      summary="AI destekli macera tasarımı, dallanan hikâye editörü ve senaryo doğrulama."
      features={["AI ile macera, NPC ve yan görev önerileri (önizle → düzenle → kabul et)", "Node tabanlı dallanan hikâye editörü", "Bağlantısız sahne ve ulaşılamayan son tespiti", "Seviye dengesi ve ödül kontrolleri", "Tek tıkla Solo modda oynatma"]}
    />
  );
}