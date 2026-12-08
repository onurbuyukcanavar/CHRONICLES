import { NextResponse } from "next/server";
import { ApiError, parseBody, withUser } from "@/server/api";
import { createCharacter } from "@/server/characters";
import { characterCreateSchema } from "@/lib/schemas";
import { verifySignature } from "@/server/crypto";
import { CharacterValidationError, type CharacterCreationInput } from "@/engine/character";
import type { Skill } from "@/content/srd/core";

export const POST = withUser(async (req, user) => {
  const body = await parseBody(req, characterCreateSchema);

  // Zar yöntemi: atış havuzu sunucuda üretilip imzalandı mı?
  if (body.abilityMethod === "roll") {
    if (!body.rolledPool || !body.rolledSignature) throw new ApiError(400, "Zar yöntemi için sunucu atışı gerekli");
    if (!verifySignature(`${user.id}:${body.rolledPool.join(",")}`, body.rolledSignature))
      throw new ApiError(400, "Zar atışı doğrulanamadı — lütfen yeniden at");
  }

  const input: CharacterCreationInput = {
    ...body,
    classSkills: body.classSkills as Skill[],
    speciesSkills: body.speciesSkills as Skill[] | undefined,
    skilledSkills: body.skilledSkills as Skill[] | undefined,
    expertise: body.expertise as Skill[] | undefined,
  };
  try {
    const c = await createCharacter(user.id, input);
    return NextResponse.json({ id: c.id }, { status: 201 });
  } catch (e) {
    if (e instanceof CharacterValidationError) throw new ApiError(422, "Karakter kurallara uygun değil", e.errors);
    throw e;
  }
});
