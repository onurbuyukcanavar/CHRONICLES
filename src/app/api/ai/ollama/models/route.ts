import { NextResponse } from "next/server";
import { withUser } from "@/server/api";
import { listOllamaModels } from "@/ai/ollama";

// Sunucunun yapılandırılmış Ollama adresindeki yüklü modelleri listeler (adres kullanıcıdan alınmaz).
export const GET = withUser(async () => {
  const models = await listOllamaModels();
  return NextResponse.json({ reachable: models !== null, models: models ?? [] }, { headers: { "Cache-Control": "no-store" } });
});
