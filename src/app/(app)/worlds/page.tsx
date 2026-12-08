import { Roadmap } from "@/components/Roadmap";

export const metadata = { title: "Dünya Kütüphanesi" };

export default function Page() {
  return (
    <Roadmap
      title="Dünya Kütüphanesi"
      en="World Library"
      phase={3}
      summary="Kıtalar, krallıklar, şehirler ve halklarla kendi fantastik evrenin."
      features={["Tarihçe, coğrafya, mitoloji ve büyü düzeni", "Kıta → krallık → bölge → mekân hiyerarşisi", "Loncalar, dinler ve siyasi yapılar", "Canlı dünya haritası ve sis perdesi", "Bilinmeyen / Keşfedilmiş / Bilinen görünürlük durumları", "Atmosfer motoru ve ses profilleri"]}
    />
  );
}