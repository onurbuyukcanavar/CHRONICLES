import "server-only";
// Oturum başına tek eylem kilidi: oyuncu eylemi (AI DM / hazır macera) ve Canlı DM müdahalesi aynı anda durumu değiştirmesin.
export const sessionLocks = new Set<string>();
