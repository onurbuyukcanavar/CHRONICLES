import { CharacterWizard } from "@/components/character/CharacterWizard";
import { PageHeader } from "@/components/ui";

export const metadata = { title: "Yeni Karakter" };

export default function NewCharacterPage() {
  return (
    <>
      <PageHeader eyebrow="Character Creation" title="Yeni Karakter" subtitle="D&D 2024 kurallarına göre adım adım karakterini oluştur. Her seçim, sağdaki karakter kâğıdına anında yansır." />
      <CharacterWizard />
    </>
  );
}
