import "server-only";
import { db } from "@/server/db";
import { decrypt } from "@/server/crypto";
import type { ProviderId } from "./types";

export interface ProviderInfo {
  label: string;
  models: { id: string; label: string }[];
  envKey: string;
  /** false: bağdaştırıcı henüz yazılmadı; anahtar saklanabilir ama AI DM bu sağlayıcıyla çalışmaz. */
  supported: boolean;
}

export const PROVIDERS: Record<ProviderId, ProviderInfo> = {
  anthropic: {
    label: "Anthropic Claude",
    envKey: "ANTHROPIC_API_KEY",
    supported: true,
    models: [
      { id: "claude-opus-5-5", label: "Claude Opus 5.5 (en güçlü — önerilen)" },
      { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5 (dengeli)" },
      { id: "claude-haiku-5-5", label: "Claude Haiku 5.5 (hızlı ve ekonomik)" },
    ],
  },
  openai: {
    label: "OpenAI (yakında)",
    envKey: "OPENAI_API_KEY",
    supported: false,
    models: [{ id: "gpt-5", label: "GPT-5" }, { id: "gpt-5-mini", label: "GPT-5 mini" }],
  },
};

type Resolved = { provider: ProviderId; model: string; apiKey: string; keySource: "personal" | "server" };

/**
 * Kullanıcının seçtiği sağlayıcının anahtarını çözer: önce kullanıcının şifreli anahtarı, sonra sunucu ortam değişkeni.
 * Kullanıcı sağlayıcı seçmemişse ve sunucuda ANTHROPIC_API_KEY varsa Anthropic kullanılır.
 */
export async function resolveAi(userId: string): Promise<Resolved | null> {
  const settings = await db.userSettings.findUnique({ where: { userId } });
  let provider = settings?.aiProvider as ProviderId | "none" | undefined;
  if ((!provider || provider === "none") && process.env.ANTHROPIC_API_KEY) provider = "anthropic";
  if (!provider || provider === "none" || !(provider in PROVIDERS)) return null;
  const cred = await db.aiCredential.findUnique({ where: { userId_provider: { userId, provider } } });
  const apiKey = cred ? decrypt(cred.encryptedKey, cred.iv, cred.authTag) : process.env[PROVIDERS[provider].envKey];
  if (!apiKey) return null;
  const model = settings?.aiProvider === provider && settings.aiModel ? settings.aiModel : PROVIDERS[provider].models[0].id;
  return { provider, model, apiKey, keySource: cred ? "personal" : "server" };
}

export async function aiStatus(userId: string) {
  const settings = await db.userSettings.findUnique({ where: { userId } });
  let provider = settings?.aiProvider as ProviderId | "none" | undefined;
  if ((!provider || provider === "none") && process.env.ANTHROPIC_API_KEY) provider = "anthropic";
  if (!provider || provider === "none" || !(provider in PROVIDERS)) return { configured: false as const };
  const cred = await db.aiCredential.findUnique({ where: { userId_provider: { userId, provider } }, select: { last4: true } });
  const hasEnv = !!process.env[PROVIDERS[provider].envKey];
  if (!cred && !hasEnv) return { configured: false as const, provider };
  const info = PROVIDERS[provider];
  return {
    configured: true as const,
    supported: info.supported,
    provider,
    providerLabel: info.label,
    model: settings?.aiProvider === provider && settings.aiModel ? settings.aiModel : info.models[0].id,
    keySource: cred ? `kişisel anahtar ••••${cred.last4}` : "sunucu anahtarı",
  };
}
