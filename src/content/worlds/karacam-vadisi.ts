// "Karaçam Vadisi" — "Karaçam Değirmeni" macerasının geçtiği özgün bölge.
import type { WorldTemplate } from "./index";

export const KARACAM_VADISI: WorldTemplate = {
  key: "karacam-vadisi",
  name: "Karaçam Vadisi",
  summary: "Kara çam ormanlarıyla çevrili, kurumuş bir derenin beslediği küçük bir vadi.",
  map: { name: "Karaçam Vadisi", kind: "region", width: 1000, height: 700 },
  locations: [
    {
      key: "cinarli", name: "Çınarlı Kasabası", kind: "city", x: 95, y: 110,
      summary: "Vadinin kuzeybatısında, pazarı ve tüccarlarıyla bilinen kasaba.",
      description: "Karaçam köylüleri tahıllarını ve odunlarını Çınarlı pazarında satar. Kasabanın asırlık çınarının gölgesinde her hafta panayır kurulur.",
      history: "Kasaba, eski kral yolunun bir han durağı olarak kurulmuştur.",
    },
    {
      key: "karacam-koyu", name: "Karaçam Köyü", kind: "village", x: 215, y: 430,
      summary: "Oduncuların ve değirmenin ununa bağımlı çiftçilerin yaşadığı köy.",
      description: "Taş temelli, ahşap evlerden oluşan sessiz bir köy. Meydanın ortasındaki eski kuyunun başında köy meclisi toplanır. Muhtar Selvi Hanım köyü yirmi yıldır yönetiyor.",
      history: "Köy, Davut'un dedesinin dereye kurduğu değirmenin etrafında büyüdü. Dere kuruyunca köyün talihi de döndü.",
    },
    {
      key: "yorgun-kaz", name: "Yorgun Kaz Meyhanesi", kind: "inn", x: 150, y: 505,
      summary: "Köyün tek meyhanesi; oduncuların akşam uğrak yeri.",
      description: "Meyhaneci Hamza, köyde dönen her dedikoduyu bilir ama kolay kolay anlatmaz. Ocağın üstünde asılı paslı bir balta, Hamza'nın gençliğinden kalma.",
    },
    {
      key: "karacam-ormani", name: "Karaçam Ormanı", kind: "forest", x: 455, y: 340,
      summary: "Köyle değirmen arasındaki sık, karanlık çam ormanı.",
      description: "Ağaçların arasından geçen eski orman yolu, değirmene giden tek düz yoldur. Son zamanlarda kurtlar köye her zamankinden fazla yaklaşıyor.",
    },
    {
      key: "avci-kulubesi", name: "Avcı Ayşe'nin Kulübesi", kind: "camp", x: 410, y: 165, hidden: true,
      summary: "Ormanın kuzeyinde, yalnız yaşayan bir avcının kulübesi.",
      description: "Kekik ve duman kokan küçük bir kulübe. Ayşe, ormandaki her patikayı ve vadinin eski hikâyelerini bilir.",
    },
    {
      key: "kartal-tepesi", name: "Kartal Tepesi", kind: "mountain", x: 690, y: 175,
      summary: "Değirmeni tepeden gören kayalık bir sırt.",
      description: "Geyik patikaları ve yosunlu kayalarla kaplı tepe, değirmenin arkasına inen dolambaçlı bir yol sunar.",
    },
    {
      key: "kuru-dere-koprusu", name: "Kuru Dere Köprüsü", kind: "landmark", x: 640, y: 430,
      summary: "Kurumuş dere yatağının üzerindeki çürük tahtalı köprü.",
      description: "Bir zamanlar coşkun akan derenin yatağında artık yalnızca çakıl ve kuru otlar var. Köprü, değirmene giden yolun son durağıdır.",
    },
    {
      key: "degirmen", name: "Karaçam Değirmeni", kind: "landmark", x: 805, y: 330,
      summary: "Dere kuruduğundan beri duran — ama geceleri çarkı dönen eski değirmen.",
      description: "Üç katlı, taş gövdeli değirmenin dev çarkı suyu olmadığı halde dönüyor. Kanatlarından yeşil bir ışık damlıyor.",
      history: "Değirmeni Davut'un dedesi kurdu ve eski bir mezarlığın üstüne, büyük değirmen taşıyla mezarlığın kapağını örttü.",
      secrets: "Kemikçi (ölü çağırıcı çırak) değirmenin altındaki mezarlıkta ritüel yapıyor. Goblinler ona aç bırakılarak hizmet ediyor.",
    },
    {
      key: "kemik-mahzeni", name: "Kemik Mahzeni", kind: "dungeon", x: 860, y: 420, hidden: true,
      summary: "Değirmenin altındaki unutulmuş mezarlık.",
      description: "Tavanı alçak, yuvarlak bir mahzen; duvarlarında boş mezar nişleri. Merdivenlerde eski bir ok tuzağı var.",
      history: "Vadinin ilk yerleşimcilerinin mezarlığı; adları çoktan unutuldu.",
      secrets: "Basamakların ortasındaki yüksek taş bir basınç plakası. Kemik çemberi bozulursa zombi dağılır.",
    },
  ],
  links: [
    { from: "cinarli", to: "karacam-koyu", kind: "road", travelDays: 1 },
    { from: "karacam-koyu", to: "yorgun-kaz", kind: "road" },
    { from: "karacam-koyu", to: "karacam-ormani", kind: "road", travelDays: 0.2 },
    { from: "karacam-ormani", to: "kuru-dere-koprusu", kind: "road", travelDays: 0.2 },
    { from: "kuru-dere-koprusu", to: "degirmen", kind: "road" },
    { from: "karacam-ormani", to: "avci-kulubesi", kind: "trail" },
    { from: "karacam-ormani", to: "kartal-tepesi", kind: "trail" },
    { from: "kartal-tepesi", to: "degirmen", kind: "trail" },
    { from: "degirmen", to: "kemik-mahzeni", kind: "secret-passage", hidden: true },
  ],
};
