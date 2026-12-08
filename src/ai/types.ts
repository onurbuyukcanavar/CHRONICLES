// AI DUNGEON MASTER — sağlayıcıdan bağımsız arayüz.
// AI yalnızca yorumlar ve anlatır; mekanik değişiklikler `MechanicCommand` olarak önerilir ve
// oyun motoru tarafından doğrulanıp uygulanır. AI veritabanına doğrudan yazamaz.

export type ProviderId = "anthropic" | "openai";

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface GenerateRequest {
  system: string;
  messages: ChatMessage[];
  /** JSON şeması verilirse sağlayıcı yapılandırılmış çıktı üretir */
  jsonSchema?: Record<string, unknown>;
  maxTokens?: number;
  temperature?: number;
}

export interface GenerateResult {
  text: string;
  json?: unknown;
  usage?: { inputTokens: number; outputTokens: number };
}

export interface LLMProvider {
  id: ProviderId;
  generate(req: GenerateRequest): Promise<GenerateResult>;
}

/** AI'nın önerebileceği mekanik komutlar (Phase 2'de motor doğrulayıcısına bağlanır). */
export type MechanicCommand =
  | { kind: "ability_check"; ability: string; skill?: string; dc: number; reason: string; advantage?: "advantage" | "disadvantage" }
  | { kind: "saving_throw"; ability: string; dc: number; reason: string }
  | { kind: "attack"; attackerId: string; targetId: string; weaponOrSpell: string }
  | { kind: "damage"; targetId: string; dice: string; damageType: string; reason: string }
  | { kind: "heal"; targetId: string; dice: string; reason: string }
  | { kind: "grant_item"; itemKey: string; quantity: number; reason: string }
  | { kind: "start_combat"; encounterId?: string; monsters?: { key: string; count: number }[] }
  | { kind: "change_scene"; sceneId: string }
  | { kind: "reveal"; entityType: string; entityId: string; level: "heard" | "partial" | "discovered" | "known" }
  | { kind: "award_xp"; amount: number; reason: string };
