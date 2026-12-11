// Kül Tacı — İkinci Perde: "Yollar". Bataklık ve Kara Nine, Kemerli Köprü ve Kardeşlik, Kral Yolu ve Yanık Manastır,
// Yolbaşı Hanı'nda Kuzgun'un sırrı.
import type { Scene } from "@/engine/gamebook";

export const PERDE_2: Scene[] = [
  // ─────────────── Bataklık ───────────────
  {
    id: "bataklik",
    title: "Sisli Bataklık",
    location: "Sisli Bataklık",
    place: "sisli-bataklik",
    mood: "eerie",
    lighting: "dim",
    timeOfDay: "afternoon",
    weather: "fog",
    visibility: "poor",
    temperature: "cold",
    sound: "forest-night",
    text:
      "Bataklıkta sis yerden yükselmiyor; gökten iniyor. Söğütlerin eğri dalları sisin içinden pençe gibi uzanıyor ve dallarda kemik muskalar asılı: kuş kafatasları, ip geçirilmiş balık omurları, minik çanlar.\n\n" +
      "Nare değişiyor burada. Omuzları gevşiyor, adımları hafifliyor. Bir muskaya dokunuyor, bir başkasının ipini düzeltiyor. \"Bunları ben asmıştım,\" diyor. \"Sekiz yaşındayken. Nine, 'kemikler yolu hatırlar,' derdi.\"\n\n" +
      "Uzakta, sisin içinde, yeşil ışıklar dans ediyor. Sıcak, davetkâr, insanın içini ısıtan ışıklar.\n\n" +
      "\"Onlara bakma,\" diyor Nare, sesini hiç yükseltmeden. \"Onlara bakarsan, onlar da sana bakar.\"",
    onEnter: [{ type: "flag", flag: "bataklik-goruldu" }, { type: "reveal", location: "sisli-bataklik", level: "known" }],
    choices: [
      {
        id: "muska", label: "Nare'nin kemik muskalarını takip et", hint: "Hayatta Kalma",
        check: {
          kind: "check", skill: "survival", dc: 11,
          success: { text: "Muskadan muskaya, kökten köke atlayarak ilerliyorsunuz. Su hiç dizinizi geçmiyor. Akşamüstü sisin içinden kazıklar üstünde eğri bir kulübe beliriyor; bacasından yeşil bir duman yükseliyor.", goto: "nine" },
          failure: { text: "Bir kökün yosunlu sırtında kayıyorsun ve bele kadar kara suya batıyorsun. Su kıpırdıyor. Sisin içinde, sisle aynı renkte bir şey sana doğru kayıyor.", goto: "sis-yilanlari" },
        },
      },
      { id: "isik", label: "Yeşil ışıklara doğru yürü", text: "Işıklar uzaklaşmıyor; bekliyor. Sen yaklaştıkça sıcaklık artıyor — ta ki suyun içinden pulları sisle aynı renkte başlar yükselinceye kadar.", goto: "sis-yilanlari" },
    ],
  },
  {
    id: "sis-yilanlari",
    title: "Sisin Altında",
    location: "Sisli Bataklık",
    place: "sisli-bataklik",
    mood: "combat",
    lighting: "dim",
    timeOfDay: "afternoon",
    weather: "fog",
    sound: "battle",
    text: "İki yılan suyun içinden sana doğru süzülüyor; yalnızca gözleri sisin içinde görünüyor. Nare bir kökün üstüne tırmanmış, Kuzgun bir söğüt dalına asılmış. Su belinde ve yılanlar bunu biliyor.",
    onEnter: [{ type: "codex", ref: "monster:sis-yilani", level: "heard" }],
    choices: [
      {
        id: "savas", label: "Bir köke sırtını ver ve savaş",
        combat: {
          monsters: [{ key: "sis-yilani", count: 2 }],
          victory: { text: "Son yılan kara suya gömülüp gidiyor. Nare kökten iniyor, elini tutuyor ve seni sudan çıkarıyor. \"Bundan sonra,\" diyor, \"benim muskalarımı takip et.\"", goto: "nine" },
          flee: { text: "Söğüt dalına sıçrayıp kendini sudan çekiyorsun. Yılanlar bir süre aşağıda dönüyor, sonra sise karışıyor.", goto: "nine" },
          defeat: { text: "Zehir damarlarında yanarken Nare'nin seni sudan çektiğini hissediyorsun. Gözlerini açtığında yeşil bir ateşin başındasın ve yaşlı, kör bir kadın alnına ıslak bir bez koyuyor.", goto: "nine" },
        },
      },
    ],
  },
  {
    id: "nine",
    title: "Kara Nine",
    location: "Kara Nine'nin kulübesi",
    place: "nine-kulubesi",
    mood: "mysterious",
    lighting: "dim",
    timeOfDay: "dusk",
    sound: "forest-night",
    illustration: "kul-nine",
    text:
      "Kulübenin içi otlar, kökler ve kurutulmuş kurbağalarla dolu. Ocakta yeşil bir ateş yanıyor ama ısıtmıyor; sadece aydınlatıyor. Ateşin başında, iki gözü de süt beyazı, yüzü bataklık kadar kırışık, minicik bir kadın oturuyor.\n\n" +
      "\"Kızım,\" diyor, Nare daha kapıdan girmeden. \"Kızım geldi. Hem de yanında üç mühür.\"\n\n" +
      "Nare koşup yaşlı kadının dizlerine kapanıyor. Kara Nine onun saçlarını okşarken kör gözleri sana dönüyor — ve gördüğünden eminsin; seni, mührünü, içini.\n\n" +
      "\"Otur,\" diyor. \"Uzun bir hikâye bu. Ve sonu henüz yazılmadı.\"",
    onEnter: [
      { type: "reveal", location: "nine-kulubesi", level: "discovered" },
      { type: "journal", category: "npc", title: "Kara Nine", content: "Nare'yi büyüten kör bataklık cadısı. Mühürleri benden daha iyi tanıyor." },
    ],
    choices: [
      {
        id: "muhur", label: "\"Bu mühür ne, Nine? Lanet mi?\"", once: true,
        text: "Nine kıkırdıyor; sesi kurumuş saz gibi. \"Lanet mi? Herkes öyle sanır. Hayır, yavrum. Mühür bir kilittir. Kapının üstündeki kilit lanet midir? Kilidin ardında ne olduğuna bağlı.\"\n\nYeşil ateşe bir tutam ot atıyor; dumanın içinde bir an yedi taş beliriyor, bir çember. \"Kilidi kıran, kapıyı açar. Bunu unutma. Sana kim 'arındırırım' derse, önce ne açacağını sor.\"",
        effects: [{ type: "flag", flag: "nine-uyari" }, { type: "reveal", location: "yedi-tas", level: "known" }, { type: "journal", category: "discovery", title: "Nine'nin uyarısı", content: "'Mühür bir kilittir. Kilidi kıran kapıyı açar. Sana arındırırım diyene önce ne açacağını sor.' Nine bir de yedi taşlı bir çemberden söz etti." }],
      },
      {
        id: "nare", label: "\"Nare'nin mührü neden diğerlerinden hızlı yanıyor?\"", once: true,
        text: "Nine'nin eli Nare'nin saçında duruyor. Uzun bir sessizlik. \"Çünkü onunki yürek,\" diyor sonunda. \"Yedi kilidin yedincisi. Ötekiler kapıyı tutar, yürek ise… kapının ardındakinin kalbini.\" Nare başını kaldırıyor. Nine onun yanağını okşuyor. \"Ötekiler kırılırsa, yürek yalnız kalır. Yalnız kalan kilit yanar, kızım. Senin kolun ondan yanıyor. Biri öteki mühürleri söküyor.\"\n\nNare'nin yüzündeki korkuyu görüyorsun. Ve altında, bir şeyin daha doğduğunu: öfke.",
        effects: [{ type: "flag", flag: "yurek-muhur" }, { type: "flag", flag: "nare-bag-3" }, { type: "journal", category: "discovery", title: "Yürek Mührü", content: "Nare'nin mührü yedinci mühür, 'yürek'. Öteki mühürler sökülürse yürek yalnız kalıp yanıyor. Biri mühürleri söküyor — Nare'nin kolu bu yüzden yanıyor." }],
      },
      {
        id: "sovalye", label: "\"Nare'yi sana kim getirdi?\"", once: true,
        text: "\"Bir şafak şövalyesi,\" diyor Nine. \"On yedi yıl önce, bir fırtına gecesi. Zırhı yanmış, yüzü isli, kucağında bir bebek. 'Onu Tarikat'tan sakla,' dedi. 'Ondan da sakla.' Kimden, demedim. Sormak bana düşmezdi.\" Kör gözleri Elvan'ın kılıcına dönüyor. \"Kılıcının kabzasında bir kurdele vardı. Senin kurdelenin aynısı, kızım.\"\n\nElvan'ın eli kurdeleye gidiyor. Yüzü bembeyaz.",
        requires: { flag: "elvan-katildi" },
        effects: [{ type: "flag", flag: "taylan-ipucu" }, { type: "flag", flag: "elvan-bag-2" }],
      },
      {
        id: "madalyon", label: "Nare'nin annesinden bir şey kalıp kalmadığını sor", once: true,
        text: "Nine kalkıp kulübenin dibindeki bir sandığı açıyor ve bir madalyon çıkarıyor: gümüş, ortasında minik bir yedi köşeli yıldız. \"Bebeğin boynundaydı.\" Nare madalyonu avucunda tutuyor, açıyor. İçinde bir saç lülesi ve tek kelime kazılı: *Yaşa.*",
        effects: [{ type: "flag", flag: "nare-madalyon" }, { type: "flag", flag: "nare-bag-3" }],
      },
      { id: "gece", label: "Ateşin başında geceyi geçir", goto: "nine-gece" },
    ],
  },
  {
    id: "nine-gece",
    title: "Kapıdaki Kül",
    location: "Kara Nine'nin kulübesi",
    place: "nine-kulubesi",
    mood: "combat",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "fog",
    sound: "battle",
    text:
      "Gece yarısı yeşil ateş birden sönüyor. Karanlıkta Nine'nin sesi: \"Geldiler.\"\n\n" +
      "Kulübenin kapısına bir yumruk iniyor. Bir daha. Dışarıda, sisin içinde, yüzleri külle boyanmış figürler; ellerinde ince, eğri hançerler. Biri ilahi okuyor, eski bir dilde. Diğeri sesleniyor: \"Yürek'i ver, kocakarı. Efendimiz uyanıyor ve kalbini istiyor.\"\n\n" +
      "Nine yerinden kalkıyor. Bastonunu iki eliyle tutuyor. \"Kızım,\" diyor, sesi hiç titremeden. \"Arka pencere. Şimdi.\"",
    onEnter: [{ type: "codex", ref: "monster:kul-rahibi", level: "heard" }],
    triggers: [
      {
        id: "elvan-gelir", requires: { noneFlags: ["elvan-katildi"] },
        text: "Ve o anda dışarıdan bir çığlık, sonra çelik sesi. Sisin içinden beyaz bir kalkan beliriyor; bir rahip suya yuvarlanıyor. Kalkanı taşıyan kadın — kır saçlı, kaşı yaralı bir şövalye — kapının önüne dikiliyor. \"Şafak Tarikatı'ndan Elvan!\" diye haykırıyor. \"Bu kapı kapalı!\" Sonra omzunun üstünden sana bakıyor: \"Kızı deltadan beri izliyorum. Tartışmayı sonra yaparız.\"",
        effects: [{ type: "flag", flag: "elvan-katildi" }, { type: "flag", flag: "elvan-bag-1" }],
      },
    ],
    choices: [
      {
        id: "elvan", label: "Elvan'la birlikte kapıyı tut", requires: { flag: "elvan-katildi" },
        combat: {
          monsters: [{ key: "kul-rahibi", count: 2 }],
          victory: { text: "Son rahip sise kaçıyor; ardında küllü ayak izleri bırakarak. Kulübe ayakta. Nine ayakta. Nare'nin elleri titriyor ama yaşıyor.", effects: [{ type: "flag", flag: "nine-yasadi" }, { type: "flag", flag: "elvan-bag-2" }], goto: "nine-veda" },
          defeat: { text: "Yere yığılıyorsun. Son gördüğün şey Nine'nin bastonunu kaldırıp rahiplerin arasına yürüdüğü. Gözlerini açtığında şafak sökmüş ve Elvan seni kulübeden uzağa, bir kayığa taşıyor. Nine'den haber yok.", effects: [{ type: "flag", flag: "nine-oldu" }], goto: "nine-veda" },
          flee: { text: "Arka pencereden atlıyorsunuz. Kulübeden bir çığlık, sonra yeşil bir alev patlaması. Nine… kapıyı tutuyor.", effects: [{ type: "flag", flag: "nine-oldu" }], goto: "nine-veda" },
        },
      },
      {
        id: "kapi", label: "Kapıyı tek başına tut, Nare kaçsın",
        combat: {
          monsters: [{ key: "kul-rahibi", count: 3 }],
          victory: { text: "Üçüncü rahip de düşünce sis sessizleşiyor. Arkanda Nine'nin nefes sesi; hırıltılı, yorgun ama canlı. \"Kapıyı tuttun,\" diyor. \"Bunu kimse benim için yapmamıştı.\"", effects: [{ type: "flag", flag: "nine-yasadi" }, { type: "xp", amount: 50, reason: "Kulübenin kapısı" }], goto: "nine-veda" },
          defeat: { text: "Karanlık. Uzaktan Nare'nin çığlığı. Sonra yeşil bir alev ve bir kadının son ilahisi. Gözlerini açtığında kulübe yanmış, Nare küllerin başında diz çökmüş, Kuzgun seni sürükleyerek çıkarmış.", effects: [{ type: "flag", flag: "nine-oldu" }], goto: "nine-veda" },
          flee: { text: "Kendini pencereden atıyorsun. Arkanda kapı kırılıyor; Nine'nin sesi bir ilahiye dönüşüyor, sonra yeşil bir alev.", effects: [{ type: "flag", flag: "nine-oldu" }], goto: "nine-veda" },
        },
      },
      {
        id: "kac", label: "Nine'nin dediğini yap: Nare'yi pencereden kaçır",
        text: "Nare'yi belinden kavrayıp pencereye taşıyorsun. Çırpınıyor, Nine'ye uzanıyor. Arkanızda Nine kapıyı açıyor — açıyor! — ve bastonunu yere vuruyor. Bütün bataklık yeşil yanıyor. O alevin içinde bir an yaşlı kadının dimdik duran siluetini görüyorsun.",
        effects: [{ type: "flag", flag: "nine-oldu" }, { type: "flag", flag: "nare-kirgin" }],
        goto: "nine-veda",
      },
    ],
  },
  {
    id: "nine-veda",
    title: "Kemikler Yolu Hatırlar",
    location: "Sisli Bataklık'ın doğu kıyısı",
    place: "sisli-bataklik",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "dawn",
    weather: "fog",
    sound: "forest-day",
    text: "Bataklığın doğu kıyısında şafak sökerken susuyorsunuz.",
    triggers: [
      {
        id: "yasadi", requires: { flag: "nine-yasadi" },
        text: "Nine sizi bataklığın kıyısına kadar uğurluyor. Nare'nin elini avucuna alıp içine iki küçük şişe bırakıyor: yeşil, yosun kokan iksirler. \"Kül otu,\" diyor. \"Yaraya iyi gelir.\" Sonra sana dönüyor. \"Onu denize götür,\" diyor alçak sesle. \"Ne olursa olsun, bir kez denizi görsün.\"",
        effects: [{ type: "item", key: "potion-of-healing", qty: 2 }, { type: "journal", category: "npc", title: "Nine'nin ricası", content: "'Onu denize götür. Ne olursa olsun, bir kez denizi görsün.'" }],
      },
      {
        id: "oldu", requires: { flag: "nine-oldu" },
        text: "Kulübeden geriye yalnızca kazıklar kaldı. Nare küllerin arasından bir şey çıkarıyor: Nine'nin bastonunun yanmamış ucu, bir kuş kafatası. Onu ipine geçirip boynuna takıyor. Ağlamıyor. Bu, ağlamasından daha kötü.\n\n\"Onlar kimdi?\" diye soruyor sonunda, kimseye bakmadan. \"'Efendimiz uyanıyor' dediler. Kimin efendisi?\"\n\nKimse cevap veremiyor.",
        effects: [{ type: "journal", category: "failure", title: "Nine'nin ölümü", content: "Yüzü külle boyalı rahipler Nare'yi almaya geldi. Nine kapıyı tuttu ve yeşil bir alevin içinde öldü. 'Efendimiz uyanıyor,' dediler." }],
      },
    ],
    choices: [
      { id: "han", label: "Doğuya, Yolbaşı Hanı'na yürü", effects: [{ type: "reveal", location: "yolbasi-hani", level: "known" }], goto: "yolbasi" },
      { id: "kral", label: "Güneydoğuya, Eski Kral Yolu'na in", effects: [{ type: "reveal", location: "kral-yolu", level: "known" }], goto: "kral-yolu" },
      {
        id: "sar", label: "Nare'nin yanına otur, bir şey söyleme", once: true, requires: { flag: "nine-oldu" },
        text: "Yanına oturuyorsun. Uzun süre öyle kalıyorsunuz. Sonra Nare başını omzuna yaslıyor. \"Sen de mi gideceksin?\" diye fısıldıyor. \"Herkes gidiyor.\" Cevap vermeden önce o uyuyakalıyor.",
        effects: [{ type: "flag", flag: "nare-bag-4" }],
      },
    ],
  },

  // ─────────────── Kemerli Köprü ───────────────
  {
    id: "kopru",
    title: "Yedi Kemer",
    location: "Kemerli Köprü",
    place: "kemerli-kopru",
    mood: "tense",
    lighting: "bright",
    timeOfDay: "noon",
    weather: "clear",
    sound: "forest-day",
    text:
      "Köprü yedi kemer üstünde ırmağı aşıyor; taşları yosunlu, korkulukları yer yer yıkılmış. Ortadaki eski gümrük kulübesinin önünde altı adam var. Yüzleri koyu bezlerle sarılı, bilekleri de. Biri kulübenin damına oturmuş, dizinde bir yay. Lider gibi duran ise iri yarı, sol kulağının yerinde yalnızca bir yara izi olan bir adam.\n\n" +
      "\"Geçiş parası,\" diyor Tek Kulak. \"Kişi başı beş altın. Mühürlüyse on.\"\n\n" +
      "\"Mühürlü olduğumuzu nereden çıkardın?\" diyor Kuzgun.\n\n" +
      "Adam güler gibi yapıyor. \"Nereden mi? Ben de öyleyim de ondan, kardeşim.\"",
    choices: [
      {
        id: "nisan", label: "Kardeşlik nişanını göster", requires: { flag: "kardeslik-nisan" },
        text: "Nişanı avucunda açıyorsun. Tek Kulak'ın gözleri büyüyor. Elini kalbine koyup başını eğiyor — ardından bütün adamları. \"Kardeşler,\" diyor. \"Neden önce söylemediniz?\"",
        goto: "kardeslik-kopru",
      },
      {
        id: "goster", label: "Bileğindeki bezi çöz ve mührünü göster", hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 12,
          success: { text: "Mührünü güneşe tutuyorsun. Tek Kulak kendi bileğindeki bezi çözüyor: aynı yedi köşe, aynı kor. İki mühür bir an aynı anda nabız atıyor. \"Mühürlüden para almayız,\" diyor yayını indirerek. \"Hele bu kadar yanmışından.\"", goto: "kardeslik-kopru" },
          failure: { text: "\"Herkes mühür çizebilir,\" diyor Tek Kulak. \"Bıçakla, mürekkeple. Geçen ay iki Gümüş Muhafız böyle girdi aramıza.\" Yay sana doğrulmuş. \"On altın. Ya da ırmak.\"", effects: [{ type: "flag", flag: "kopru-gergin" }] },
        },
        once: true,
      },
      {
        id: "kuzgun", label: "Kuzgun'un yüzündeki tanıdık ifadeye bak", once: true,
        text: "Kuzgun Tek Kulak'a bakıyor, sonra yüzünü buruşturuyor. \"Saruhan,\" diyor. \"Seni boğulmuş sanıyordum.\" Tek Kulak'ın ağzı açık kalıyor: \"Kuzgun? Çinçin Hanı'nın Kuzgun'u? Seni darağacında sanıyordum!\" İki adam birbirine sarılıyor, sonra itişiyor, sonra yine sarılıyor. \"Bu adam,\" diyor Saruhan sana, \"bir zamanlar Anzara'nın en iyi kilit açıcısıydı. Sonra Naip'in adamlarıyla iş yapmaya başladı.\" Kuzgun'un gülüşü bir anlığına donuyor.",
        effects: [{ type: "flag", flag: "kuzgun-gecmis" }, { type: "flag", flag: "kuzgun-suphe" }],
        goto: "kardeslik-kopru",
      },
      { id: "ode", label: "Parayı öde ve geç (15 altın)", requires: { minGold: 15 }, effects: [{ type: "gold", amount: -15 }], text: "Tek Kulak altınları sayıp kenara çekiliyor. \"İyi yolculuklar. Anzara'da bileğinizi saklayın.\"", goto: "yolbasi" },
      {
        id: "savas", label: "Silahını çek ve geçişi zorla",
        combat: {
          monsters: [{ key: "bandit", count: 2 }],
          victory: {
            text: "Üç adam köprünün taşlarına seriliyor; ötekiler ırmağa atlayıp kaçıyor. Birinin yüzündeki bezi çekiyorsun: on beş yaşında bir oğlan. Bileğinde mühür. Gözleri açık. Tek Kulak uzaktan, ırmağın içinden bağırıyor: \"Naip'in köpekleri! Hepiniz aynısınız!\"",
            effects: [{ type: "flag", flag: "kopru-katliam" }, { type: "journal", category: "combat", title: "Kemerli Köprü", content: "Köprüdeki adamlarla savaştım. Ölenlerden biri on beş yaşında, mühürlü bir oğlandı. Onlar haydut değil, kaçan mühürlülerdi." }],
            goto: "yolbasi",
          },
          flee: { text: "Korkuluğun yıkık kısmından ırmağa atlıyorsunuz. Akıntı sizi aşağıya, kıyıya taşıyor; ıslak ve eli boş.", goto: "yolbasi" },
        },
      },
    ],
  },
  {
    id: "kardeslik-kopru",
    title: "Kardeşler",
    location: "Kemerli Köprü, gümrük kulübesi",
    place: "kemerli-kopru",
    mood: "calm",
    lighting: "dim",
    timeOfDay: "dusk",
    sound: "village-evening",
    text:
      "Akşam gümrük kulübesinde bir kazan çorba kaynıyor. Yüzlerindeki bezleri çözmüşler: bir demirci, iki balıkçı kardeş, bir kâtip, bir ebe, Saruhan. Hepsinin bileğinde mühür. Hepsinin bir hikâyesi var ve hepsi aynı yerde bitiyor: *\"Biri bizi Naip'e satmak istedi.\"*\n\n" +
      "\"Kül Kardeşliği,\" diyor Saruhan, kaşığını sallayarak. \"Bizi Anzara'da Demir Ana yönetir; Kül Sokağı'nda, şehrin altında. Kimseye satılmayan, kimseye diz çökmeyen mühürlüler.\"\n\n" +
      "\"Naip'in arınmasına inanmıyor musunuz?\" diye soruyor Nare.\n\n" +
      "Saruhan'ın kaşığı havada kalıyor. \"Kardeşliğin yarısı inanıyor,\" diyor sonunda. \"Demir Ana inanmıyor. Ben… kardeşimi geçen yıl törene gönderdim. 'Arındı' dediler. Kül Bahçesi'nde dinleniyormuş. Bir yıldır dinleniyor.\"",
    onEnter: [{ type: "reveal", location: "kul-sokagi", level: "known" }, { type: "flag", flag: "kardeslik-tanis" }],
    choices: [
      { id: "nisan", label: "Saruhan'dan bir Kardeşlik nişanı iste", requires: { notFlag: "kardeslik-nisan" }, once: true, text: "Saruhan boynundan bir ip çıkarıyor; ucunda kömürle karartılmış demir bir yıldız. \"Kül Sokağı'nın kapısında bunu göster. 'Saruhan gönderdi' de.\"", effects: [{ type: "flag", flag: "kardeslik-nisan" }] },
      {
        id: "ece", label: "\"Sazköy'den küçük bir kız ve annesi gelecek. Onlara göz kulak olun.\"", requires: { flag: "ece-tehlikede" }, once: true,
        text: "Saruhan başını sallıyor. \"Balıkçı kardeşler yarın sabah deltaya iner.\" Üç gün sonra, Yolbaşı Hanı'nda bir kayıkçı sana küçük bir not getirecek, çocuk elinden: *\"Şarkım hâlâ çalıyor. — Ece\"*",
        effects: [{ type: "flag", flag: "ece-kurtarildi" }, { type: "xp", amount: 50, reason: "Ece'yi kurtarmak" }],
      },
      { id: "manastir", label: "\"Kral Yolu'ndaki manastır hakkında ne biliyorsunuz?\"", once: true, text: "\"Yanık Manastır mı? Bizimkiler orada. Kâtip Sedef'in yuvası. Eski Tarikat kitaplarını okur durur. Bir şey bulmuş, diyorlar — Demir Ana'ya bile söylemeden önce kendisi emin olmak istiyormuş.\"", effects: [{ type: "reveal", location: "yanik-manastir", level: "known" }] },
      { id: "han", label: "Sabah Yolbaşı Hanı'na doğru yola çık", goto: "yolbasi" },
      { id: "kral", label: "Sabah Kral Yolu'ndan manastıra git", goto: "kral-yolu" },
    ],
  },

  // ─────────────── Kral Yolu ve Yanık Manastır ───────────────
  {
    id: "kral-yolu",
    title: "Diz Çökmüş Devler",
    location: "Eski Kral Yolu",
    place: "kral-yolu",
    mood: "eerie",
    lighting: "bright",
    timeOfDay: "afternoon",
    weather: "wind",
    sound: "forest-day",
    text:
      "Kral Yolu tek parça siyah taştan; üç yüz yılda bir çatlak bile vermemiş. İki yanında, her yüz adımda bir, dev heykeller diz çökmüş duruyor. Hepsinin başı kırılmış. Hepsinin göğsünde, kalbin yerinde, yedi köşeli bir oyuk.\n\n" +
      "Rüzgâr heykellerin arasından geçerken bir uğultu çıkarıyor. Bileğindeki mühür o uğultuyla birlikte titriyor.\n\n" +
      "Elvan heykellerin önünden geçerken başını eğiyor. \"Fethedilen yedi şehrin kralları,\" diyor. \"Vahrâm onları diz çöktürüp heykele çevirdi. Kalplerini de taç için aldı. Kül Tacı yedi kalpten dövülmüştü.\"",
    choices: [
      {
        id: "tarih", label: "Heykellerin kaidelerindeki yazıları oku", hint: "Tarih", once: true,
        check: {
          kind: "check", skill: "history", dc: 12,
          success: { text: "Eski Velhanca. Her kaidede bir şehrin adı ve aynı cümle: *\"Diz çöktü, yaşadı.\"* Sonuncu heykelin kaidesinde ise başka bir şey yazıyor, sonradan kazınmış, daha kaba bir el: *\"Yedi kilit, yedi kan. Kral ölmedi; bekliyor.\"* Altında Şafak Tarikatı'nın güneşi.", effects: [{ type: "flag", flag: "vahram-tarih" }, { type: "journal", category: "discovery", title: "Kral Yolu yazıtı", content: "Son heykelin kaidesinde Tarikat'ın güneşiyle: 'Yedi kilit, yedi kan. Kral ölmedi; bekliyor.'" }] },
          failure: { text: "Harfler eski ve aşınmış. Yalnızca 'diz' ve 'yaşa' kelimelerini seçebiliyorsun." },
        },
      },
      {
        id: "gizli", label: "Yolu bırak, heykellerin gölgesinden gizlice ilerle", hint: "Gizlilik",
        check: {
          kind: "check", skill: "stealth", dc: 13,
          success: { text: "Gölgeden gölgeye ilerliyorsunuz. Bir heykelin dibinde iki Küllenmiş, yüzleri yola dönük, kıpırtısız bekliyor; yanlarından geçip gidiyorsunuz. Akşamüstü dağın yamacında yanık bir manastırın kararmış kulesi beliriyor.", goto: "manastir" },
          failure: { text: "Bir taş yuvarlanıyor. Heykelin dibindeki iki kıpırtısız gölge başlarını çeviriyor — közden gözler.", goto: "kral-pusu" },
        },
      },
      { id: "yol", label: "Kral Yolu'ndan dosdoğru yürü", goto: "kral-pusu" },
    ],
  },
  {
    id: "kral-pusu",
    title: "Adlarını Unutanlar",
    location: "Eski Kral Yolu",
    place: "kral-yolu",
    mood: "combat",
    lighting: "bright",
    timeOfDay: "afternoon",
    sound: "battle",
    text: "İki Küllenmiş heykellerin dibinden kalkıyor. Biri bir kadın — saçında hâlâ bir balıkçı tokası. Öteki bir oğlan; on iki yaşında olmalı. İkisi de adlarını fısıldıyor. Nare'nin yüzü griye dönüyor. \"Bunlar törene gidenler,\" diyor. \"Saruhan'ın anlattığı gibi. Arınanlar.\"",
    choices: [
      {
        id: "savas", label: "Onları huzura kavuştur",
        combat: {
          monsters: [{ key: "kullenmis", count: 2 }],
          victory: {
            text: "Kül, rüzgârla heykellerin arasına dağılıyor. Oğlanın küllerinin arasında bir şey parlıyor: Naip'in fener mührünü taşıyan küçük bir teneke plaka. Üstünde kazılı: *\"Arındı. Kül Bahçesi, sıra 41.\"*",
            effects: [{ type: "flag", flag: "aritilmis-plaka" }, { type: "journal", category: "discovery", title: "Sıra 41", content: "Kral Yolu'nda iki Küllenmiş'i yendim. Birinin külünden Naip'in mührüyle bir plaka çıktı: 'Arındı. Kül Bahçesi, sıra 41.' Törende 'arınanlar' küllenmiş olarak dolaşıyor." }],
            goto: "manastir",
          },
          flee: { text: "Yol boyunca koşuyorsunuz. Küllenmişler yavaş; ama arkanızdan gelen fısıltıları uzun süre duyuyorsunuz.", goto: "manastir" },
          defeat: { text: "Kül ciğerlerine doluyor ve dünya kararıyor. Uyandığında taş bir zeminde, isli bir tavanın altındasın; yüzünde gözlük olan bir kadın yarana dikiş atıyor. \"Yanık Manastır'a hoş geldin,\" diyor. \"Bizimkiler seni yoldan topladı.\"", goto: "manastir" },
        },
      },
    ],
  },
  {
    id: "manastir",
    title: "Yanık Manastır",
    location: "Yanık Manastır",
    place: "yanik-manastir",
    mood: "mysterious",
    lighting: "dim",
    timeOfDay: "dusk",
    weather: "wind",
    sound: "crypt",
    illustration: "kul-manastir",
    text:
      "Manastırın çatısı yok; kütüphanenin rafları göğe açık. Yağmur, kar, güneş — otuz yıldır kitaplar hepsine katlanmış. Raflar kararmış, sayfaların çoğu kül; ama bazıları mumlu bez sarılarak, taş nişlere özenle saklanmış.\n\n" +
      "Kardeşlik'in nöbetçileri sizi kapıda karşılıyor ve içeri, gözlüklü, mürekkep lekeli parmaklı bir kadının yanına götürüyor. Kâtip Sedef. Bileğinde mühür, kucağında dev bir kitap.\n\n" +
      "\"Mühürlü, mühürlü, mühürlü,\" diyor bileklerinize bakarak, \"ve…\" — Elvan'ın zırhını görünce yüzü donuyor — \"bir Şafak şövalyesi. Kendi tarikatının yaktığı manastıra hoş geldin, şövalye.\"",
    onEnter: [{ type: "flag", flag: "manastir-goruldu" }, { type: "reveal", location: "yanik-manastir", level: "discovered" }],
    choices: [
      {
        id: "arsiv", label: "Sedef'e ne bulduğunu sor", goto: "arsiv",
      },
      {
        id: "yangin", label: "\"Tarikat mı yaktı? Kayıtlarda kaza yazıyor.\"", once: true,
        text: "Sedef gözlüğünü düzeltiyor. \"Kayıtlar Tarikat'ın kayıtları. Otuz yıl önce burada yaşlı bir rahip, Yedi Mühür Vakayinamesi'ni kopyalayıp halka okumak istedi. Bir gece bir avuç şövalye geldi. Sabah manastır yoktu.\" Elvan'a bakıyor. \"Ve şimdi sen o vakayinameyi okuyacaksın, şövalye. Bakalım hâlâ aynı yemini edebilecek misin.\"",
        effects: [{ type: "flag", flag: "manastir-yangin" }],
      },
    ],
  },
  {
    id: "arsiv",
    title: "Yedi Mühür Vakayinamesi",
    location: "Yanık Manastır, mühürlü bölme",
    place: "yanik-manastir",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "night",
    sound: "crypt",
    text:
      "Sedef sizi kütüphanenin altına, kurşun kaplı bir kapının ardına indiriyor. Yangın buraya ulaşmamış. Ortadaki taş kürsüde, demir köşeli bir kitap duruyor. Kapağında yedi köşeli bir yıldız; tam ortasında, kapağa işlenmiş, bir taç.\n\n" +
      "\"Üç aydır okuyorum,\" diyor Sedef, sesi titreyerek. \"Ve üç aydır kimseye söyleyemiyorum. Çünkü bu doğruysa, Kardeşlik'in yarısı, Tarikat'ın tamamı ve Naip'in bütün halkı… yanlış şeye inanıyor.\"\n\n" +
      "Kitabı açıyor. Sayfalar yaşlı, mürekkep pas renginde. İlk sayfada, süslü harflerle: *\"Kül Kral'ın Bağlanışı ve Yedi Kilidin Kanı Üzerine.\"*",
    choices: [
      {
        id: "oku", label: "Vakayinameyi kendin oku", hint: "Tarih",
        check: {
          kind: "check", skill: "history", dc: 12,
          success: { text: "Okuyorsun. Ve dünya ayağının altından kayıyor.", effects: [{ type: "flag", flag: "vakayiname-detay" }], goto: "gercek" },
          failure: { text: "Eski Velhanca harfler gözlerinin önünde dans ediyor. Sedef kitabı yavaşça kendine çekiyor. \"Ben okuyayım,\" diyor. Ve okuyor.", goto: "gercek" },
        },
      },
      { id: "sedef", label: "Sedef'ten okumasını iste", goto: "gercek" },
    ],
  },
  {
    id: "gercek",
    title: "Kilit",
    location: "Yanık Manastır, mühürlü bölme",
    place: "yanik-manastir",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    sound: "crypt",
    text:
      "*\"…ve Vahrâm, yedi şehrin yedi kalbini taç diye başına koyduğunda ölümden geçti; çünkü bedeni yandıkça taç onu yeniden dövdü. Kılıçla öldürülemedi. Ateşle yakılamadı. Şafak'ın ilk rahipleri o vakit karar verdi: Kralı öldüremiyorsak, böleriz.*\n\n" +
      "*Yedi Taş'ın çemberinde, kralın ruhu yedi parçaya bölündü ve her parça yedi şehrin hayatta kalan yedi çocuğunun kanına kilitlendi. Mühür, kilidin anahtar deliğidir. Kan aktıkça kilit kuşaktan kuşağa geçer. Mühür yanarsa, kral uyanıyordur. Mühür sökülürse, kilit kırılır ve kralın bir parçası özgür kalır.*\n\n" +
      "*Mührü sökülen taşıyıcının içinde kraldan geriye yalnızca kül kalır.*\n\n" +
      "*Bunu halka söylemeyin. Yoksa taşıyıcıları korumak yerine öldürürler. Söyleyin ki mühür bir lanettir. Korksunlar ama dokunmasınlar.\"*\n\n" +
      "Sessizlik. Uzun, ağır bir sessizlik.\n\n" +
      "\"Arınma Töreni,\" diyor Nare sonunda, çok alçak bir sesle. \"Naip mühürleri sökmüyor mu? Herkesin gözü önünde?\"\n\n" +
      "Kimse cevap vermiyor. Kimsenin vermesine gerek yok.",
    onEnter: [
      { type: "flag", flag: "gercek-kilit" },
      { type: "xp", amount: 100, reason: "Yedi Mühür Vakayinamesi" },
      { type: "reveal", location: "yedi-tas", level: "known" },
      { type: "journal", category: "discovery", title: "Mühür bir kilittir", content: "Yedi Mühür Vakayinamesi: Kül Kral Vahrâm öldürülemedi; ruhu yedi parçaya bölünüp yedi soya kilitlendi. Mühür kilidin anahtar deliği. Mühür sökülünce kralın bir parçası özgür kalıyor, taşıyıcı küle dönüyor. Naip'in 'arınma' töreni mühürleri söküyor." },
    ],
    triggers: [
      {
        id: "detay", requires: { flag: "vakayiname-detay" },
        text: "Son sayfanın kenarında, başka bir elle, sonradan eklenmiş bir not okuyorsun: *\"Bir kilit kırılırsa öteki altı daha çok yük taşır. Yürek kilidi en son kırılır ve en çok acıyı o çeker. Yedi taşıyıcı çemberde aynı anda ses verirse, kilit yeniden kurulabilir — ama bu kez tek bir kanda değil, hepsinde birden.\"*",
        effects: [{ type: "flag", flag: "yedi-ses-ipucu" }],
      },
    ],
    choices: [
      { id: "elvan", label: "Elvan'a dön", requires: { flag: "elvan-katildi" }, goto: "elvan-kriz" },
      { id: "cik", label: "Kitabı kapat ve yukarı çık", goto: "manastir-cikis" },
    ],
  },
  {
    id: "elvan-kriz",
    title: "Kırık Yemin",
    location: "Yanık Manastır, avlu",
    place: "yanik-manastir",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "wind",
    text:
      "Elvan'ı avluda buluyorsun. Kılıcını çıkarmış, iki eliyle tutuyor ve yanık çan kulesinin dibinde diz çökmüş. Dua etmiyor. Sadece bakıyor.\n\n" +
      "\"Yirmi iki yıl,\" diyor sen yaklaşınca, dönmeden. \"On iki mühürlü. Hepsini kuleye götürdüm. Başrahibe Sennur, 'onları koruyoruz' dedi. Koruyorduk. Doğru. Kilidi koruyorduk. İnsanları değil.\"\n\n" +
      "Kılıcın kabzasındaki kurdeleyi çözüyor. Avucunda tutuyor. \"Bunu bana öğretmenim verdi. Şövalye Taylan. On yedi yıl önce bir fırtına gecesi Tarikat'tan kaçtı. Hain dediler. Kaçarken bir bebeği kaçırdığını söylediler.\"\n\n" +
      "Ona bakıyorsun. Kafanın içinde bir şey yerine oturuyor.",
    choices: [
      {
        id: "teselli", label: "Yanına diz çök: \"Taylan Nare'yi kurtardı. Sen de kurtarabilirsin.\"",
        text: "Elvan uzun süre sana bakıyor. Sonra kurdeleyi kılıcın kabzasına yeniden bağlıyor — bu kez farklı bir düğümle. \"Taylan hain değildi,\" diyor. \"Tarikat'tan önce insanı seçti.\" Ayağa kalkıyor. \"Ben de öyle yapacağım.\"",
        effects: [{ type: "flag", flag: "elvan-bag-3" }, { type: "flag", flag: "elvan-yemin" }, { type: "journal", category: "growth", title: "Elvan'ın yeni yemini", content: "Elvan, Tarikat'ın mühürlüleri değil kilidi koruduğunu öğrendi. Öğretmeni Taylan'ın Nare'yi Tarikat'tan kaçıran şövalye olduğunu anladı. 'Tarikat'tan önce insanı seçeceğim' dedi." }],
        goto: "manastir-cikis",
      },
      {
        id: "sert", label: "\"On iki insanı kafese kapattın. Pişmanlık yetmez.\"",
        text: "Elvan'ın yüzü taş kesiliyor. \"Haklısın,\" diyor. \"Yetmez.\" Kalkıp yanından geçiyor. Bundan sonra daha az konuşacak, daha çok nöbet tutacak. Ama gözlerini Nare'den hiç ayırmayacak.",
        effects: [{ type: "flag", flag: "elvan-soguk" }],
        goto: "manastir-cikis",
      },
      { id: "yalniz", label: "Onu yalnız bırak", goto: "manastir-cikis" },
    ],
  },
  {
    id: "manastir-cikis",
    title: "Sedef'in İsteği",
    location: "Yanık Manastır",
    place: "yanik-manastir",
    mood: "tense",
    lighting: "dim",
    timeOfDay: "dawn",
    text:
      "Şafakta Sedef sizi kapıda bekliyor. Gözleri kan çanağı; hiç uyumamış.\n\n" +
      "\"Demir Ana'ya bunu götürün,\" diyor ve sana mumlu beze sarılı bir deste sayfa uzatıyor: vakayinamenin kopyası. \"Kül Sokağı'nda. Kardeşlik'in yarısı Fener Şenliği'nde törene katılmak için yazıldı. Yarısı, anlıyor musun? Eğer bu gerçekse, Naip kendi ellerimizle kendi kralını diriltmemizi istiyor.\"\n\n" +
      "Bir an duruyor. \"Ve bir şey daha. Üç yüz yılda altı soy çoğaldı, dağıldı; her birinde yüzlerce taşıyıcı, her birinde kralın minicik bir kırıntısı. Naip yüzlercesini 'arındırdı' — kırıntıları birer birer topluyor. Ama yedinci soy hiç çoğalmadı. Yürek bölünmez; hep tek bir kanda kalır.\" Gözleri Nare'ye kayıyor. \"Naip altı kilidi neredeyse doldurdu. Ona yalnızca bir kişi lazım.\"",
    onEnter: [{ type: "flag", flag: "sedef-sayfalar" }, { type: "reveal", location: "kul-sokagi", level: "known" }],
    choices: [{ id: "han", label: "Yolbaşı Hanı'na, Anzara yoluna çık", effects: [{ type: "reveal", location: "yolbasi-hani", level: "known" }], goto: "yolbasi" }],
  },

  // ─────────────── Yolbaşı Hanı ───────────────
  {
    id: "yolbasi",
    title: "Yolbaşı Hanı",
    location: "Yolbaşı Hanı",
    place: "yolbasi-hani",
    mood: "festive",
    lighting: "bright",
    timeOfDay: "afternoon",
    weather: "clear",
    sound: "tavern",
    checkpoint: true,
    text:
      "Kervansarayın avlusu bir pazar gibi: deve çanları, baharat kokusu, her dilden tüccar, kuyunun başında su doldurmak için sıra bekleyen kadınlar. Avlunun ortasında, yeni boyanmış bir ilan tahtası: *\"FENER ŞENLİĞİ — Üç gün sonra. Naip Oruç'un lütfuyla Arınma Töreni. Bütün mühürlüler davetlidir.\"*\n\n" +
      "Tahtanın önünde Gümüş Muhafız zırhlı, kırklarında, yorgun yüzlü bir subay duruyor; masasının önünde bileği bezli insanlardan bir kuyruk. Her birinin adını defterine yazıyor ve eline bir gümüş fener nişanı veriyor.\n\n" +
      "Han sahibi Gülbahar, avlunun öbür ucundan size bakıyor ve hafifçe başını sallıyor: *Buradasınız, görüyorum. Sorun çıkarmayın.*",
    onEnter: [{ type: "reveal", location: "yolbasi-hani", level: "discovered" }, { type: "reveal", location: "anzara", level: "known" }],
    choices: [
      { id: "tarhan", label: "Gümüş Muhafız subayının masasına git", goto: "tarhan" },
      {
        id: "gulbahar", label: "Gülbahar'la konuş", once: true,
        text: "\"Herkesin bir yolu vardır,\" diyor Gülbahar, size birer kâse ayran koyarken. \"Sizinki deltadan geliyor, kokusundan belli. Size bir şey söyleyeyim mi? Üç gecedir avluma kül tazıları geliyor. Kimseye saldırmıyorlar. Kokluyorlar, sonra Anzara'ya dönüyorlar. Biri onları sizin gibileri saymak için yolluyor.\"",
        effects: [{ type: "flag", flag: "tazilar-anzara" }],
      },
      { id: "dinlen", label: "Hanın odasında bir gece dinlen (5 altın)", requires: { minGold: 5 }, once: true, text: "Kuru bir yatak, sıcak bir yemek, kapısı kilitli bir oda. Uzun zamandır ilk kez derin uyuyorsun.", effects: [{ type: "gold", amount: -5 }, { type: "rest", kind: "long" }] },
      { id: "manastir", label: "Anzara'dan önce Yanık Manastır'a git", requires: { notFlag: "manastir-goruldu" }, goto: "manastir" },
      { id: "gece", label: "Akşam olsun. Avluda ateşin başına otur.", goto: "kuzgun-gece" },
    ],
  },
  {
    id: "tarhan",
    title: "Kaptan Tarhan",
    location: "Yolbaşı Hanı, avlu",
    place: "yolbasi-hani",
    mood: "tense",
    lighting: "bright",
    timeOfDay: "afternoon",
    text:
      "Subay başını defterden kaldırıyor. Yorgun, dürüst gözler. Zırhının göğsünde gümüş bir fener ve altında bir isim: *Kaptan Tarhan.*\n\n" +
      "\"Mühürlü,\" diyor bileğine bakarak — sesinde düşmanlık yok, sadece yorgunluk. \"Adınızı yazayım. Törende ön sıraya koyarım. Naip Hazretleri her yıl yüzlerce kişiyi arındırıyor. Ben kendi gözlerimle gördüm: mühür söner, insan ağlar, Naip onu kucaklar.\"\n\n" +
      "Kalemini mürekkebe batırıyor, sonra duruyor. \"Bir şey soracağım,\" diyor alçak sesle. \"Kadırga'dan mı geliyorsunuz? Kaptan Ruşen benim kardeşimdi.\"",
    choices: [
      {
        id: "durust", label: "Ona dürüstçe kadırgada olanları anlat",
        text: "Tarhan kardeşinin ölümünü dinlerken kalemini kırıyor. Sonra Küllenmiş'i, mührü sökülmüş muhafızı anlatıyorsun. Uzun süre susuyor. \"Hasan'ı tanırdım,\" diyor sonunda. \"Mührü yoktu. Hiç olmadı.\" Defterini kapatıyor ve sana bir gümüş fener nişanı uzatıyor. \"Bu nişanla Anzara kapısından sorgusuz geçersiniz. Adınızı yazmadım. Yazmayacağım da.\"",
        effects: [{ type: "flag", flag: "gumus-izin" }, { type: "flag", flag: "tarhan-suphe" }, { type: "journal", category: "npc", title: "Kaptan Tarhan", content: "Gümüş Muhafız kaptanı; kadırganın kaptanı Ruşen'in kardeşi. Dürüst bir asker. Kadırgada olanları anlattım; adımı deftere yazmadan bana kapı nişanı verdi. Naip'e inancı sarsılıyor." }],
        goto: "yolbasi",
      },
      {
        id: "yalan", label: "\"Hayır, Kemerli Köprü'den geliyoruz.\"", hint: "Aldatma",
        check: {
          kind: "check", skill: "deception", dc: 12,
          success: { text: "Tarhan başını sallıyor, yüzünde bir hayal kırıklığı gölgesi. \"Anlaşıldı.\" Adınızı yazıyor ve size bir gümüş fener nişanı veriyor. \"Fener Şenliği gecesi, Gümüş Saray'ın terası. Sakın geç kalmayın.\"", effects: [{ type: "flag", flag: "gumus-izin" }, { type: "flag", flag: "toren-kayit" }], goto: "yolbasi" },
          failure: { text: "Tarhan uzun süre yüzüne bakıyor. \"Kardeşim de kötü yalancıydı,\" diyor. Nişanı yine de veriyor. \"Kapıda işinize yarar.\"", effects: [{ type: "flag", flag: "gumus-izin" }], goto: "yolbasi" },
        },
      },
      {
        id: "plaka", label: "Ona külün içinden çıkan 'Sıra 41' plakasını göster", requires: { flag: "aritilmis-plaka" },
        text: "Tarhan plakayı eline alıyor. Naip'in mührü. Kül Bahçesi. Sıra 41. Elleri titremeye başlıyor. \"Bu… bu plakaları ben dağıtıyorum,\" diyor fısıltıyla. \"Arınanlara. Bahçeye gidenlere.\" Plakayı cebine koyuyor. \"Anzara'ya gelin. Saray'ın mutfak kapısı, gece yarısı. Size bir şey göstereceğim.\"",
        effects: [{ type: "flag", flag: "gumus-izin" }, { type: "flag", flag: "tarhan-suphe" }, { type: "flag", flag: "tarhan-dost" }, { type: "xp", amount: 50, reason: "Tarhan'ın gözleri açılıyor" }],
        goto: "yolbasi",
      },
      { id: "don", label: "\"Belki sonra.\" Masadan uzaklaş.", goto: "yolbasi" },
    ],
  },
  {
    id: "kuzgun-gece",
    title: "Gecenin Kuzgunu",
    location: "Yolbaşı Hanı",
    place: "yolbasi-hani",
    mood: "mysterious",
    lighting: "dark",
    timeOfDay: "midnight",
    sound: "village-evening",
    text:
      "Gece yarısı uyanıyorsun. Kuzgun'un yatağı boş.\n\n" +
      "Avluya çıkıyorsun. Ay yok, yalnızca ahırın önünde tek bir fener. Fenerin ışığının bittiği yerde, deve yemliklerinin arasında iki gölge: biri Kuzgun. Öbürü kapüşonlu, kapüşonunun altında gümüş pullu bir zırhın parıltısı.\n\n" +
      "Konuşmalarının yalnızca parçalarını duyuyorsun. \"…kız hâlâ yanınızda mı?\" … \"…şenlik gecesi, terasa…\" … \"…kız kardeşin bizim misafirimiz, unutma…\"\n\n" +
      "Kapüşonlu adam Kuzgun'un eline bir kese ve mühürlü bir mektup bırakıp karanlığa yürüyor. Kuzgun mektubu açmadan bir süre öylece duruyor. Sonra fenerin ışığında yüzünü görüyorsun: o maske yok artık. Sadece korkmuş bir adam.",
    choices: [
      {
        id: "yuzles", label: "Fenerin ışığına çık: \"Kim o adamdı, Kuzgun?\"", goto: "kuzgun-yuzlesme",
      },
      {
        id: "mektup", label: "Gizlice yaklaş ve mektubu cebinden çal", hint: "El Çabukluğu", once: true,
        check: {
          kind: "check", skill: "sleightOfHand", dc: 14,
          success: {
            text: "Kuzgun ahırdan dönerken omzuna çarpar gibi yapıp mektubu cebinden alıyorsun. Odanda, mum ışığında okuyorsun:\n\n*\"Yürek taşıyıcısını şenlik gecesi terasa getir. Kız kardeşin Simin o gece serbest kalacak. Getirmezsen Kül Bahçesi'nde ona bir sıra ayrıldı. — N. O.\"*\n\nKuzgun'un kız kardeşi rehin. Ve Kuzgun'un vereceği bedel Nare.",
            effects: [{ type: "flag", flag: "kuzgun-mektup" }, { type: "journal", category: "discovery", title: "Kuzgun'un mektubu", content: "Naip, Kuzgun'un kız kardeşi Simin'i rehin tutuyor. Karşılığında Fener Şenliği gecesi Nare'yi terasa getirmesini istiyor." }],
          },
          failure: { text: "Elin cebine girerken Kuzgun'un eli bileğini yakalıyor. Bir an — sadece bir an — gözlerinde bir bıçak parlıyor. Sonra seni tanıyor. \"Sen,\" diyor. Bileğini bırakıyor. \"Sanırım konuşmamız lazım.\"", goto: "kuzgun-yuzlesme" },
        },
      },
      {
        id: "sus", label: "Hiçbir şey görmemiş gibi yatağına dön",
        text: "Yatağına dönüyorsun. Bir süre sonra Kuzgun da geliyor. Karanlıkta, nefesinden onun da uyumadığını biliyorsun. Sabah her zamanki gibi gülümsüyor, her zamanki gibi şaka yapıyor. Ve sen her gülüşünde mektubun beyazlığını hatırlıyorsun.",
        effects: [{ type: "flag", flag: "kuzgun-sir-biliyor" }],
        goto: "kamp-uc",
      },
      {
        id: "mektup-yuzles", label: "Mektupla Kuzgun'un karşısına çık", requires: { flag: "kuzgun-mektup" }, goto: "kuzgun-yuzlesme",
      },
    ],
  },
  {
    id: "kuzgun-yuzlesme",
    title: "Simin",
    location: "Yolbaşı Hanı, ahır",
    place: "yolbasi-hani",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    text:
      "Kuzgun deve yemliğinin kenarına oturuyor. Uzun süre bir şey söylemiyor. Sonra konuşuyor ve ilk kez sesinde hiç şaka yok.\n\n" +
      "\"Simin on dört yaşında. Annemiz öldüğünde altı yaşındaydı; onu ben büyüttüm. Yani… büyütmeye çalıştım. Hırsızlık, kumar, kaçakçılık, ne bulduysam. Bir yıl önce bileği yanmaya başladı. Benimki de. Naip'in adamları ikimizi de aldı. Bana bir teklif yaptılar: gemiyle deltadan yedi mühürlü toplayıp getireceksin, kız kardeşin serbest kalacak.\"\n\n" +
      "Başını kaldırıyor. \"Gemideydim çünkü gemiyi ben getirdim. Sonra ambarda Nare'yi gördüm. On yedi yaşında. Simin'den üç yaş büyük. Ve dümen zincirini kestim.\" Acı acı gülüyor. \"Kahramanlık değil. Sadece… yapamadım. Ama Simin hâlâ orada. Ve şimdi Naip benden yine aynı şeyi istiyor. Bu kez yalnızca bir kişiyi.\"\n\n" +
      "Gözleri karanlıkta, uyuyan Nare'nin yattığı odaya dönüyor.",
    onEnter: [{ type: "flag", flag: "kuzgun-itiraf" }, { type: "journal", category: "npc", title: "Kuzgun'un sırrı", content: "Kuzgun, Naip'in adamlarına çalışıyordu: kız kardeşi Simin'in hayatı karşılığında mühürlüleri Anzara'ya taşıyacaktı. Nare'yi görünce dümen zincirini kesip kadırgayı batırdı. Şimdi Naip ondan yalnızca Nare'yi istiyor." }],
    choices: [
      {
        id: "soz", label: "\"Simin'i birlikte kurtaracağız. Kimseyi kimseye vermeden.\"",
        text: "Kuzgun sana bakıyor; gözlerinde bir şey çözülüyor. \"Bunu bana kimse söylemedi,\" diyor. \"Hiç.\" Mektubu fenerin alevine tutuyor ve yanmasını izliyor. \"Pekâlâ. Anzara'da Gümüş Saray'ın çamaşırhanesi. Simin orada çalıştırılıyor. Bir planım var — ve ilk kez, planımda kimse ölmüyor.\"",
        effects: [{ type: "flag", flag: "kuzgun-bag-3" }, { type: "flag", flag: "kuzgun-sadik" }, { type: "flag", flag: "simin-gorevi" }],
        goto: "kamp-uc",
      },
      {
        id: "tehdit", label: "\"Nare'ye bir şey olursa seni kendi ellerimle öldürürüm.\"", hint: "Gözdağı",
        text: "Kuzgun gözünü kırpmadan sana bakıyor. \"Biliyorum,\" diyor. \"Haklısın da.\" Kalkıp gidiyor. Bundan sonra sana sırlarını anlatmayacak. Ama Nare'nin yanından da ayrılmayacak — ve sen onun gözlerinde hangi kararı verdiğini okuyamayacaksın.",
        effects: [{ type: "flag", flag: "kuzgun-kirgin" }],
        goto: "kamp-uc",
      },
      {
        id: "kov", label: "\"Git. Sabah seni burada görmeyeyim.\"",
        text: "Kuzgun bir şey söylemiyor. Sabah yatağı boş, yerinde bir not: *\"Haklıydın. Ama Simin'i yine de kurtaracağım. Kendi yolumla. Nare'ye… özür dilediğimi söyle. — K.\"* Nare notu okuyup uzun süre susuyor.",
        effects: [{ type: "flag", flag: "kuzgun-gitti" }],
        goto: "kamp-uc",
      },
    ],
  },
  {
    id: "kamp-uc",
    title: "Şenlikten Önceki Gece",
    location: "Anzara yolu, bir zeytinliğin altı",
    place: "yolbasi-hani",
    mood: "calm",
    lighting: "dark",
    timeOfDay: "night",
    weather: "clear",
    sound: "forest-night",
    illustration: "kul-kamp",
    text:
      "Anzara'dan bir günlük yolda, eski bir zeytinliğin altında son kampınızı kuruyorsunuz. Uzakta şehrin ışıkları ufku turuncuya boyamış; şenlik hazırlıkları için şimdiden binlerce fener yakılmış.\n\n" +
      "Ateş küçük, gece sıcak. Ağustos böcekleri. Bir yerlerde bir çoban kavalı.\n\n" +
      "Nare ateşin yanına uzanmış, gökyüzüne bakıyor. Kolundaki közden damarlar artık omzuna ulaşmış; gece olunca hafifçe parlıyor, sanki derisinin altında küçük bir yıldız haritası var.\n\n" +
      "\"Bir şey söyleyeyim mi?\" diyor kimseye bakmadan. \"Ölmekten korkmuyorum. Yani… korkuyorum, ama asıl korktuğum şey o değil. Asıl korktuğum, hiçbir şey görmeden ölmek. Deniz. Bir şenlik. Bir dans. Biri için önemli bir şey yapmak.\"",
    triggers: [
      { id: "kuzgun-yok", requires: { flag: "kuzgun-gitti" }, text: "Kuzgun'un ateşin başındaki yeri boş. Kimse o yere oturmuyor." },
    ],
    choices: [
      {
        id: "nare-deniz", label: "\"Anzara'da seni denize götüreceğim. Söz.\"", once: true,
        text: "Nare başını çevirip sana bakıyor. \"Söz mü?\" diyor. \"Gerçek söz mü, yoksa ölmek üzere olan kıza verilen söz mü?\" \"Gerçek söz,\" diyorsun. Bir süre sonra, sesi titreyerek: \"Fener İskelesi. Şenlik gecesi oradan fenerler denize bırakılıyormuş. Nine anlatırdı.\"",
        effects: [{ type: "flag", flag: "nare-soz" }, { type: "flag", flag: "nare-bag-4" }],
      },
      {
        id: "elvan-dans", label: "Elvan'dan Nare'ye bir köy dansı öğretmesini iste", requires: { flag: "elvan-katildi" }, once: true,
        text: "Elvan önce itiraz ediyor — \"Ben şövalyeyim, dansçı değil\" — ama Nare'nin yüzündeki ifadeyi görünce zırhının kemerini çözüyor. Ateşin etrafında, çoban kavalının uzaktan gelen sesiyle, ağır ve beceriksiz bir halay başlıyor. Nare gülüyor — ilk kez, gerçekten, başını arkaya atarak gülüyor. Elvan da gülüyor. Sonra sen de katılıyorsun. Bir an, sadece bir an, mühürler, krallar, kilitler yok. Yalnızca dört insan ve bir ateş.",
        effects: [{ type: "flag", flag: "elvan-bag-3" }, { type: "flag", flag: "nare-bag-4" }, { type: "flag", flag: "dans" }, { type: "journal", category: "growth", title: "Zeytinlikte dans", content: "Anzara'dan önceki son gece Elvan, Nare'ye bir köy dansı öğretti. Nare ilk kez gerçekten güldü. O gece hiçbir şey yanmıyordu." }],
      },
      {
        id: "kuzgun-sarki", label: "Kuzgun'dan bir şarkı söylemesini iste", requires: { noneFlags: ["kuzgun-gitti"] }, once: true,
        text: "Kuzgun önce naz yapıyor, sonra kısık, şaşırtıcı derecede güzel bir sesle bir ninni söylüyor; Anzara'nın arka sokaklarında annelerin söylediği eski bir ninni. *Fener yanar, gece biter, kayık gider, deniz bekler…* Şarkının sonunda sesi çatlıyor. \"Simin'e söylerdim,\" diyor. Kimse bir şey demiyor.",
        effects: [{ type: "flag", flag: "kuzgun-bag-3" }],
      },
      {
        id: "elvan-nobet", label: "Gece yarısı nöbette Elvan'la konuş", requires: { flag: "elvan-katildi" }, once: true,
        text: "\"Neden kaldın?\" diye soruyorsun. Elvan uzun süre ateşe bakıyor. \"Çünkü sen Nare'yi ambarda kurtardın,\" diyor. \"Ya da kurtarmadın ama sonra yanında yürüdün. Tarikat bana insanların ne olduklarına göre değil, ne taşıdıklarına göre değerlendirileceğini öğretti. Sen ise taşıdığından fazlası oldun.\" Bir an duruyor. \"Ben de öyle olmak istiyorum.\"",
        effects: [{ type: "flag", flag: "elvan-bag-4" }],
      },
      { id: "uyu", label: "Uyu. Yarın Anzara.", goto: "anzara-kapi" },
    ],
  },
];
