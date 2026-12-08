import "server-only";
import { db } from "@/server/db";
import { decrypt } from "@/server/crypto";
import type { ProviderId } from "./types";

export const PROVIDERS: Record<ProviderId, { label: string; models: { id: string; label: string }[]; envKey: string }> = {
  anthropic: {
    label: "Anthropic Claude",
    envKey: "ANTHROPIC_API_KEY",
    models: [
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (dengeli — önerilen)" },
      { id: "claude-opus-5-5", label: "Claude Opus 5.5 (en güçlü)" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (hızlı ve ekonomik)" },
    ],
  },
  openai: {
    label: "OpenAI",
    envKey: "OPENAI_API_KEY",
    models: [{ id: "gpt-5", label: "GPT-5" }, { id: "gpt-5-mini", label: "GPT-5 mini" }],
  },
};

/** Kullanıcının seçtiği sağlayıcı için anahtarı çözer: önce kullanıcının şifreli anahtarı, sonra sunucu ortam değişkeni. */
export async function resolveAi(userId: string): Promise<{ provider: ProviderId; model: string; apiKey: string } | null> {
  const settings = await db.userSettings.findUnique({ where: { userId } });
  const provider = settings?.aiProvider as ProviderId | "none" | undefined;
  if (!provider || provider === "none" || !(provider in PROVIDERS)) return null;
  const cred = await db.aiCredential.findUnique({ where: { userId_provider: { userId, provider } } });
  const apiKey = cred ? decrypt(cred.encryptedKey, cred.iv, cred.authTag) : process.env[PROVIDERS[provider].envKey];
  if (!apiKey) return null;
  return { provider, model: settings?.aiModel || PROVIDERS[provider].models[0].id, apiKey };
}

export async function aiStatus(userId: string) {
  const settings = await db.userSettings.findUnique({ where: { userId } });
  const provider = settings?.aiProvider as ProviderId | "none" | undefined;
  if (!provider || provider === "none" || !(provider in PROVIDERS)) return { configured: false as const };
  const cred = await db.aiCredential.findUnique({ where: { userId_provider: { userId, provider } }, select: { last4: true } });
  const hasEnv = !!process.env[PROVIDERS[provider].envKey];
  if (!cred && !hasEnv) return { configured: false as const, provider };
  return {
    configured: true as const,
    provider,
    providerLabel: PROVIDERS[provider].label,
    model: settings?.aiModel || PROVIDERS[provider].models[0].id,
    keySource: cred ? `kişisel anahtar ••••${cred.last4}` : "sunucu anahtarı",
  };
}
