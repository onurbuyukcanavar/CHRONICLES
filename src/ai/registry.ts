import "server-only";
import { db } from "@/server/db";
import { decrypt } from "@/server/crypto";
import type { ProviderId } from "./types";

export interface ProviderInfo {
  label: string;
  /** Sabit model listesi. Ollama için boştur: modeller yerel sunucudan (/api/tags) okunur. */
  models: { id: string; label: string }[];
  /** Sunucu ortam değişkeni; boşsa sağlayıcı anahtar kullanmaz. */
  envKey: string;
  /** false: bağdaştırıcı henüz yazılmadı; anahtar saklanabilir ama AI DM bu sağlayıcıyla çalışmaz. */
  supported: boolean;
  /** true: yerel model, anahtar gerekmez. */
  local?: boolean;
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
  ollama: {
    label: "Yerel model (Ollama)",
    envKey: "",
    supported: true,
    local: true,
    models: [],
  },
  openai: {
    label: "OpenAI (yakında)",
    envKey: "OPENAI_API_KEY",
    supported: false,
    models: [{ id: "gpt-5", label: "GPT-5" }, { id: "gpt-5-mini", label: "GPT-5 mini" }],
  },
};

export function isProviderId(v: unknown): v is ProviderId {
  return typeof v === "string" && v in PROVIDERS;
}

type Resolved = { provider: ProviderId; model: string; apiKey: string; keySource: "personal" | "server" | "local" };

async function effectiveProvider(userId: string) {
  const settings = await db.userSettings.findUnique({ where: { userId } });
  let provider = settings?.aiProvider as ProviderId | "none" | undefined;
  if ((!provider || provider === "none") && process.env.ANTHROPIC_API_KEY) provider = "anthropic";
  return { settings, provider: isProviderId(provider) ? provider : null };
}

/**
 * Kullanıcının seçtiği sağlayıcıyı çözer.
 * - Ollama: anahtar gerekmez; model Ayarlar'da seçilmiş olmalı.
 * - Diğerleri: önce kullanıcının şifreli anahtarı, sonra sunucu ortam değişkeni.
 * Kullanıcı sağlayıcı seçmemişse ve sunucuda ANTHROPIC_API_KEY varsa Anthropic kullanılır.
 */
export async function resolveAi(userId: string): Promise<Resolved | null> {
  const { settings, provider } = await effectiveProvider(userId);
  if (!provider) return null;
  if (PROVIDERS[provider].local) {
    if (!settings?.aiModel) return null;
    return { provider, model: settings.aiModel, apiKey: "", keySource: "local" };
  }
  const cred = await db.aiCredential.findUnique({ where: { userId_provider: { userId, provider } } });
  const apiKey = cred ? decrypt(cred.encryptedKey, cred.iv, cred.authTag) : process.env[PROVIDERS[provider].envKey];
  if (!apiKey) return null;
  const model = settings?.aiProvider === provider && settings.aiModel ? settings.aiModel : PROVIDERS[provider].models[0].id;
  return { provider, model, apiKey, keySource: cred ? "personal" : "server" };
}

/** Oturuma sabitlenmiş sağlayıcının kimlik bilgisini çözer (kullanıcı sonradan Ayarlar'ı değiştirse de oturum aynı sağlayıcıda kalır). */
export async function credentialFor(userId: string, provider: ProviderId): Promise<string | null> {
  const info = PROVIDERS[provider];
  if (!info.supported) return null;
  if (info.local) return "";
  const cred = await db.aiCredential.findUnique({ where: { userId_provider: { userId, provider } } });
  if (cred) return decrypt(cred.encryptedKey, cred.iv, cred.authTag);
  return process.env[info.envKey] || null;
}

export async function aiStatus(userId: string) {
  const { settings, provider } = await effectiveProvider(userId);
  if (!provider) return { configured: false as const };
  const info = PROVIDERS[provider];
  if (info.local) {
    if (!settings?.aiModel) return { configured: false as const, provider };
    return { configured: true as const, supported: true, provider, providerLabel: info.label, model: settings.aiModel, keySource: "yerel sunucu (anahtar gerekmez)" };
  }
  const cred = await db.aiCredential.findUnique({ where: { userId_provider: { userId, provider } }, select: { last4: true } });
  const hasEnv = !!process.env[info.envKey];
  if (!cred && !hasEnv) return { configured: false as const, provider };
  return {
    configured: true as const,
    supported: info.supported,
    provider,
    providerLabel: info.label,
    model: settings?.aiProvider === provider && settings.aiModel ? settings.aiModel : info.models[0].id,
    keySource: cred ? `kişisel anahtar ••••${cred.last4}` : "sunucu anahtarı",
  };
}
