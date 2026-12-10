// Kodla çizilen sahne eskizlerinin kataloğu. Anahtar sahneye `illustration` olarak yazılır; çizimler
// src/components/sketch/ altındadır. DM Stüdyosu'nda sahnelere bu listeden eskiz seçilebilir.
export const SCENE_SKETCHES = {
  "karacam-koy": "Karaçam köy meydanında, alacakaranlık",
  "karacam-kurtlar": "Sisli ormanda kurt sürüsü",
  "karacam-degirmen": "Kuru derenin kıyısındaki değirmen",
  "karacam-esir": "Ambarda, bağlı bilekler",
  "karacam-mahzen": "Mezar basamakları",
  "karacam-kript": "Kemik mahzenindeki ritüel",
  "karacam-safak": "Şafakta köye dönüş",
  "karacam-veda": "Köy meydanında vedalaşma",
  "genel-han": "Hanın ocak başı",
  "genel-kamp": "Gece kampı",
  "genel-magara": "Mağaranın ağzı",
  "son-zafer": "Tepede zafer",
  "son-kacis": "Sise dönen yol",
  "son-yenilgi": "Toprağa saplanmış kılıç",
} as const;

export type SceneSketchKey = keyof typeof SCENE_SKETCHES;

/** DM Stüdyosu'ndaki seçim listesi için gruplar. */
export const SCENE_SKETCH_GROUPS: { label: string; keys: SceneSketchKey[] }[] = [
  { label: "Genel", keys: ["genel-han", "genel-kamp", "genel-magara"] },
  { label: "Sonlar", keys: ["son-zafer", "son-kacis", "son-yenilgi"] },
  { label: "Karaçam Değirmeni", keys: ["karacam-koy", "karacam-kurtlar", "karacam-degirmen", "karacam-esir", "karacam-mahzen", "karacam-kript", "karacam-safak", "karacam-veda"] },
];

export const SCENE_SKETCH_KEYS = Object.keys(SCENE_SKETCHES) as [SceneSketchKey, ...SceneSketchKey[]];

/** Bitiş sahnesinde eskiz yoksa sonun türüne göre kullanılan genel çizim. */
export const ENDING_SKETCH: Record<"victory" | "defeat" | "neutral", SceneSketchKey> = {
  victory: "son-zafer",
  defeat: "son-yenilgi",
  neutral: "son-kacis",
};

export function isSceneSketch(key: unknown): key is SceneSketchKey {
  return typeof key === "string" && Object.prototype.hasOwnProperty.call(SCENE_SKETCHES, key);
}
