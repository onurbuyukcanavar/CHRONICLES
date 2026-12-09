// İstemci bileşenleri için sunucu görünüm tipleri (yalnızca tip; sunucu kodu paketlenmez).
import type { campaignDmView } from "@/server/studio/service";
import type { liveView } from "@/server/studio/live";

export type StudioView = Awaited<ReturnType<typeof campaignDmView>> & { errors: string[] };
export type LiveView = Awaited<ReturnType<typeof liveView>>;
