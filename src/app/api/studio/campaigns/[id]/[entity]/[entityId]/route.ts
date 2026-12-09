import { NextResponse } from "next/server";
import { notFound, parseBody, withUser } from "@/server/api";
import { patchEncounterSchema, patchNpcSchema, patchQuestSchema, patchSceneSchema } from "@/server/studio/schemas";
import { deleteEncounter, deleteNpc, deleteQuest, deleteScene, updateEncounter, updateNpc, updateQuest, updateScene } from "@/server/studio/service";

type Ctx = { params: Promise<{ id: string; entity: string; entityId: string }> };

export const PATCH = withUser<Ctx>(async (req, user, { params }) => {
  const { id, entity, entityId } = await params;
  switch (entity) {
    case "scenes": await updateScene(user.id, id, entityId, await parseBody(req, patchSceneSchema)); break;
    case "npcs": await updateNpc(user.id, id, entityId, await parseBody(req, patchNpcSchema)); break;
    case "quests": await updateQuest(user.id, id, entityId, await parseBody(req, patchQuestSchema)); break;
    case "encounters": await updateEncounter(user.id, id, entityId, await parseBody(req, patchEncounterSchema)); break;
    default: throw notFound("Kaynak");
  }
  return NextResponse.json({ ok: true });
});

export const DELETE = withUser<Ctx>(async (_req, user, { params }) => {
  const { id, entity, entityId } = await params;
  switch (entity) {
    case "scenes": await deleteScene(user.id, id, entityId); break;
    case "npcs": await deleteNpc(user.id, id, entityId); break;
    case "quests": await deleteQuest(user.id, id, entityId); break;
    case "encounters": await deleteEncounter(user.id, id, entityId); break;
    default: throw notFound("Kaynak");
  }
  return NextResponse.json({ ok: true });
});
