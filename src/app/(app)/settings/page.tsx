import { PageHeader } from "@/components/ui";
import { SettingsForm } from "@/components/SettingsForm";
import { requireUser } from "@/server/auth";
import { db } from "@/server/db";
import { aiStatus, PROVIDERS } from "@/ai/registry";

export const metadata = { title: "Ayarlar" };

export default async function SettingsPage() {
  const user = await requireUser();
  const settings = await db.userSettings.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  const status = await aiStatus(user.id);
  const providers = Object.entries(PROVIDERS).map(([id, p]) => ({ id, label: p.label, models: p.models, supported: p.supported, local: !!p.local }));
  return (
    <>
      <PageHeader eyebrow="Settings" title="Ayarlar" subtitle="Yapay zekâ sağlayıcısı, anlatım tercihleri ve ses seviyeleri." />
      <SettingsForm
        initial={{
          aiProvider: settings.aiProvider, aiModel: settings.aiModel, narrationStyle: settings.narrationStyle,
          showEnglishTerms: settings.showEnglishTerms, reduceMotion: settings.reduceMotion,
          masterVolume: settings.masterVolume, musicVolume: settings.musicVolume, ambientVolume: settings.ambientVolume, effectsVolume: settings.effectsVolume,
        }}
        providers={providers}
        keyStatus={status.configured ? status.keySource : null}
      />
    </>
  );
}
