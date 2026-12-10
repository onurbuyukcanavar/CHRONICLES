// Sahne eskizleri kataloğu (yalnızca veri). Çizimlerin kendisi src/components/sketch/scenes.tsx içindedir;
// sunucu yalnızca bu listeyi kullanarak bilinmeyen anahtarları ayıklar.

export const SCENE_SKETCHES = {
  "karacam-koy": "Karaçam köy meydanında, alacakaranlık",
  "karacam-kurtlar": "Sisli ormanda kurt sürüsü",
  "karacam-degirmen": "Kuru derenin kıyısındaki değirmen",
  "karacam-kript": "Kemik mahzenindeki ritüel",
  "karacam-safak": "Şafakta köye dönüş",
} as const;

export type SceneSketchKey = keyof typeof SCENE_SKETCHES;

export function isSceneSketch(key: unknown): key is SceneSketchKey {
  return typeof key === "string" && Object.prototype.hasOwnProperty.call(SCENE_SKETCHES, key);
}
