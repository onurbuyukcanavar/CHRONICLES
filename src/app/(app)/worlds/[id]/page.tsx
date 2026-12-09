import { notFound } from "next/navigation";
import { WorldEditor } from "@/components/world/WorldEditor";
import { requireUser } from "@/server/auth";
import { ApiError } from "@/server/api";
import { worldDmView } from "@/server/world/service";

export const metadata = { title: "Dünya" };

export default async function WorldPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const { id } = await params;
  let view;
  try {
    view = await worldDmView(user.id, id);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const { world, map, locations } = view;
  return (
    <WorldEditor
      world={{
        id: world.id, name: world.name, summary: world.summary, description: world.description, history: world.history, geography: world.geography,
        mythology: world.mythology, legends: world.legends, magicSystem: world.magicSystem, technologyLevel: world.technologyLevel, atmosphere: world.atmosphere, politics: world.politics,
      }}
      map={map!}
      locations={locations}
    />
  );
}
