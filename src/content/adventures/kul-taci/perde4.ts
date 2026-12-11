// Kül Tacı — Dördüncü Perde: "Taç". Törenin ardından, Yedi Taş, Kül Kalesi, köprüdeki fedakârlık, taht salonu,
// mühür seçimi, kişiselleştirilmiş epilog ve sonlar.
import type { Scene } from "@/engine/gamebook";

const MUTTEFIK = ["tarhan-dost", "kardeslik-gelir", "tarikat-muttefik"];
const KUZGUN_YANINDA = ["kuzgun-sadik", "kuzgun-affedildi", "kuzgun-dondu"];

export const PERDE_4: Scene[] = [
  {
    id: "toren-sonrasi",
    title: "Karanlık Şehir",
    location: "Anzara, Büyük Çarşı Köprüsü",
    place: "anzara",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "wind",
    sound: "storm",
    checkpoint: true,
    text:
      "Anzara karanlık. Üç yüz yıldır ilk kez Fener Şenliği'nde tek bir fener yanmıyor. İnsanlar köprülerde, sokaklarda, bir şey söylemeden duruyor. Irmak sessiz.\n\n" +
      "Kuzeyde, ufkun üstünde, kızıl bir parıltı. Uçurumların üstünde bir şey yanıyor.\n\n" +
      "\"Kül Kalesi,\" diyor Elvan, kılıcını kınına sokarken. \"Üç yüz yıldır kimse oraya çıkmadı. Yolları bilerek yıktılar.\" Sana dönüyor. \"Ama tek bir yol hiç yıkılmadı: Yedi Taş Çemberi'nden kaleye uzanan eski kurban yolu. Kralı ilk bağlayan rahipler o yoldan inmişti.\"\n\n" +
      "Sabaha kadar zaman var. Belki. Nare'nin son sözü kulağında: *Hepimiz yaşayalım.*",
    triggers: [
      { id: "demir", requires: { flag: "kardeslik-gelir" }, text: "Demir Ana köprünün başında, arkasında yüzlerce mühürlüyle bekliyor. Bileklerindeki mühürler karanlıkta küçük közler gibi yanıyor. \"Kardeşlik hazır,\" diyor. \"Nereye gidersen.\"" },
      { id: "tarhan", requires: { flag: "tarhan-dost" }, text: "Kaptan Tarhan'ın gümüş zırhı isli, kılıcı kanlı. Arkasında, Naip'in değil artık şehrin muhafızları. \"Elli kılıç,\" diyor. \"Az ama sadık.\"" },
      { id: "sennur", requires: { flag: "tarikat-muttefik" }, text: "Başrahibe Sennur, zırhını giymiş, şövalyelerinin önünde. Sana doğru yürüyor ve — herkesin önünde — diz çöküyor. \"Üç yüz yıldır kilidi koruduk,\" diyor. \"Bu gece onu taşıyanları koruyacağız.\"" },
      { id: "kuzgun-gitti", requires: { flag: "kuzgun-gitti" }, text: "Kuzgun'dan hâlâ bir haber yok. Ama köprünün korkuluğuna, sen bakmadığın bir anda, birinin bıçakla kazıdığı küçük bir kuş var: kanatları açık bir kuzgun." },
    ],
    choices: [
      { id: "kuzgun", label: "Kuzgun'la hesaplaş", requires: { flag: "kuzgun-ihanet", noneFlags: ["kuzgun-affedildi", "kuzgun-kovuldu"] }, goto: "kuzgun-hesap" },
      { id: "dinlen", label: "Bir saat dinlen, yaralarını sar", once: true, text: "Bir kapı eşiğine oturup gözlerini kapatıyorsun. Biri — Elvan mı, Demir Ana mı — üstüne bir pelerin örtüyor.", effects: [{ type: "rest", kind: "short" }] },
      { id: "yedi-tas", label: "Yedi Taş Çemberi'ne git", effects: [{ type: "reveal", location: "yedi-tas", level: "discovered" }], goto: "yedi-tas" },
      { id: "kale", label: "Kuzey uçurumlarından dosdoğru Kül Kalesi'ne tırman", goto: "kale-yolu" },
    ],
  },
  {
    id: "kuzgun-hesap",
    title: "Kuzgunun Yüzü",
    location: "Anzara, köprü altı",
    place: "anzara",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    text:
      "Kuzgun'u köprünün altında buluyorsun. Simin uyuyor, başı ağabeyinin dizinde. Kuzgun uyumuyor. Sen yaklaşınca kalkmıyor, kaçmıyor, bıçağına uzanmıyor.\n\n" +
      "\"Ne diyeceğimi bilmiyorum,\" diyor. \"Yemin ederim bilmiyordum. Bir kral… Naip'in Nare'yi iyileştireceğini söylediler. İnanmak istedim. Simin için, Nare için, herkes için.\" Sesi çatlıyor. \"Hayır. Yalan. Simin için. Sadece Simin için. Ve Nare'nin bana baktığı gibi… hiç kimse bana öyle bakmamıştı.\"\n\n" +
      "Elini uzatıyor; avucunda Nare'nin madalyonu. *Yaşa.* \"Terasta düşürdü. Sen taşı.\"",
    choices: [
      {
        id: "affet", label: "Madalyonu al ve elini omzuna koy: \"Onu birlikte geri getireceğiz.\"",
        text: "Kuzgun başını kaldırıyor. Bir şey söylemeye çalışıyor; beceremiyor. Sonra Simin'i yavaşça yere yatırıp ayağa kalkıyor. \"Simin'i Gülbahar'a bırakırım,\" diyor. \"Sonra… sonra kaleye kadar seninle. Ve geri gelmesem de olur.\"",
        effects: [{ type: "flag", flag: "kuzgun-affedildi" }, { type: "flag", flag: "kuzgun-bag-3" }],
        goto: "toren-sonrasi",
      },
      {
        id: "kov", label: "Madalyonu al ve arkanı dön",
        text: "Madalyonu alıyorsun. Bir şey söylemiyorsun. Arkanda Kuzgun'un sesi: \"Haklısın.\" Gittiğinde dönüp bakmıyorsun.",
        effects: [{ type: "flag", flag: "kuzgun-kovuldu" }],
        goto: "toren-sonrasi",
      },
    ],
  },
  {
    id: "yedi-tas",
    title: "Yedi Ses",
    location: "Yedi Taş Çemberi",
    place: "yedi-tas",
    mood: "mysterious",
    lighting: "dim",
    timeOfDay: "dawn",
    weather: "wind",
    sound: "forest-night",
    text:
      "Tepenin üstünde, şafaktan önceki maviliğin içinde, yedi dikili taş birbirine bakıyor. Her birinin üstünde bir mühür oyulu — senin bileğindekinin aynısı. Rüzgâr taşların arasından geçerken yedi ayrı ses çıkarıyor: yedi ayrı nota, bir türlü bir akora dönüşemeyen.\n\n" +
      "Çemberin ortasına adım attığın anda bileğindeki mühür sakinleşiyor. Kafandaki ses — ilk kez — susuyor. Tamamen.\n\n" +
      "Ve taşlardan birinin dibinde, otların arasında, küçük bir taş yığını. Üstünde paslı bir kılıç, kabzasında solmuş bir ipek kurdele.",
    triggers: [
      {
        id: "ipucu", requires: { anyFlags: ["yedi-ses-ipucu", "gercek-kilit"] },
        text: "Vakayinamenin son satırları aklına geliyor: *Yedi taşıyıcı çemberde aynı anda ses verirse kilit yeniden kurulabilir — ama bu kez tek bir kanda değil, hepsinde birden.* Taşlara bakıyorsun. Yedi soy. Yedi ses. Ve Anzara'da binlerce mühürlü.",
      },
    ],
    choices: [
      {
        id: "taylan", label: "Elvan'ı kılıcın başına götür", requires: { flag: "elvan-katildi" }, once: true,
        text: "Elvan taş yığınının önünde diz çöküyor. Kurdeleye dokunuyor, sonra kendi kılıcındakine. Aynı ipek, aynı renk. \"Taylan,\" diyor. \"Buraya gelmiş. Kralın uyandığını biliyormuş.\" Taşların arasında bir parşömen, mumla korunmuş, Taylan'ın el yazısı: *\"Yürek'i sakladım. Ama saklamak yetmez. Bir gün biri yedi sesi toplamalı. Ben toplayamadım. Sen topla, kim olursan ol.\"*\n\nElvan kurdeleyi Taylan'ın kılıcından çözüp kendi kılıcına, kendi kurdelesinin yanına bağlıyor. İki kurdele. \"Topladık,\" diyor. \"Topluyoruz.\"",
        effects: [{ type: "flag", flag: "elvan-bag-4" }, { type: "flag", flag: "taylan-mektup" }, { type: "journal", category: "growth", title: "Taylan'ın mezarı", content: "Yedi Taş'ta Elvan'ın öğretmeni Taylan'ın kılıcını ve mektubunu bulduk: 'Bir gün biri yedi sesi toplamalı. Sen topla, kim olursan ol.'" }],
      },
      {
        id: "kardeslik", label: "Demir Ana'ya işaret ver: \"Kardeşlik çembere!\"", requires: { flag: "kardeslik-gelir" }, once: true,
        text: "Demir Ana'nın yüzlerce mühürlüsü tepeye tırmanıyor ve yedi taşın etrafına, yedi koldan diziliyor. Her biri kendi taşının mührünü bileğinde taşıyor; Kardeşlik'te yedi soyun hepsi var. Bir an hiçbir şey olmuyor. Sonra biri — yedi yaşında bir kız, Sazköy'den, Ece — bir şarkı mırıldanmaya başlıyor. Mührünün geceleri söylediği şarkıyı.\n\nVe taşlar cevap veriyor. Yedi nota. Bir akor.\n\nBileğindeki mühür sıcak, ama yanmıyor. Isıtıyor. Taşlar kilidin nasıl yeniden kurulacağını sana gösteriyor: tek bir kanda değil, hepsinde. Ama yedinci ses gerekli. Yürek.",
        effects: [{ type: "flag", flag: "yedi-ses" }, { type: "xp", amount: 100, reason: "Yedi Ses" }, { type: "journal", category: "discovery", title: "Yedi Ses", content: "Kardeşlik'in mühürlüleri Yedi Taş'ın etrafında şarkı söyledi ve taşlar cevap verdi. Kilit yeniden kurulabilir — tek bir kanda değil, bütün taşıyıcılarda paylaşılarak. Ama yedinci ses lazım: Nare." }],
      },
      {
        id: "halk", label: "Anzara'nın mühürlülerine haber sal: \"Tepeye gelin!\"", requires: { flag: "halk-uyandi", notFlag: "kardeslik-gelir" }, once: true,
        text: "Terasta gerçeği gören binlerce kişiden yüzlercesi bileklerindeki bezleri çözüp tepeye tırmanıyor. Yaşlılar, çocuklar, tören kuyruğundaki o umutlu yüzler. Yedi taşın etrafında kimse kimseyi tanımıyor. Ama şarkı başladığında herkes aynı notayı buluyor.",
        effects: [{ type: "flag", flag: "yedi-ses" }, { type: "xp", amount: 100, reason: "Yedi Ses" }],
      },
      {
        id: "ses", label: "Çemberin ortasında, yalnız, mührünü taşa değdir", once: true,
        text: "Taş sıcak. Bileğinden bir titreşim geçiyor ve bir an — bir anlığına — Nare'yi görüyorsun: zincirler içinde, taş bir sunağın üstünde, kolları közden bir ağ gibi yanıyor. Gözlerini açıyor ve sana bakıyor. \"Geliyorsun,\" diyor. \"Biliyorum.\"",
        effects: [{ type: "flag", flag: "nare-baglanti" }],
      },
      { id: "kale", label: "Rahiplerin eski kurban yolundan kaleye yürü", text: "Taşların ardından, uçurumun kenarından, merdivenleri kayaya oyulmuş daracık bir yol iniyor — ve sonra yükseliyor, kuzeye, fırtınaya, kaleye.", goto: "kale-yolu" },
    ],
  },
  {
    id: "kale-yolu",
    title: "Fırtınaya Doğru",
    location: "Kül Kalesi'nin yamacı",
    place: "kul-kalesi",
    mood: "dangerous",
    lighting: "dark",
    timeOfDay: "dawn",
    weather: "storm",
    temperature: "cold",
    visibility: "limited",
    sound: "storm",
    text:
      "Fırtına yalnızca kalenin üstünde. Gök başka her yerde açık; burada ise kara bulutlar uçurumların etrafında bir girdap gibi dönüyor, şimşekler bazalt kulelere çarpıyor. Yağmur değil, kül yağıyor. Sıcak, gri, yumuşak bir kül.\n\n" +
      "Yol uçurumun yüzüne oyulmuş bir merdiven. Bazı basamaklar yok. Bazılarının altında yalnızca boşluk.",
    triggers: [
      { id: "ordu", requires: { anyFlags: MUTTEFIK }, text: "Arkanda, merdivende, bir ordu tırmanıyor: kalkanlar, mızraklar, çekiçler, fenerler. Kimse konuşmuyor. Herkes bir öncekinin adımına basıyor." },
    ],
    choices: [
      {
        id: "tirman", label: "Kırık basamakları tırman", hint: "Atletizm",
        check: {
          kind: "check", skill: "athletics", dc: 12,
          success: { text: "Taştan taşa sıçrıyor, kayaya tutunuyorsun. Şafak sökerken kalenin kapısının önündesin.", goto: "kale-kapi" },
          failure: { text: "Bir basamak ayağının altında ufalanıyor. Elvan bileğinden yakalıyor — ama kayaya çarpmadan değil.", effects: [{ type: "damage", dice: "1d6", damageType: "bludgeoning", reason: "Uçurum" }], goto: "kale-kapi" },
        },
      },
      { id: "ip", label: "İple birbirinize bağlanarak tırmanın", requires: { item: "rope" }, text: "İpi belinize bağlıyorsunuz. Yavaş ama güvenli. Şafakta kapının önündesiniz.", goto: "kale-kapi" },
    ],
  },
  {
    id: "kale-kapi",
    title: "Kül Kalesi",
    location: "Kül Kalesi, kapı",
    place: "kul-kalesi",
    mood: "combat",
    lighting: "dim",
    timeOfDay: "dawn",
    weather: "storm",
    sound: "battle",
    checkpoint: true,
    illustration: "kul-kale",
    text:
      "Kapı bir ağız gibi: iki yanında taştan oyulmuş, diz çökmüş devler; aralarında, pası üç yüz yıldır akan dev bir parmaklık. Parmaklık açık. İçeriden sıcak bir rüzgâr esiyor, ve rüzgârla birlikte ilahi sesi.\n\n" +
      "Kapının önünde Küllenmişler bekliyor. Onlarca. Anzara'nın Kül Bahçesi'nden, sıra sıra kaidelerinden kalkıp buraya yürümüşler. Adlarını fısıldıyorlar — hepsi birden, binlerce fısıltı, bir dua gibi.",
    onEnter: [{ type: "reveal", location: "kul-kalesi", level: "discovered" }],
    triggers: [
      { id: "ordu", requires: { anyFlags: MUTTEFIK }, text: "Arkandaki ordu kalkanlarını kaldırıyor. \"Biz tutarız!\" diye bağırıyor Demir Ana — ya da Tarhan, ya da Sennur, fırtınada sesler karışıyor. \"Sen içeri! Kıza!\"" },
    ],
    choices: [
      {
        id: "ordu", label: "Ordunun açtığı gedikten içeri dal", requires: { anyFlags: MUTTEFIK },
        combat: {
          monsters: [{ key: "kullenmis", count: 1 }],
          victory: { text: "Önündeki son Küllenmiş kül olup dağılıyor. Arkanda savaş sürüyor ama önün açık. Kapıdan geçiyorsun.", goto: "kale-kopru" },
          flee: { text: "Küllenmiş'in yanından sıyrılıp kapıdan içeri dalıyorsun.", goto: "kale-kopru" },
          defeat: { text: "Yere düşüyorsun; biri seni sürükleyip kapının içine atıyor. Kalkıyorsun.", goto: "kale-kopru" },
        },
      },
      {
        id: "yalniz", label: "Kapıyı tek başına yar",
        combat: {
          monsters: [{ key: "kullenmis", count: 2 }],
          victory: { text: "Kül ve kor arasından kapıya ulaşıyorsun. Arkandaki fısıltılar dinmiyor ama önün açık.", goto: "kale-kopru" },
          flee: { text: "Küllenmişlerin arasından sıyrılıp kapıdan içeri dalıyorsun. Yavaşlar; ama peşindeler.", goto: "kale-kopru" },
          defeat: { goto: "son-yenilgi" },
        },
      },
    ],
  },
  {
    id: "kale-kopru",
    title: "Kırık Köprü",
    location: "Kül Kalesi, uçurum köprüsü",
    place: "kul-kalesi",
    mood: "dangerous",
    lighting: "dim",
    timeOfDay: "morning",
    weather: "storm",
    sound: "storm",
    text:
      "Kalenin iki kanadını tek bir köprü bağlıyor: dar, korkuluksuz, altında yüzlerce kulaç boşluk ve fırtına. Köprünün öbür ucunda taht kulesinin kapısı.\n\n" +
      "Ve köprünün ortasında bir şövalye. Kara bir zırh; aralıklarından kor ışığı sızıyor. Miğferinin içinde yüz yok, yalnızca alev. Kılıcını taşa dayamış bekliyor. Üç yüz yıldır bekliyormuş gibi.\n\n" +
      "\"Kralın kapısı,\" diyor, sesi zırhın içinde yankılanarak. \"Kimse geçmez.\"",
    onEnter: [{ type: "codex", ref: "monster:kul-sovalyesi", level: "heard" }],
    triggers: [
      {
        id: "kuzgun-doner", requires: { flag: "kuzgun-gitti" },
        text: "Ve tam o anda, köprünün öbür ucunda, taht kulesinin kapısının gölgesinde, bir adam beliriyor. Sırılsıklam, yaralı, eğri bir bıçakla. Kuzgun. \"Simin'i kurtardım,\" diye bağırıyor fırtınanın içinden. \"Kendi yolumla! Şimdi senin yolun!\" Kül Şövalyesi'nin arkasında, ona doğru yürüyor.",
        effects: [{ type: "flag", flag: "kuzgun-dondu" }, { type: "flag", flag: "simin-kurtarildi" }],
      },
    ],
    choices: [
      {
        id: "kuzgun", label: "Kuzgun'un gözlerine bak", requires: { anyFlags: KUZGUN_YANINDA },
        goto: "kuzgun-feda",
      },
      {
        id: "elvan", label: "Elvan'ın köprüyü tutmasına izin ver", requires: { flag: "elvan-katildi", anyFlags: ["elvan-bag-3", "elvan-bag-4"] },
        goto: "elvan-kopru",
      },
      {
        id: "savas", label: "Şövalyeyle köprünün ortasında karşılaş",
        combat: {
          monsters: [{ key: "kul-sovalyesi", count: 1 }],
          victory: {
            text: "Son darbeyle şövalyenin kılıcı elinden düşüyor ve boşluğa yuvarlanıyor. Şövalye diz çöküyor. Miğferinin içindeki alev titriyor. \"Üç yüz yıl,\" diyor. \"Sonunda.\" Kül olup fırtınaya karışıyor.",
            effects: [{ type: "xp", amount: 50, reason: "Köprünün bekçisi" }],
            goto: "taht",
          },
          defeat: { goto: "son-yenilgi" },
        },
      },
    ],
  },
  {
    id: "kuzgun-feda",
    title: "Kuzgun",
    location: "Kül Kalesi, uçurum köprüsü",
    place: "kul-kalesi",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "morning",
    weather: "storm",
    sound: "storm",
    text:
      "Kuzgun sana bakıyor ve gülümsüyor. O eski, meyhane tezgâhı gülümsemesi. Kadırgadaki gibi.\n\n" +
      "\"Biliyor musun,\" diyor, \"bu köprünün zincirlerini gördüm. Paslı. Üç yüz yıllık. Ve ben kilitlerden çok iyi anlarım.\"\n\n" +
      "Ne yapacağını anlıyorsun. Bir şey söylemeye fırsat bulamadan koşmaya başlıyor — şövalyeye değil, köprünün ortasındaki zincir halkasına. Kül Şövalyesi kılıcını kaldırıyor. Kuzgun eğilip altından geçiyor, şövalyeye sarılıyor, bıçağını zincirin kilidine sokuyor.\n\n" +
      "\"Simin'e ninniyi sen söyle!\" diye bağırıyor. \"Ve Nare'ye… Nare'ye söyle ki…\"\n\n" +
      "Kilit açılıyor. Köprünün ortası çöküyor. Kuzgun ve şövalye, birbirine sarılmış, fırtınanın içine düşüyor.\n\n" +
      "Köprünün iki ucu sağlam kalıyor. Arada bir adım boşluk. Bir adım. Atlıyorsun.",
    onEnter: [
      { type: "flag", flag: "kuzgun-oldu" },
      { type: "journal", category: "failure", title: "Kuzgun", content: "Kuzgun, Kül Kalesi'nin köprüsünde Kül Şövalyesi'ne sarılıp köprünün zincirini çözdü. İkisi birlikte fırtınaya düştü. Son sözleri: 'Simin'e ninniyi sen söyle.'" },
    ],
    choices: [{ id: "devam", label: "Arkana bakmadan kuleye yürü", goto: "taht" }],
  },
  {
    id: "elvan-kopru",
    title: "Şafak Şövalyesi",
    location: "Kül Kalesi, uçurum köprüsü",
    place: "kul-kalesi",
    mood: "combat",
    lighting: "dim",
    timeOfDay: "morning",
    weather: "storm",
    sound: "battle",
    illustration: "kul-elvan",
    text:
      "Elvan miğferini çıkarıp sana uzatıyor. \"Tut şunu,\" diyor. \"Geri geldiğimde isterim.\"\n\n" +
      "Kalkanını kaldırıp köprünün ortasına yürüyor. Kılıcındaki iki kurdele fırtınada dalgalanıyor. Kül Şövalyesi'nin karşısında duruyor ve kalkanının üstündeki yükselen güneşe vuruyor: bir, iki, üç. Tarikat'ın eski meydan okuması.\n\n" +
      "\"Taylan'ın şövalyesi Elvan,\" diyor. \"Bu kapıdan geçen geçer.\"\n\n" +
      "Çelik çeliğe çarpıyor. \"Git!\" diye bağırıyor sana, dönmeden. \"Nare'ye git!\"",
    choices: [
      {
        id: "git", label: "Elvan'ın yanından geçip kuleye koş",
        text: "Elvan'ın kalkanı şövalyenin kılıcını tutarken yanlarından geçiyorsun. Arkanda çelik sesi, fırtına, bir haykırış. Kulenin kapısından geçerken dönüp bakıyorsun: Elvan diz çökmüş, ama kalkanı hâlâ havada. Şövalye de diz çökmüş.",
        effects: [{ type: "flag", flag: "elvan-kopruda" }],
        goto: "taht",
      },
      {
        id: "birlikte", label: "\"Seni bırakmam.\" Yanında savaş.",
        combat: {
          monsters: [{ key: "kul-sovalyesi", count: 1 }],
          victory: { text: "İkinizin kılıcı aynı anda şövalyenin göğsüne giriyor. Şövalye kül olup dağılıyor. Elvan sana yaslanıyor, nefes nefese, kanlar içinde — ve gülüyor. \"İnatçısın,\" diyor. \"Taylan da öyleydi.\"", effects: [{ type: "flag", flag: "elvan-bag-4" }, { type: "xp", amount: 50, reason: "Köprünün bekçisi" }], goto: "taht" },
          defeat: { goto: "son-yenilgi" },
        },
      },
    ],
  },
  {
    id: "taht",
    title: "Kül Tacı",
    location: "Kül Kalesi, taht salonu",
    place: "kul-kalesi",
    mood: "dangerous",
    lighting: "dark",
    timeOfDay: "noon",
    weather: "storm",
    sound: "crypt",
    checkpoint: true,
    illustration: "kul-taht",
    text:
      "Taht salonu bir mağara kadar büyük. Tavanı yok; yukarıda fırtına dönüyor ve şimşekler salonun içine iniyor. Duvarlar boyunca yedi şehrin yedi kralının kırık heykelleri. Salonun ucunda, yedi basamaklı bir kaidenin üstünde, bazalt bir taht.\n\n" +
      "Tahtın üstünde Vahrâm oturuyor. Oruç'un bedeninden geriye hiçbir şey kalmamış; artık yalnızca kordan ve külden yapılmış bir dev. Başının üstünde altı kül şeridi dönüyor, birbirine dolanıyor, bir taç olmaya çalışıyor — ama tepesinde bir boşluk var. Kalp biçimli bir boşluk.\n\n" +
      "Tahtın önünde, taş bir sunağın üstünde, Nare. Bilekleri zincirli. Kolundaki közden damarlar artık boynuna, yüzüne tırmanmış; bütün bedeni sönmek üzere olan bir ocak gibi parlıyor. Gözleri açık. Seni görüyor.\n\n" +
      "\"Geldin,\" diyor Vahrâm. Sesi bütün salonu dolduruyor. \"Elbette geldin. Taşıyıcılar hep birbirini bulur. Bu yüzden onları bölmüştük, bilirsin — birbirlerine çekilsinler diye. Sonunda hepsi buraya gelecekti.\"",
    triggers: [
      { id: "elvan", requires: { flag: "elvan-kopruda" }, text: "Arkanda, kapıda, bir ayak sesi. Elvan. Kanlar içinde, kalkanı ikiye bölünmüş, ama ayakta. Duvara yaslanıp kılıcını kaldırıyor. \"Söz vermiştim,\" diyor. \"Miğferimi isterim.\"" },
    ],
    choices: [
      {
        id: "nare", label: "Nare'ye seslen: \"Hepimiz yaşayacağız, unuttun mu?\"", requires: { anyFlags: ["nare-bag-4", "dilek-hepimiz"] }, once: true,
        text: "Nare'nin gözleri seninkileri buluyor. Bir şey değişiyor yüzünde: korku gidiyor, yerine bir şey geliyor — deniz kıyısında ayaklarını suya sokarkenki o şey. Bileğindeki mühür beyaz yanıyor. Zincirler eriyor. Nare sunağın üstünde doğruluyor ve kollarını açıyor; közden damarlarından beyaz bir ışık Vahrâm'ın tacına, o kalp biçimli boşluğa doğru akıyor — ve taç çatlıyor.\n\nVahrâm haykırıyor. Bedeni çatlıyor, külleri dökülüyor. \"KIZ!\"",
        effects: [{ type: "flag", flag: "nare-direnis" }],
      },
      {
        id: "oruc", label: "\"Oruç'a ne oldu?\"", once: true,
        text: "Vahrâm bir an düşünüyor gibi. \"Oruç iyi bir adamdı,\" diyor. \"Bir yıl önce bileği yanmaya başladı. Halkına mühürlülerin kurtarılabileceğini kanıtlamak istedi. Kendi mührünü kendi eliyle söktü — ilk 'arınma.' Ve kilidin kırıldığı yerden ben girdim.\" Közden gözleri kısılıyor. \"O hâlâ burada, bilirsin. Bir yerde. Her gece ağlıyor. Ben dinlemiyorum.\"",
      },
      {
        id: "teklif", label: "\"Ne istiyorsun benden?\"", once: true,
        text: "Vahrâm tahtından kalkıyor. Basamakları iniyor. Sana doğru. \"Senin de bir mührün var,\" diyor. \"Kalbimin değil — ellerimden birinin. Yedi şehrim vardı; yedisinin de bir valisi olacak. Sen benim sağ elim olabilirsin. Tacı birlikte tamamlarız: kız yüreğini verir, sen elini, ben tahtımı. Ve hiçbir mühürlü bir daha kafeste, kulede, bahçede çürümez. Hiçbiri.\"\n\nTacın boşluğu sana bakıyor. Ve bir an, sadece bir an, bunun ne kadar kolay olacağını düşünüyorsun.",
        effects: [{ type: "flag", flag: "teklif-duyuldu" }],
      },
      { id: "kabul", label: "Elini Vahrâm'a uzat ve tacı kabul et", requires: { flag: "teklif-duyuldu" }, goto: "son-kul-taci" },
      {
        id: "savas-guclu", label: "Kılıcını çek: \"Taç burada kırılacak.\"", requires: { anyFlags: ["nare-direnis", ...MUTTEFIK, "elvan-kopruda"] },
        text: "Vahrâm'ın bedeni çatlamış, külleri dökülüyor; Nare'nin ışığı, müttefiklerinin açtığı yaralar, Elvan'ın kılıcı — kral artık yarım bir kral bile değil.",
        combat: {
          monsters: [{ key: "vahram-yarali", count: 1 }],
          victory: { goto: "kral-dusus" },
          defeat: { goto: "son-yenilgi" },
        },
      },
      {
        id: "savas", label: "Kılıcını çek ve Kül Kral'a saldır",
        combat: {
          monsters: [{ key: "vahram", count: 1 }],
          victory: { goto: "kral-dusus" },
          defeat: { goto: "son-yenilgi" },
        },
      },
    ],
  },
  {
    id: "kral-dusus",
    title: "Kral Düşüyor",
    location: "Kül Kalesi, taht salonu",
    place: "kul-kalesi",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "noon",
    weather: "storm",
    sound: "storm",
    text:
      "Vahrâm diz çöküyor. Kordan bedeni çatlıyor, çatlaklardan ışık sızıyor. Başının üstündeki altı kül şeridi çözülüyor ve salonun içinde, fırtınanın altında, kendi etrafında dönen bir girdaba dönüşüyor.\n\n" +
      "Kral bir kez daha konuşuyor; bu kez sesi Oruç'un sesi, yaşlı ve yorgun: \"Teşekkür ederim…\" Sonra beden kül olup dağılıyor.\n\n" +
      "Ama girdap dağılmıyor. Kül dönüyor, dönüyor, dönüyor; ve bir ses — artık hiçbir bedene ait olmayan — salonu dolduruyor: *Kilit yok. Kafes yok. Bir beden bulacağım. Bir beden HER ZAMAN bulurum.*\n\n" +
      "Nare sunaktan iniyor. Sendeliyor. Kollarındaki közden damarlar şimdi bütün bedenini sarmış. \"Bir kilit lazım,\" diyor. \"Hemen. Bir kan. Bir taşıyıcı.\" Sana bakıyor. \"Ben yüreğim. Kilidin yarısı zaten bende.\"",
    onEnter: [{ type: "xp", amount: 150, reason: "Kül Kral'ın düşüşü" }],
    choices: [
      {
        id: "nare", label: "Nare'nin elini bırak",
        text: "\"Hayır,\" diyorsun. Ama Nare elini çoktan bırakmış. Girdaba doğru yürüyor.",
        effects: [{ type: "flag", flag: "son-nare" }],
        goto: "epilog",
      },
      {
        id: "ben", label: "\"Hayır. Ben taşırım.\" Girdabın ortasına yürü.",
        text: "Nare'yi kenara itip girdabın ortasına yürüyorsun. Kül etrafında dönüyor, derine işliyor, bileğindeki mühre doğru akıyor. Yanıyor. Her şey yanıyor.",
        effects: [{ type: "flag", flag: "son-tasiyici" }],
        goto: "epilog",
      },
      {
        id: "yedi", label: "\"Yalnız taşımayacağız. Hiçbirimiz.\" Yedi Ses'i başlat.", requires: { flag: "yedi-ses", anyFlags: ["nare-bag-4", "nare-direnis", "dilek-hepimiz"] },
        text: "Nare'nin elini tutuyorsun. Bileklerinizdeki mühürler birbirine değiyor. Ve şarkıyı mırıldanmaya başlıyorsun — Ece'nin şarkısını, Yedi Taş'ın akorunu.\n\nUzaklardan, çok uzaklardan, tepeden, şehirden, kaleye tırmanan ordudan, binlerce ses cevap veriyor.",
        effects: [{ type: "flag", flag: "son-yedi-ses" }],
        goto: "epilog",
      },
      {
        id: "elvan", label: "Elvan'ın girdaba yürüdüğünü gör", requires: { flag: "elvan-katildi", allFlags: ["elvan-bag-3", "elvan-bag-4"], noneFlags: ["elvan-soguk"] },
        text: "Elvan senden önce davranıyor. Miğferini sana fırlatıyor — \"Tut şunu\" — ve girdaba yürüyor. \"Taylan bir bebeği kurtardı,\" diyor, sana dönmeden. \"Ben de bir kızı kurtarayım. Mühürsüz bir kanın kilit olabileceği yazmıyordu vakayinamede. Ama yazmıyor olması olmayacağı anlamına gelmez.\"",
        effects: [{ type: "flag", flag: "son-elvan" }],
        goto: "epilog",
      },
      {
        id: "dagit", label: "Girdabı kılıcınla dağıt ve külü fırtınaya sal",
        text: "Kılıcını girdabın ortasına savuruyorsun. Kül dağılıyor, fırtınaya karışıyor, rüzgârla dört bir yana savruluyor. Ses gülüyor — uzaklaşarak, ama gülüyor.",
        effects: [{ type: "flag", flag: "son-dagilan" }],
        goto: "epilog",
      },
    ],
  },
  {
    id: "epilog",
    title: "Sonra",
    location: "Velhan Toprakları",
    place: "anzara",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "dawn",
    weather: "clear",
    sound: "village-evening",
    text: "Ve sonra, haftalar, aylar geçerken, Velhan'da olanlar anlatılmaya başlandı. Herkes başka türlü anlattı. Ama bazı şeylerde herkes hemfikirdi.",
    triggers: [
      { id: "kuzgun-oldu", requires: { flag: "kuzgun-oldu" }, text: "Kül Kalesi'nin köprüsü bir daha onarılmadı. Ama köprünün başındaki taşa, birinin bıçakla kazıdığı küçük bir kuş var: kanatları açık bir kuzgun. Simin her yıl Fener Şenliği'nde o köprüye bir fener bırakır ve bir ninni söyler. *Fener yanar, gece biter, kayık gider, deniz bekler…*" },
      { id: "kuzgun-yasar", requires: { anyFlags: ["kuzgun-sadik", "kuzgun-affedildi"], noneFlags: ["kuzgun-oldu"] }, text: "Kuzgun ile Simin, Anzara'nın Büyük Çarşı Köprüsü'nün altında bir kilitçi dükkânı açtılar. Tabelasında yazıyor: *\"Her kilit açılır. Bazıları açılmamalı.\"* Kuzgun hâlâ fazla konuşuyor. Simin hâlâ ona susmasını söylüyor." },
      { id: "kuzgun-kovuldu", requires: { flag: "kuzgun-kovuldu" }, text: "Kuzgun'u bir daha görmedin. Ama yıllar sonra, deltadaki bir balıkçı köyünde, kafeslerin kilitlerini geceleri gizlice açan bir yabancının hikâyesini duydun." },
      { id: "elvan", requires: { flag: "elvan-katildi", noneFlags: ["son-elvan"] }, text: "Elvan Şafak Tarikatı'na geri dönmedi. Yedi Taş'ın yanına küçük bir kulübe yaptı ve oraya gelen mühürlülere kılıç tutmayı, korkmamayı, bir de köy dansını öğretti. Kılıcının kabzasında iki kurdele var." },
      { id: "tarhan", requires: { flag: "tarhan-dost" }, text: "Kaptan Tarhan, Anzara'nın yeni naibi olmayı reddetti. Kül Bahçesi'nin her kaidesine, her plakaya bir isim yazdırdı ve bahçenin kapısını sonsuza dek açık bıraktı." },
      { id: "demir", requires: { flag: "kardeslik-gelir" }, text: "Kül Sokağı artık gizli değil. Demir Ana'nın ocağı şehrin ortasında, Büyük Çarşı'da yanıyor. Bileğinde mühür olan çocuklar oraya gidip demir dövmeyi öğreniyor." },
      { id: "demir-tutsak", requires: { flag: "demir-ana-tutsak" }, text: "Demir Ana, Gümüş Saray'ın zindanından sağ çıkmadı. Kül Sokağı'nın meydanında, sönmüş ocağının başında, kimse artık demir dövmüyor." },
      { id: "ece", requires: { flag: "ece-kurtarildi" }, text: "Ece büyüdü. Mührü hâlâ geceleri şarkı söylüyor; ama artık o da cevap veriyor. Sazköy'ün kemik çanlarını sökülüp yerlerine bakır çanlar asıldı." },
      { id: "murat", requires: { flag: "murat-ifsa" }, text: "Sazköy'de artık kimse bileğini bezle sarmıyor." },
      { id: "nine", requires: { flag: "nine-yasadi" }, text: "Kara Nine bataklıkta, yeşil ateşinin başında, gelenlere hâlâ aynı şeyi söylüyor: \"Kemikler yolu hatırlar.\"" },
      { id: "kopru", requires: { flag: "kopru-katliam" }, text: "Kemerli Köprü'de öldürdüğün on beş yaşındaki oğlanın adını hiçbir zaman öğrenemedin. Bazı geceler hâlâ yüzünü görüyorsun." },
      { id: "son-nare", requires: { flag: "son-nare" }, goto: "son-nare" },
      { id: "son-tasiyici", requires: { flag: "son-tasiyici" }, goto: "son-tasiyici" },
      { id: "son-yedi-ses", requires: { flag: "son-yedi-ses" }, goto: "son-yedi-ses" },
      { id: "son-elvan", requires: { flag: "son-elvan" }, goto: "son-elvan" },
      { id: "son-dagilan", requires: { flag: "son-dagilan" }, goto: "son-dagilan" },
    ],
    choices: [{ id: "son", label: "Hikâyenin sonu", goto: "son-dagilan" }],
  },

  // ─────────────── Sonlar ───────────────
  {
    id: "son-nare",
    title: "Yürek",
    location: "Kül Kalesi, taht salonu",
    place: "kul-kalesi",
    mood: "somber",
    lighting: "bright",
    timeOfDay: "noon",
    illustration: "kul-veda",
    text:
      "Nare girdabın ortasında duruyor. Kül etrafında dönüyor ve onun içine akıyor, bileğine, kollarına, közden damarlarına. Yanmıyor. Parlıyor. Beyaz, saf, deniz kıyısındaki akşam güneşi gibi bir ışıkla.\n\n" +
      "Sana dönüyor. Gülümsüyor. \"Gördüm,\" diyor. \"Denizi, fenerleri, dansı. Biri için önemli bir şey yaptım. Hepsini yaptım.\"\n\n" +
      "Işık büyüyor. Bütün salonu, bütün kaleyi dolduruyor. Ve söndüğünde, sunağın üstünde yalnızca bir madalyon kalıyor. Gümüş, ortasında yedi köşeli bir yıldız. İçinde tek kelime: *Yaşa.*\n\n" +
      "Kül Kral bir daha uyanmadı. Mühürler söndü — hepsi, bütün Velhan'da, aynı gün. Bilekte yalnızca soluk, gümüş bir iz kaldı.\n\n" +
      "Her yıl Fener Şenliği'nde, Fener İskelesi'nden denize bir fener bırakıyorsun. Üstünde, senin eğri harflerinle: *\"Gördün.\"*",
    onEnter: [{ type: "journal", category: "milestone", title: "Nare", content: "Nare, Kül Kral'ın son parçasını kendi içine aldı ve ışığa dönüştü. Mühürler söndü. Geriye madalyonu kaldı: 'Yaşa.'" }],
    choices: [],
    ending: { kind: "victory", title: "Yürek" },
  },
  {
    id: "son-tasiyici",
    title: "Taşıyıcı",
    location: "Kül Kalesi, taht salonu",
    place: "kul-kalesi",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "noon",
    illustration: "kul-kale",
    text:
      "Kül senin içine akıyor. Kafandaki ses — o yaşlı, sabırlı ses — artık fısıldamıyor. Bağırıyor. Sonra yalvarıyor. Sonra, çok uzun bir süre sonra, susuyor.\n\n" +
      "Bileğindeki mühür kararıyor; artık köz değil, siyah bir taş gibi. Ağır. Her gün biraz daha ağır.\n\n" +
      "Nare yaşıyor. Kolundaki közden damarlar bir hafta içinde siliniyor. Fener İskelesi'nde ayaklarını suya sarkıtıp sana bakıyor ve bir şey sormuyor. Biliyor.\n\n" +
      "Bazı geceler ses yeniden konuşuyor. Sana taçlar, şehirler, valiler vaat ediyor. Ve her gece, her sabah, sen yeniden hayır diyorsun.\n\n" +
      "Velhan'da bir kilit daha var artık. Bir kapı ve bir bekçi. Ve bekçi, kapının ardındakinden daha inatçı.",
    onEnter: [{ type: "journal", category: "milestone", title: "Taşıyıcı", content: "Kül Kral'ın serbest kalan ruhunu kendi mührüme kilitledim. Nare yaşıyor. Ses her gece konuşuyor; ben her gece hayır diyorum." }],
    choices: [],
    ending: { kind: "victory", title: "Taşıyıcı" },
  },
  {
    id: "son-yedi-ses",
    title: "Yedi Ses",
    location: "Yedi Taş Çemberi",
    place: "yedi-tas",
    mood: "festive",
    lighting: "bright",
    timeOfDay: "dawn",
    weather: "clear",
    illustration: "kul-safak",
    text:
      "Şarkı tepeden iniyor, köprülerden yükseliyor, kalenin merdivenlerinden tırmanıyor. Binlerce mühürlü, binlerce bilek, binlerce ses. Yedi nota, bir akor.\n\n" +
      "Kül girdabı yavaşlıyor. Duruyor. Sonra binlerce ince şeride ayrılıyor — ve her şerit bir sese doğru uçuyor. Bir şerit senin bileğine. Bir şerit Nare'ninkine. Biri Ece'ye, biri Simin'e, biri Demir Ana'ya, biri Sazköy'deki yaşlı bir balıkçıya, biri Anzara'da uykusunda gülümseyen bir bebeğe.\n\n" +
      "Kral bölünüyor. Ama bu kez yedi kana değil — binlercesine. Her birinde öyle küçük bir kırıntı ki, artık bir fısıltı bile değil. Sadece bileklerde hafif bir sıcaklık. Paylaşılan bir yük, kimsenin taşıyamayacağı kadar ağır değil.\n\n" +
      "Nare'nin kolundaki közden damarlar sönüyor. Hepsi. Bir anda. Sana bakıyor, kolunu kaldırıyor, inanamıyor.\n\n" +
      "Şafak, Yedi Taş'ın üstünde doğuyor. Ve o gün Anzara'da, üç yüz yıldır ilk kez, Fener Şenliği gündüz yapılıyor. Herkes fenerini suya bırakıyor. Nare'ninkinin üstünde yazan aynı: *\"Hepimiz yaşayalım.\"*\n\n" +
      "Yaşadınız.",
    onEnter: [{ type: "journal", category: "milestone", title: "Yedi Ses", content: "Binlerce mühürlünün sesiyle Kül Kral'ın ruhu herkese paylaştırıldı; kimse tek başına taşımıyor. Nare yaşıyor ve kolundaki ateş söndü. Hepimiz yaşadık." }],
    choices: [],
    ending: { kind: "victory", title: "Hepimiz Yaşayalım" },
  },
  {
    id: "son-elvan",
    title: "İki Kurdele",
    location: "Kül Kalesi, taht salonu",
    place: "kul-kalesi",
    mood: "somber",
    lighting: "bright",
    timeOfDay: "noon",
    illustration: "kul-veda",
    text:
      "Kül Elvan'ın içine akıyor. Mühürsüz bileğine, yaralı ellerine, yirmi iki yılın yemin ettiği kalbine. Bir an hiçbir şey olmuyor. Sonra Elvan'ın teninde, bileğinin iç yüzünde, közden değil şafaktan bir mühür beliriyor: altın, yükselen bir güneş.\n\n" +
      "\"Olmaz demişlerdi,\" diyor gülümseyerek. Dizlerinin bağı çözülüyor. Onu yakalıyorsun.\n\n" +
      "\"Miğferimi,\" diyor. \"Geri isteyecektim.\" Miğferi göğsüne koyuyorsun. Elleriyle kılıcının kabzasındaki iki kurdeleyi buluyor. \"Taylan… Nare'ye söyle… dans güzeldi.\"\n\n" +
      "Elvan Yedi Taş'ın yanına, Taylan'ın kılıcının yanına gömüldü. Kül Kral onunla birlikte toprağa girdi ve bir daha uyanmadı.\n\n" +
      "Nare her yıl o tepeye çıkıp bir köy dansının ilk adımlarını atıyor. Yalnız. Sonra durup gülüyor ve ağlıyor, ikisini birden, denizi ilk gördüğü gün gibi.",
    onEnter: [{ type: "journal", category: "milestone", title: "Elvan", content: "Elvan, mühürsüz olduğu hâlde Kül Kral'ın ruhunu kendi içine aldı ve öldü. Yedi Taş'ta, öğretmeni Taylan'ın yanına gömüldü. 'Nare'ye söyle, dans güzeldi.'" }],
    choices: [],
    ending: { kind: "victory", title: "İki Kurdele" },
  },
  {
    id: "son-dagilan",
    title: "Rüzgârdaki Kül",
    location: "Kül Kalesi",
    place: "kul-kalesi",
    mood: "eerie",
    lighting: "dim",
    timeOfDay: "dusk",
    weather: "wind",
    illustration: "kul-kale",
    text:
      "Kül fırtınayla birlikte Velhan'ın dört bir yanına savruldu.\n\n" +
      "Aylarca hiçbir şey olmadı. Nare'nin kolundaki közden damarlar yavaşça soldu ama tamamen silinmedi. Anzara yeniden fenerlerini yaktı. Tarikat yeni bir başrahibe seçti. Kardeşlik yukarı, gün ışığına çıktı.\n\n" +
      "Sonra bir gün, uzak bir güney köyünde, bir çocuğun bileği yanmaya başladı. Ertesi hafta bir başkasınınki. Mühürler geri döndü — ama bu kez yedi değil. Yüzlerce, dağınık, birbirini tanımayan.\n\n" +
      "Kral ölmedi. Bekliyor. Ve bu kez onu bölecek kimse yok.\n\n" +
      "Bazı geceler, kafanın içinde, o yaşlı ve sabırlı ses yeniden fısıldıyor: *Yedi… Yedinin biri… Bir gün…*",
    choices: [],
    ending: { kind: "neutral", title: "Bekleyen Kral" },
  },
  {
    id: "son-kul-taci",
    title: "Kül Tacı",
    location: "Kül Kalesi, taht salonu",
    place: "kul-kalesi",
    mood: "dangerous",
    lighting: "dark",
    timeOfDay: "midnight",
    illustration: "kul-taht",
    text:
      "Elini uzatıyorsun. Vahrâm elini tutuyor. Sıcak. Çok sıcak.\n\n" +
      "Nare'nin çığlığını duyuyorsun — sonra duymuyorsun. Tacın boşluğu doluyor. Altı kül şeridi ve bir beyaz ışık birbirine dolanıyor ve senin başının üstüne iniyor.\n\n" +
      "Bir an, sadece bir an, kendi sesini duyuyorsun. Sonra o yaşlı, sabırlı ses senin ağzından konuşmaya başlıyor ve kendi sesini bir daha hiç duymuyorsun.\n\n" +
      "Velhan'ın yedi şehri yeniden kuruldu. Her birinin bir valisi var. Hiçbir mühürlü bir daha kafeste, kulede, bahçede çürümedi — çünkü artık mühürlü yok. Yalnızca taç var. Ve onu taşıyan, kim olduğunu hatırlamayan bir kral.\n\n" +
      "Bazı geceler, çok derinde, biri adını fısıldıyor. Onu unutmamak için tekrarlıyor. Ama kimse dinlemiyor.",
    onEnter: [{ type: "journal", category: "failure", title: "Kül Tacı", content: "Vahrâm'ın teklifini kabul ettim ve tacı giydim. Bu son satırı yazan el artık benim değil." }],
    choices: [],
    ending: { kind: "neutral", title: "Kül Tacı" },
  },
  {
    id: "son-kul-hizmetkari",
    title: "Fener Şövalyesi",
    location: "Gümüş Saray, teras",
    place: "gumus-saray",
    mood: "dangerous",
    lighting: "dark",
    timeOfDay: "midnight",
    illustration: "kul-toren",
    text:
      "Naip Nare'nin bileğini avucuna alıyor ve bir şey mırıldanıyor.\n\n" +
      "Fenerler sönüyor. Bütün şehirde, bin fener, aynı nefeste. Karanlıkta Naip'in bedeni büyüyor ve başının üstünde yedi kül şeridi birbirine dolanıyor — tam, eksiksiz bir taç.\n\n" +
      "Nare'den geriye terasın taşında bir madalyon kalıyor. Onu almıyorsun.\n\n" +
      "Kül Kral Vahrâm o gece Anzara'nın tahtına oturdu ve sana, sadık Fener Şövalyesi'ne, yedi şehrinden ilkinin valiliğini verdi. Elvan o gece Anzara'dan ayrıldı. Kuzgun'u bir daha hiç görmedin.\n\n" +
      "Valilik sarayının terasından her gece Fener İskelesi'ni görüyorsun. Fenerler artık hiç yakılmıyor. Deniz yine de orada.",
    onEnter: [{ type: "journal", category: "failure", title: "Fener Şövalyesi", content: "Nare'yi Naip'e teslim ettim. Kül Kral tam tacıyla dirildi ve beni valisi yaptı." }],
    choices: [],
    ending: { kind: "defeat", title: "Fenerler Söndü" },
  },
  {
    id: "son-yenilgi",
    title: "Kül",
    location: "Kül Kalesi",
    place: "kul-kalesi",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "storm",
    illustration: "kul-kale",
    text:
      "Kül Kalesi'nin taşına yığılıyorsun. Fırtına üstünde dönüyor. Bir yerlerde Nare adını haykırıyor; sonra haykırmıyor.\n\n" +
      "Son gördüğün şey, tahtın üstünde tamamlanan taç. Yedi şerit. Beyaz bir ışık. Ve bir kahkaha.\n\n" +
      "Bileğindeki mühür sönüyor. Sonra sen.",
    onEnter: [{ type: "journal", category: "failure", title: "Kül", content: "Kül Kalesi'nde yenildim. Taç tamamlandı." }],
    choices: [],
    ending: { kind: "defeat", title: "Taç Tamamlandı" },
  },
  {
    id: "son-kacak",
    title: "Mühürsüz Bir Hayat",
    location: "Güney yolları",
    place: "sazlik-deltasi",
    mood: "calm",
    lighting: "bright",
    timeOfDay: "afternoon",
    weather: "clear",
    illustration: "son-kacis",
    text:
      "Güneye yürüdün. Bileğini bir bezle sardın ve bir daha hiç çözmedin.\n\n" +
      "Kuzgun bir hafta sonra bir gece kayboldu; bir not bile bırakmadan. Sen yürümeye devam ettin. Kıyıda bir kasabada bir iş buldun, bir oda, sessiz bir hayat.\n\n" +
      "Bir yıl sonra Fener Şenliği'nde, Anzara'da bütün fenerlerin aynı anda söndüğünü anlatan bir tüccarla tanıştın. Kuzeyde, uçurumların üstünde bir kalenin yandığını söyledi. Ve bir taçtan.\n\n" +
      "O gece bileğindeki bez ısındı. Çözmedin.\n\n" +
      "Kafanın içindeki ses artık hiç susmuyor.",
    choices: [],
    ending: { kind: "neutral", title: "Kaçak" },
  },
];
