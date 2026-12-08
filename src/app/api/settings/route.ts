import { NextResponse } from "next/server";
import { z } from "zod";
import { ApiError, parseBody, withUser } from "@/server/api";
import { db } from "@/server/db";
import { encrypt } from "@/server/crypto";
import { PROVIDERS } from "@/ai/registry";
import { listOllamaModels } from "@/ai/ollama";

const vol = z.number().int().min(0).max(100);
const schema = z.object({
  aiProvider: z.enum(["none", "anthropic", "ollama", "openai"]).optional(),
  aiModel: z.string().max(120).nullable().optional(),
  apiKey: z.string().trim().min(10).max(400).optional(),
  removeKey: z.boolean().optional(),
  narrationStyle: z.enum(["concise", "balanced", "rich"]).optional(),
  showEnglishTerms: z.boolean().optional(),
  reduceMotion: z.boolean().optional(),
  masterVolume: vol.optional(), musicVolume: vol.optional(), ambientVolume: vol.optional(), effectsVolume: vol.optional(),
});

export const PUT = withUser(async (req, user) => {
  const { apiKey, removeKey, ...rest } = await parseBody(req, schema);
  if (rest.aiProvider && rest.aiProvider !== "none" && rest.aiModel) {
    const info = PROVIDERS[rest.aiProvider];
    if (info.local) {
      const installed = await listOllamaModels();
      if (!installed) throw new ApiError(400, "Yerel model sunucusuna (Ollama) ulaşılamadı.");
      if (!installed.some((m) => m.id === rest.aiModel)) throw new ApiError(400, "Bu model Ollama'da yüklü değil.");
    } else if (!info.models.some((m) => m.id === rest.aiModel)) throw new ApiError(400, "Bu sağlayıcı için geçersiz model");
  }
  if (rest.aiProvider === "ollama" && !rest.aiModel) throw new ApiError(400, "Yerel model için bir model seç.");

  await db.userSettings.upsert({ where: { userId: user.id }, update: rest, create: { userId: user.id, ...rest } });

  const provider = rest.aiProvider ?? (await db.userSettings.findUnique({ where: { userId: user.id } }))?.aiProvider;
  if (apiKey) {
    if (!provider || provider === "none") throw new ApiError(400, "Anahtar kaydetmek için önce bir sağlayıcı seç");
    if (provider === "ollama") throw new ApiError(400, "Yerel model anahtar gerektirmez.");
    const enc = encrypt(apiKey);
    await db.aiCredential.upsert({
      where: { userId_provider: { userId: user.id, provider } },
      update: { encryptedKey: enc.encrypted, iv: enc.iv, authTag: enc.authTag, last4: apiKey.slice(-4) },
      create: { userId: user.id, provider, encryptedKey: enc.encrypted, iv: enc.iv, authTag: enc.authTag, last4: apiKey.slice(-4) },
    });
  }
  if (removeKey && provider) await db.aiCredential.deleteMany({ where: { userId: user.id, provider } });
  await db.auditLog.create({ data: { userId: user.id, action: "settings.update", entityType: "UserSettings", data: { fields: Object.keys(rest), keyChanged: !!apiKey || !!removeKey } } });
  return NextResponse.json({ ok: true });
});
