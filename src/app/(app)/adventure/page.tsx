import { Roadmap } from "@/components/Roadmap";

export const metadata = { title: "Solo Macera" };

export default function Page() {
  return (
    <Roadmap
      title="Solo Macera"
      en="Solo Adventurer"
      phase={2}
      summary="Yapay zekâ Dungeon Master ile serbest eylem destekli, kalıcı sonuçlu maceralar."
      features={["Hazır, rastgele veya kendi dünyanda macera başlatma", "Doğal Türkçe serbest eylem girişi ve bağlama uygun öneriler", "AI eylemi yorumlar, oyun motoru zar atar ve sonucu uygular", "NPC kişilikleri, sırları ve tutumları", "Görev takibi ve hikâye hafızası", "Zar geçmişi, envanter ve karakter sayfasına hızlı erişim"]}
    />
  );
}