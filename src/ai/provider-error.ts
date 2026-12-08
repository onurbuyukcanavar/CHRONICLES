/** Kullanıcıya gösterilebilir (gizli bilgi içermeyen) AI sağlayıcı hatası. */
export class AiProviderError extends Error {
  constructor(message: string, public status?: number) {
    super(message);
  }
}
