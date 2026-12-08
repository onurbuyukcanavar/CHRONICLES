import { Roadmap } from "@/components/Roadmap";

export const metadata = { title: "Macera Günlüğü" };

export default function Page() {
  return (
    <Roadmap
      title="Macera Günlüğü"
      en="Journal"
      phase={2}
      summary="Karakterinin yaşadıklarını kendi ağzından kaydeden kişisel kronik."
      features={["Önemli olayların otomatik kaydı (keşif, görev, savaş, karar)", "Karakterin bakış açısından anlatı", "Kendi notlarını ekleme ve düzenleme", "Önemli kayıtları işaretleme ve arama", "Zaman çizelgesi görünümü", "AI hafızasından ayrı tutulan oyuncu kaydı"]}
    />
  );
}