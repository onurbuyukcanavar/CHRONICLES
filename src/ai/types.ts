// AI DUNGEON MASTER — sağlayıcı kimlikleri.
// AI yalnızca yorumlar ve anlatır; mekanik değişiklikler sabit araç setiyle (dm-tools.ts) önerilir,
// oyun motoru tarafından doğrulanıp sunucuda uygulanır. AI veritabanına doğrudan yazamaz.
// Tur döngüsü sağlayıcıdan bağımsızdır (loop.ts); her sağlayıcı yalnızca `callModel` bağdaştırıcısı yazar.

export type ProviderId = "anthropic" | "openai";
