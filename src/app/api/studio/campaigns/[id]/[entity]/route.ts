import { NextResponse } from "next/server";
import { notFound, parseBody, withUser } from "@/server/api";
import { encounterSchema, npcSchema, questSchema, sceneSchema } from "@/server/studio/schemas";
import { createEncounter, createNpc, createQuest, createScene } from "@/server/studio/service";

type Ctx = { params: Promise<{ id: string; entity: string }> };

export const POST = withUser<Ctx>(async (req, user, { params }) => {
  const { id, entity } = await params;
  let created: { id: string };
  switch (entity) {
    case "scenes": created = await createScene(user.id, id, await parseBody(req, sceneSchema)); break;
    case "npcs": created = await createNpc(user.id, id, await parseBody(req, npcSchema)); break;
    case "quests": created = await createQuest(user.id, id, await parseBody(req, questSchema)); break;
    case "encounters": created = await createEncounter(user.id, id, await parseBody(req, encounterSchema)); break;
    default: throw notFound("Kaynak");
  }
  return NextResponse.json({ id: created.id }, { status: 201 });
});
