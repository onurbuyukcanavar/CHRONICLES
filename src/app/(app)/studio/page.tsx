import { Roadmap } from "@/components/Roadmap";

export const metadata = { title: "Dungeon Master Stüdyosu" };

export default function Page() {
  return (
    <Roadmap
      title="Dungeon Master Stüdyosu"
      en="Dungeon Master Studio"
      phase={4}
      summary="Kendi maceranı hazırlayıp canlı olarak yönettiğin profesyonel DM aracı."
      features={["Campaign Builder ve Scene Editor", "Koşullu sahne geçişleri", "NPC ve Görev yöneticisi", "Karşılaşma oluşturucu", "Canlı DM kontrolü ve gizli zar atışları", "Gizli DM notları — oyuncuya asla gönderilmez"]}
    />
  );
}