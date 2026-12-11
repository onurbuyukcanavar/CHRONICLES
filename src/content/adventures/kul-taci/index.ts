// "Kül Tacı" — CHRONICLES için yazılmış özgün, dört perdelik destansı macera.
// Yoldaşlar (Nare, Kuzgun, Elvan), katılınabilen üç grup, üç büyük sır ve dokuz farklı son.
import type { AdventureModule } from "@/engine/gamebook";
import { KUL_MONSTERS } from "./monsters";
import { PERDE_1 } from "./perde1";
import { PERDE_2 } from "./perde2";
import { PERDE_3 } from "./perde3";
import { PERDE_4 } from "./perde4";

export const KUL_TACI: AdventureModule = {
  key: "kul-taci",
  title: "Kül Tacı",
  summary:
    "Bileğinde yanan bir mühürle, batan bir esir kadırgasının ambarında uyanıyorsun. Üç yüz yıl önce yedi parçaya bölünen Kül Kral'ın ruhu uyanıyor; Velhan'ın sevilen Naibi mühürlüleri 'arındırmak' için Fener Şenliği'ne çağırıyor. " +
    "Yanında ölmekte olan bir cadı kızı, sırları olan bir hırsız ve inancını yitiren bir şövalye var. Kime güveneceğini, hangi gruba katılacağını — ya da hiçbirine katılmamayı — sen seçeceksin.",
  levelRange: [1, 4],
  estimatedMinutes: 100,
  world: "velhan",
  monsters: KUL_MONSTERS,
  start: "uyanis",
  scenes: [...PERDE_1, ...PERDE_2, ...PERDE_3, ...PERDE_4],
};
