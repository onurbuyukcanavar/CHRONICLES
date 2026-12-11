// Kül Tacı — Üçüncü Perde: "Fenerler Şehri". Anzara, üç grup ve görevleri, Nare'nin denizi, Simin, Fener Şenliği,
// Kuzgun'un kararı ve Arınma Töreni'nde ikinci büyük gerçek.
import type { Scene } from "@/engine/gamebook";

const GRUPSUZ = { noneFlags: ["grup-tarikat", "grup-kardeslik", "grup-naip"] };

export const PERDE_3: Scene[] = [
  {
    id: "anzara-kapi",
    title: "Fenerler Şehrinin Kapısı",
    location: "Anzara, Batı Kapısı",
    place: "anzara",
    mood: "tense",
    lighting: "bright",
    timeOfDay: "morning",
    weather: "clear",
    sound: "city",
    text:
      "Anzara'yı önce sesinden tanıyorsun: on bin insanın uğultusu, yüz köprünün altından akan ırmak, çan sesleri, satıcıların bağırışları. Sonra görüyorsun: ırmağın iki yakasına tırmanan bal rengi kubbeler, mavi çinili minareler, köprülere asılı binlerce kâğıt fener — hepsi şenlik için.\n\n" +
      "Batı Kapısı'nda kuyruk uzun. Gümüş Muhafızlar herkesin bileğine bakıyor. Bezli bilekler bir kenara ayrılıyor; bir kâtip adlarını yazıp eline gümüş bir fener nişanı veriyor. *\"Törene davetlisiniz. Naip'in lütfu üstünüze olsun.\"*\n\n" +
      "Ayrılan kuyrukta yaşlılar, çocuklar, kollarında közden damarlar olan bir delikanlı. Hepsi umutlu. Hepsi gülümsüyor.",
    choices: [
      { id: "nisan", label: "Tarhan'ın verdiği gümüş fener nişanını göster", requires: { flag: "gumus-izin" }, text: "Muhafız nişanı görünce selam veriyor ve sizi kuyruğun dışından içeri alıyor. \"Kaptan Tarhan'ın misafirleri. Buyurun.\"", goto: "anzara" },
      { id: "kayik", label: "Kardeşlik nişanıyla ırmaktan bir kaçakçı kayığına bin", requires: { flag: "kardeslik-nisan" }, text: "Surların dışındaki sazlıkta bir kayıkçı nişanı görüp tek kelime etmeden sizi bir sandal dolusu balığın altına saklıyor. Bir saat sonra şehrin içinde, bir köprünün altında, balık kokusu içinde ama özgür çıkıyorsunuz.", goto: "anzara" },
      { id: "elvan", label: "Elvan'ın Tarikat zırhıyla öne geçmesine izin ver", requires: { flag: "elvan-katildi" }, text: "Elvan kalkanını öne alıp kapıya yürüyor. \"Şafak Tarikatı. Bu üçü benim gözetimimde.\" Muhafızlar geri çekiliyor. Kapıdan geçerken Elvan dişlerinin arasından fısıldıyor: \"Bu zırhı son kez böyle kullanıyorum.\"", goto: "anzara" },
      {
        id: "yalan", label: "Bileğini sakla ve kuyrukta bekle", hint: "Aldatma",
        check: {
          kind: "check", skill: "deception", dc: 13,
          success: { text: "Muhafız bileğine bakıyor; bezin altında yalnızca bir yara görüyor — Nare'nin bataklık otu mührün ışığını bir saatliğine söndürmüş. \"Geç.\"", goto: "anzara" },
          failure: {
            text: "Muhafız bezi çekiyor. Mühür güneşte parlıyor. \"Ayrılın!\" Kuyruğun dışına itiliyorsun; bir kâtip adını soruyor. Bir ad uyduruyorsun. Elinde bir gümüş fener nişanı ve bir uyarıyla içeri bırakılıyorsun: \"Tören gecesi terasta olun. Kaçanları Kül Tazıları bulur.\"",
            effects: [{ type: "flag", flag: "toren-kayit" }],
            goto: "anzara",
          },
        },
      },
    ],
  },
  {
    id: "anzara",
    title: "Anzara",
    location: "Anzara, Büyük Çarşı Köprüsü",
    place: "anzara",
    mood: "festive",
    lighting: "bright",
    timeOfDay: "noon",
    weather: "clear",
    sound: "city",
    checkpoint: true,
    illustration: "kul-anzara",
    text:
      "Büyük Çarşı Köprüsü'nün ortasında durup şehri seyrediyorsun. Kuzeyde, beyaz taştan yükselen Şafak Kulesi; tepesinde üç yüz yıldır sönmeyen ateş. Doğuda, ırmağın ortasındaki adada, gümüş kubbeleri öğle güneşinde gözü alan Gümüş Saray. Güneyde, denize açılan Fener İskelesi; direkler, yelkenler, martılar.\n\n" +
      "Ve ayaklarının altında — köprünün taşlarının arasından, ızgaralardan — bir demirci ocağının ritmi. Şehrin altında başka bir şehir.\n\n" +
      "Şenliğe iki gün var. Her köşede fener satıcıları, her duvarda Naip Oruç'un portresi: beyaz sakallı, şefkatli gözlü, elleri bir çocuğun mühürlü bileğinin üstünde. Altında yazı: *\"Fenerlerin Babası.\"*",
    onEnter: [{ type: "reveal", location: "anzara", level: "discovered" }, { type: "reveal", location: "safak-kulesi", level: "known" }, { type: "reveal", location: "gumus-saray", level: "known" }, { type: "reveal", location: "fener-iskelesi", level: "known" }],
    choices: [
      { id: "kule", label: "Şafak Kulesi'ne git", goto: "safak-kulesi" },
      { id: "saray", label: "Gümüş Saray'da Naip'ten huzura kabul iste", goto: "gumus-saray" },
      { id: "kul", label: "Köprünün altındaki demirci sesini takip et: Kül Sokağı", requires: { anyFlags: ["kardeslik-nisan", "kardeslik-tanis", "sedef-sayfalar"] }, goto: "kul-sokagi" },
      {
        id: "kul-ara", label: "Izgaraların altındaki gizli mahalleyi bulmaya çalış", hint: "Araştırma", requires: { noneFlags: ["kardeslik-nisan", "kardeslik-tanis", "sedef-sayfalar"] },
        check: {
          kind: "check", skill: "investigation", dc: 13,
          success: { text: "Bir çeşmenin arkasındaki duvarda, kömürle çizilmiş yedi köşeli bir yıldız. Altındaki taş gevşek. Merdiven aşağı iniyor.", goto: "kul-sokagi" },
          failure: { text: "Saatlerce ızgaradan ızgaraya dolaşıyorsun ama girişi bulamıyorsun. Akşamüstü, bir çocuk koluna dokunuyor: \"Mühürlü müsün? Ana seni görmek istiyor.\" Ve elinden tutup seni bir çeşmenin arkasına götürüyor.", goto: "kul-sokagi" },
        },
      },
      { id: "iskele", label: "Nare'yi Fener İskelesi'ne, denize götür", requires: { notFlag: "nare-deniz" }, goto: "iskele" },
      { id: "simin", label: "Kuzgun'la Simin'i kurtarmaya git", requires: { flag: "simin-gorevi", notFlag: "simin-kurtarildi" }, goto: "simin" },
      { id: "tarhan", label: "Gece yarısı Saray'ın mutfak kapısında Tarhan'la buluş", requires: { flag: "tarhan-dost", notFlag: "bahce-goruldu" }, goto: "tarhan-bahce" },
      { id: "tarikat-gorev", label: "Başrahibe'nin verdiği görev: Eski Sarnıç", requires: { flag: "grup-tarikat", notFlag: "gorev-bitti" }, goto: "tarikat-gorev" },
      { id: "kardeslik-gorev", label: "Demir Ana'nın planı: Saray'ın hazinesi", requires: { flag: "grup-kardeslik", notFlag: "gorev-bitti" }, goto: "kardeslik-gorev" },
      { id: "naip-gorev", label: "Naip'in emri: Kül Sokağı baskını", requires: { flag: "grup-naip", notFlag: "gorev-bitti" }, goto: "naip-gorev" },
      { id: "bahce-yalniz", label: "Kül Bahçesi'ne kendin sız", requires: { ...GRUPSUZ, notFlag: "bahce-goruldu" }, goto: "bahce-yalniz" },
      { id: "senlik", label: "Şenlik gecesi geldi. Fenerlere doğru yürü.", goto: "senlik" },
    ],
  },

  // ─────────────── Şafak Tarikatı ───────────────
  {
    id: "safak-kulesi",
    title: "Sönmeyen Ateş",
    location: "Şafak Kulesi",
    place: "safak-kulesi",
    mood: "somber",
    lighting: "bright",
    timeOfDay: "afternoon",
    sound: "crypt",
    text:
      "Kulenin içi serin ve sessiz. Beyaz taş, beyaz mermer, beyaz giysili rahipler. Merdivenler göğe doğru sarmal çiziyor. En tepede, ateşin dibinde, kollarını arkasında kavuşturmuş, uzun boylu, sert yüzlü yaşlı bir kadın: Başrahibe Sennur.\n\n" +
      "\"Mühürlüler,\" diyor dönmeden. \"Ve bir şövalye. Elvan, sanırım. Kadırga'dan sonra kayboldun.\"\n\n" +
      "Dönüyor. Gözleri çelik grisi. \"Neden geldiniz? Hücrelerimiz temiz, yemeklerimiz sıcak. Mühürlüler burada güvende. Naip'in terasında değil.\"",
    triggers: [
      {
        id: "elvan", requires: { flag: "elvan-katildi" },
        text: "Elvan bir adım öne çıkıyor. Diz çökmüyor. Yirmi iki yıldır bu kadının önünde her gün diz çöktüğünü biliyorsun. \"Başrahibe,\" diyor, \"Taylan'a ne oldu?\" Sennur'un yüzünde bir şey kıpırdıyor — bir an, sadece bir an.",
      },
    ],
    choices: [
      {
        id: "vakayiname", label: "Yedi Mühür Vakayinamesi'ni bildiğini söyle", requires: { flag: "gercek-kilit" }, once: true,
        text: "Sennur'un yüzü kireç gibi oluyor. Uzun bir sessizlik. Sonra rahipleri bir el hareketiyle dışarı gönderiyor.\n\n\"Biliyorum,\" diyor alçak sesle. \"Başrahibe olan herkes bilir. Üç yüz yıldır bu sırrı koruyoruz çünkü halk bilseydi mühürlüleri yakardı. Biz de onları kulelere kapattık. Kilitleri koruduk.\" Ateşe bakıyor. \"Bir yıl önce Naip arınmalara başladı. Ona yazdım; 'mührü sökme' dedim. Bana bir hediye yolladı: yüz altın ve tarikatın yarısının vergi muafiyeti. Ve ben… sustum.\"\n\nGözlerini sana çeviriyor; çelik grisi artık değil, yalnızca yaşlı. \"Ben korkağım. Ama aptal değilim. Naip ne yapıyorsa, bir kralı diriltiyor.\"",
        effects: [{ type: "flag", flag: "sennur-itiraf" }, { type: "flag", flag: "naip-kanit" }],
      },
      {
        id: "taylan", label: "\"Taylan, Nare'yi senden mi kaçırdı?\"", requires: { flag: "taylan-ipucu" }, once: true,
        text: "Sennur Nare'ye bakıyor. İlk kez. Gerçekten. \"Yürek,\" diyor fısıltıyla. \"Sensin.\" Sonra Elvan'a: \"Taylan'ın emri vardı: Yürek taşıyıcısı doğduğunda, kilidin güvenliği için… bebek kuleye, en derin hücreye. Ömür boyu. Taylan bebeği kucağına aldı ve kuleden çıktı. Bir daha dönmedi. Ona hain dedik.\"\n\nElvan'ın elleri yumruk. \"Ve sen,\" diyor, \"on yedi yıl önce bir bebeği ömür boyu hücreye kapatmaya karar verdin.\"\n\n\"Evet,\" diyor Sennur. \"Ve yine verirdim.\" Ama sesi bunu söylerken kırılıyor.",
        effects: [{ type: "flag", flag: "elvan-bag-3" }],
      },
      {
        id: "katil", label: "Tarikat'a katıl: \"Kilidi korumak istiyorsan, benimle koru.\"", requires: GRUPSUZ,
        goto: "tarikat-katil",
      },
      { id: "don", label: "Kuleden ayrıl", goto: "anzara" },
    ],
  },
  {
    id: "tarikat-katil",
    title: "Şafak Yemini",
    location: "Şafak Kulesi, ateşin dibi",
    place: "safak-kulesi",
    mood: "somber",
    lighting: "bright",
    timeOfDay: "dusk",
    text:
      "Sennur seni ateşin önünde diz çöktürüyor. Mühürlü bir şövalye. Üç yüz yıldır ilk.\n\n" +
      "\"Bir şartım var,\" diyor. \"Tarikat kilidi korur. Gerekirse taşıyıcıyı da. Gerekirse taşıyıcıya rağmen. Yürek kız bu gece kuleye, korumamıza girer.\"\n\n" +
      "Nare'nin yüzü bembeyaz. Elvan'ın eli kılıcında.",
    choices: [
      {
        id: "kabul-nare", label: "\"Nare kendi kararını verir. Şartın bu değil, benim yeminim bu.\"", hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 14,
          success: {
            text: "Sennur uzun süre sana bakıyor. Sonra — ilk kez — bir gülümsemenin gölgesi. \"Taylan da böyle konuşurdu.\" Kılıcının yassı yüzünü omzuna koyuyor. \"Kalk, Şafak'ın mühürlü şövalyesi. Kız seninle kalır. Ama bil: Naip şenlik gecesi onu alacak ve Tarikat'ın şövalyeleri o gece senin emrinde olacak.\"",
            effects: [{ type: "flag", flag: "grup-tarikat" }, { type: "flag", flag: "tarikat-muttefik" }, { type: "xp", amount: 75, reason: "Şafak yemini" }, { type: "item", key: "holy-symbol", qty: 1 }, { type: "journal", category: "milestone", title: "Şafak Tarikatı", content: "Başrahibe Sennur önünde Şafak Tarikatı'na yemin ettim — üç yüz yılın ilk mühürlü şövalyesi. Nare yanımda kalacak. Şenlik gecesi Tarikat'ın şövalyeleri benim emrimde." }],
            goto: "anzara",
          },
          failure: {
            text: "\"Hayır,\" diyor Sennur. \"Kilit insandan önce gelir.\" Muhafız rahipler Nare'ye uzanıyor. Elvan kılıcını çekiyor; kulenin içinde çelik sesi yankılanıyor. Nare'yi alıp kuleden kaçıyorsunuz. Arkanızdan Sennur'un sesi: \"Haklı olduğumu göreceksiniz!\"",
            effects: [{ type: "flag", flag: "tarikat-dusman" }],
            goto: "anzara",
          },
        },
      },
      {
        id: "teslim", label: "Nare'yi kuleye bırak — onun için en güvenli yer bu olabilir",
        text: "Nare sana bakıyor ve bir şey söylemiyor. Rahipler onu merdivenlerden aşağı, hücrelere götürüyor. Elvan sana bir daha tek kelime etmiyor. O gece kulenin tepesindeki ateşe bakıp duruyorsun.\n\nÜç saat sonra, gece yarısı, kule çanları çalıyor. Kül Rahipleri ve Gümüş Muhafızlar hücreleri basmış. Nare gitmiş. Sennur kanlar içinde: \"Naip'in adamları… kilidin nerede olduğunu biliyordu… çünkü ona ben yazmıştım…\"",
        effects: [{ type: "flag", flag: "grup-tarikat" }, { type: "flag", flag: "nare-kule" }, { type: "flag", flag: "elvan-soguk" }],
        goto: "anzara",
      },
      { id: "red", label: "\"O zaman yeminin senin olsun.\" Kalk ve git.", goto: "anzara" },
    ],
  },
  {
    id: "tarikat-gorev",
    title: "Eski Sarnıç",
    location: "Anzara, Eski Sarnıç",
    place: "anzara",
    mood: "dangerous",
    lighting: "dark",
    timeOfDay: "night",
    sound: "crypt",
    text:
      "Sennur'un verdiği görev basit: şehrin altındaki eski sarnıçta Kül Rahipleri'nin bir hücresi toplanıyor. Onları dağıt, ne yaptıklarını öğren.\n\n" +
      "Sarnıç, suyun üstünde yükselen yüzlerce sütundan bir orman. Sütunların arasında ilahi sesi. Su yüzeyinde, mumların ışığında, külle çizilmiş bir taç. Üç rahip tacın etrafında diz çökmüş; ortalarında, sandığın üstünde, kalın, deri kaplı bir defter.",
    choices: [
      {
        id: "saldir", label: "Sütunların arasından saldır",
        combat: {
          monsters: [{ key: "kul-rahibi", count: 2 }],
          victory: {
            text: "Defteri açıyorsun. Bir muhasebe defteri: maaşlar, kira, mum, kül. Her sayfanın altında aynı mühür: gümüş bir fener. *\"Gümüş Saray Hazinesi'nden. Efendimizin dönüşü için.\"* Kül Rahipleri'ni Naip besliyor.",
            effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }, { type: "flag", flag: "defter" }, { type: "xp", amount: 75, reason: "Eski Sarnıç" }, { type: "journal", category: "discovery", title: "Sarnıçtaki defter", content: "Kül Rahipleri'nin defterinde her ödemenin altında Naip'in fener mührü var: 'Efendimizin dönüşü için.' Naip, Kül Kral'ın tarikatını besliyor." }],
            goto: "anzara",
          },
          flee: { text: "Sütunların arasından suya dalıyorsun. Rahiplerin ilahisi arkandan uzun süre geliyor.", goto: "anzara" },
          defeat: { text: "Su ağzına doluyor. Seni Tarikat'ın şövalyeleri buluyor; defter rahiplerle birlikte kaybolmuş.", effects: [{ type: "flag", flag: "gorev-bitti" }], goto: "anzara" },
        },
      },
      {
        id: "dinle", label: "Bir sütunun arkasına saklan ve ilahiyi dinle", hint: "Gizlilik", once: true,
        check: {
          kind: "check", skill: "stealth", dc: 13,
          success: { text: "İlahi eski Velhanca, ama bir kelime defalarca tekrarlanıyor: *Oruç.* Ve ardından: *\"Kılıf, Efendimizi taşıyor. Kılıf, şenlikte taç giyecek.\"* Kılıf. Bir beden. Bir maske.", effects: [{ type: "flag", flag: "kilif" }] },
          failure: { text: "Ayağının altında su şapırdıyor. İlahi kesiliyor. Üç baş sana dönüyor." },
        },
      },
    ],
  },

  // ─────────────── Kül Kardeşliği ───────────────
  {
    id: "kul-sokagi",
    title: "Şehrin Altındaki Şehir",
    location: "Kül Sokağı",
    place: "kul-sokagi",
    mood: "mysterious",
    lighting: "dim",
    timeOfDay: "night",
    sound: "crypt",
    text:
      "Merdivenler seni eski kanalizasyonun kemerli tünellerine indiriyor — ve tünel birden genişliyor. Kül Sokağı: kemerlerin altına kurulmuş dükkânlar, ocaklar, bir çeşme, çocukların koştuğu bir meydan. Duvarlarda yüzlerce el izi; her birinin bileğinde kömürle çizilmiş bir mühür.\n\n" +
      "Meydanın ortasındaki ocağın başında iri, kır saçlı, kolları yanık izleriyle dolu bir kadın örs üstünde kızgın bir demir dövüyor. Çekici her inişinde kıvılcımlar yükseliyor.\n\n" +
      "\"Demir Ana,\" diyor yanındaki çocuk, saygıyla.\n\n" +
      "Kadın çekici bırakıyor ve size dönüyor. \"Yeni yüzler. Deltadan, değil mi? Saruhan'ın kayıkçısı haber getirdi.\" Ellerini önlüğüne siliyor. \"Burada kimse kimseye satılmaz. Söyleyin bakalım, siz kimi satmaya geldiniz?\"",
    onEnter: [{ type: "reveal", location: "kul-sokagi", level: "discovered" }],
    choices: [
      {
        id: "sayfalar", label: "Sedef'in vakayiname sayfalarını Demir Ana'ya ver", requires: { flag: "sedef-sayfalar" }, once: true,
        text: "Demir Ana sayfaları ocağın ışığında okuyor. Okudukça yüzü sertleşiyor; son sayfada elleri titriyor. Sonra meydana dönüp bağırıyor: \"Herkes buraya!\" Yüzlerce mühürlü toplanıyor. Ona hepsini okuyor, sesli, ağır ağır.\n\nSonra büyük bir sessizlik. Ve sonra bir kadının sesi: \"Oğlumu törene ben gönderdim…\"\n\nO gece Kül Sokağı'nda kimse uyumuyor. Sabah Demir Ana kararını veriyor: \"Kardeşlik'ten kimse törene gitmeyecek. Ve şenlik gecesi biz de orada olacağız. Ama başka bir şey için.\"",
        effects: [{ type: "flag", flag: "kardeslik-uyarildi" }, { type: "flag", flag: "kardeslik-gelir" }, { type: "xp", amount: 75, reason: "Kardeşlik'i uyarmak" }, { type: "journal", category: "triumph", title: "Kardeşlik uyandı", content: "Sedef'in sayfalarını Demir Ana'ya verdim. Kardeşlik'ten kimse törene gitmeyecek. Şenlik gecesi onlar da orada olacak." }],
      },
      {
        id: "plaka", label: "\"Sıra 41\" plakasını göster", requires: { flag: "aritilmis-plaka" }, once: true,
        text: "Demir Ana plakayı eline alıyor ve bir süre hiç kıpırdamıyor. \"Bunu oğlumun cebine ben koydum,\" diyor çok alçak bir sesle. \"Törenden önce. Naip'in fenerini taşısın diye. Uğur getirsin diye.\" Plakayı yumruğunda sıkıyor. Kenarları avucunu kesiyor ve kan damlıyor, ama o fark etmiyor bile.",
        effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "demir-ana-oglu" }],
      },
      { id: "katil", label: "Kardeşlik'e katıl", requires: GRUPSUZ, goto: "kardeslik-katil" },
      { id: "don", label: "Yukarı, şehre çık", goto: "anzara" },
    ],
  },
  {
    id: "kardeslik-katil",
    title: "Demir Ananın Nişanı",
    location: "Kül Sokağı, ocak başı",
    place: "kul-sokagi",
    mood: "festive",
    lighting: "dim",
    timeOfDay: "night",
    text:
      "Demir Ana örsün üstünde senin için bir nişan dövüyor: yedi köşeli bir yıldız, ama ortası boş değil — ortasına minicik bir çekiç işliyor. \"Kardeşlik'te herkes bir şey yapar,\" diyor. \"Balıkçı balık tutar, ebe doğurtur, ben demir döverim. Sen ne yaparsın?\"\n\n" +
      "Cevabını beklemiyor. Nişanı kızgın hâliyle suya atıyor; buhar yükseliyor. Sonra boynuna takıyor.\n\n" +
      "\"Bir planım var,\" diyor. \"Naip'in hazinesi Saray'ın altında. Orada ne sakladığını görmek istiyorum. Ve sen, yeni kardeşim, o hazineye gireceksin.\"",
    onEnter: [{ type: "flag", flag: "grup-kardeslik" }, { type: "flag", flag: "kardeslik-gelir" }, { type: "flag", flag: "kardeslik-nisan" }, { type: "journal", category: "milestone", title: "Kül Kardeşliği", content: "Demir Ana'nın elinden Kardeşlik nişanını aldım. Görevim: Gümüş Saray'ın hazinesine girip Naip'in sakladığını bulmak." }],
    choices: [{ id: "tamam", label: "Planı dinle", goto: "anzara" }],
  },
  {
    id: "kardeslik-gorev",
    title: "Altı Kavanoz",
    location: "Gümüş Saray, hazine",
    place: "gumus-saray",
    mood: "tense",
    lighting: "dark",
    timeOfDay: "midnight",
    sound: "crypt",
    text:
      "Kardeşlik'in kanal haritasıyla Saray'ın altına giriyorsun: su kemerleri, sonra bir mahzen duvarı, sonra Demir Ana'nın dövdüğü maymuncukla açılan bir kapı.\n\n" +
      "Hazine altın değil.\n\n" +
      "Taş bir odada, altı kaide üstünde altı cam kavanoz. Her birinin içinde bir avuç kül — ama kül kıpırdıyor. Dönüyor. Fısıldıyor. Yaklaştıkça bileğindeki mühür yanıyor; kafandaki o yaşlı ses yeniden konuşuyor, bu kez neşeli: *Altı… Altı ve sen… Az kaldı…*\n\n" +
      "Kavanozların arasında yedinci bir kaide. Boş. Üstünde bir kalp biçimi oyulmuş.\n\n" +
      "Koridordan ayak sesleri.",
    choices: [
      {
        id: "kac", label: "Kavanozların yerini aklına kazı ve sessizce çık", hint: "Gizlilik",
        check: {
          kind: "check", skill: "stealth", dc: 13,
          success: { text: "Muhafızlar kapının önünden geçip gidiyor. Sen kanala, Kül Sokağı'na dönüyorsun. Demir Ana'ya anlattığında yüzü çöküyor. \"Yedinci kaide,\" diyor. \"Kalp.\" Nare'ye bakıyor ve hiçbir şey söylemiyor.", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "kavanozlar" }, { type: "flag", flag: "gorev-bitti" }, { type: "xp", amount: 75, reason: "Saray'ın hazinesi" }], goto: "anzara" },
          failure: { text: "Muhafızlardan biri kapıyı açıyor. Göz göze geliyorsunuz.", goto: "hazine-savas" },
        },
      },
      {
        id: "kir", label: "Bir kavanozu kır", once: true,
        text: "Kavanoz taşa çarpıp kırılıyor. Kül bir an havada asılı kalıyor — sonra bir yılan gibi süzülüp öteki kavanozlardan birinin camına yapışıyor, içinden geçiyor ve diğer külle birleşiyor. Kırmak işe yaramıyor. Kül kendi yolunu biliyor. Ve şimdi alarm çanları çalıyor.",
        effects: [{ type: "flag", flag: "kavanozlar" }, { type: "flag", flag: "naip-kanit" }],
        goto: "hazine-savas",
      },
    ],
  },
  {
    id: "hazine-savas",
    title: "Gümüş Pullar",
    location: "Gümüş Saray, hazine koridoru",
    place: "gumus-saray",
    mood: "combat",
    lighting: "dim",
    timeOfDay: "midnight",
    sound: "battle",
    text: "İki Gümüş Muhafız mızraklarını indirmiş, koridoru tutuyor. Arkalarında bir üçüncüsü çan ipine asılıyor.",
    onEnter: [{ type: "codex", ref: "monster:gumus-muhafiz", level: "heard" }],
    choices: [
      {
        id: "savas", label: "Koridoru yarıp geç",
        combat: {
          monsters: [{ key: "gumus-muhafiz", count: 2 }],
          victory: { text: "Kanala dalıyorsun. Arkanda alarm çanları, önünde karanlık su. Kül Sokağı'na ulaştığında Demir Ana anlattıklarını dinleyip başını sallıyor: \"Yedinci kaide. Kalp.\"", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "kavanozlar" }, { type: "flag", flag: "gorev-bitti" }], goto: "anzara" },
          flee: { text: "Kanala atlıyorsun. Mızraklar suya saplanıyor ama karanlık seni saklıyor.", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }], goto: "anzara" },
          defeat: { text: "Muhafızlar seni sürükleyerek kanala atıyor; akıntı seni Kül Sokağı'nın ızgarasına taşıyor. Kardeşler seni çıkarıyor. Gördüklerini anlatacak kadar yaşıyorsun.", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }], goto: "anzara" },
        },
      },
    ],
  },

  // ─────────────── Naip ve Gümüş Muhafızlar ───────────────
  {
    id: "gumus-saray",
    title: "Fenerlerin Babası",
    location: "Gümüş Saray, kabul salonu",
    place: "gumus-saray",
    mood: "calm",
    lighting: "bright",
    timeOfDay: "afternoon",
    sound: "city",
    text:
      "Kabul salonu bir bahçe gibi: havuzlar, portakal ağaçları, kafeslerde öten kuşlar. Ve salonun ortasında, taht yerine sade bir minderde, beyaz sakallı, gözleri şefkatle kırışmış yaşlı bir adam. Naip Oruç.\n\n" +
      "Ayağa kalkıyor. Sizi karşılamak için. Herkesi böyle karşıladığını söylüyorlar.\n\n" +
      "\"Kadırga'nın kayıp çocukları,\" diyor, sesi sıcak bir ekmek gibi. \"Ne kadar endişelendim, bilemezsiniz. Kaptan Ruşen… zavallı Ruşen.\" Nare'nin kolunu görünce yüzü acıyla buruşuyor. \"Ah, yavrum. Bu kadar ilerlemiş. Gel, otur. Şenlik gecesi bu ateşi söndüreceğim. Söz veriyorum.\"\n\n" +
      "Elini Nare'nin omzuna koyuyor. Bileğindeki mühür — kafandaki ses — bir an çılgınca kahkaha atıyor.",
    choices: [
      {
        id: "sezgi", label: "Naip'in gözlerine dikkatle bak", hint: "Sezgi", once: true,
        check: {
          kind: "check", skill: "insight", dc: 15,
          success: { text: "Gülümsüyor. Gözleri de gülümsüyor. Ama gözbebeklerinin derinliğinde, tam ortada, bir an — sönmüş bir ocağın dibinde kalan son kor gibi — kızıl bir şey kıpırdıyor. Ve sana bakan şeyin yaşı yetmiş değil. Üç yüz.", effects: [{ type: "flag", flag: "naip-suphe" }] },
          failure: { text: "Yaşlı, yorgun, iyi bir adam. Ellerindeki lekeler, yüzündeki kırışıklar. Belki herkes yanılıyordur. Belki sen de." },
        },
      },
      {
        id: "sor", label: "\"Arınanlar nerede? Kül Bahçesi'nde ne var?\"", once: true,
        text: "Oruç'un gülümsemesi hiç kıpırdamıyor. \"Dinlenme bahçesi. Arınmak yorucudur, evladım. Mühür bir ömür taşınmış bir yüktür; bırakınca insan bir süre… hafifler.\" Sonra Nare'ye dönüyor: \"Sen de dinleneceksin. Hem de çok güzel bir yerde.\"\n\nNare'nin eli senin elini buluyor. Soğuk.",
        effects: [{ type: "flag", flag: "naip-suphe" }],
      },
      {
        id: "simin", label: "\"Simin adında bir kız tanıyor musun?\"", requires: { flag: "kuzgun-itiraf" }, once: true,
        text: "\"Simin mi?\" Oruç'un kaşları kalkıyor, sonra yüzü aydınlanıyor. \"Ah, çamaşırhanedeki küçük kuş. Misafirimiz. Ağabeyi ona çok iyi bakacağına söz verdi.\" Kuzgun'a bakıyor. Kuzgun gözünü kırpmıyor. \"Şenlik gecesi kavuşacaklar. Söz.\"",
      },
      { id: "katil", label: "Naip'in teklifini kabul et ve Gümüş Muhafız'a katıl", requires: GRUPSUZ, goto: "naip-katil" },
      { id: "don", label: "Saygıyla eğil ve saraydan çık", goto: "anzara" },
    ],
  },
  {
    id: "naip-katil",
    title: "Fener Şövalyesi",
    location: "Gümüş Saray",
    place: "gumus-saray",
    mood: "festive",
    lighting: "bright",
    timeOfDay: "dusk",
    text:
      "Oruç sana kendi elleriyle gümüş bir pelerin giydiriyor. \"Fener Şövalyesi,\" diyor. \"Mühürlülerin mühürlü koruyucusu. Halk seni görünce umut edecek.\" Bir kese altın, bir zırh, bir oda.\n\n" +
      "Elvan bir şey söylemiyor. Kuzgun bir şey söylemiyor. Nare yalnızca sana bakıyor.\n\n" +
      "\"İlk görevin yarın gece,\" diyor Oruç. \"Şehrin altında, kanallarda, bir isyancı yuvası var. Demirci bir kadın, mühürlülere arınmanın bir yalan olduğunu söylüyor. Onları korkutuyor. Tören gecesi bir kargaşa planlıyorlar.\" Elini omzuna koyuyor; sıcak. Çok sıcak. \"Onları getir. Canlı. Onlar da arınacak.\"",
    onEnter: [{ type: "flag", flag: "grup-naip" }, { type: "gold", amount: 50 }, { type: "item", key: "chain-shirt", qty: 1 }, { type: "journal", category: "milestone", title: "Fener Şövalyesi", content: "Naip Oruç'un elinden gümüş pelerini giydim. İlk görevim: Kül Sokağı'ndaki isyancıları canlı getirmek." }],
    choices: [{ id: "tamam", label: "Başını eğ", goto: "anzara" }],
  },
  {
    id: "naip-gorev",
    title: "Baskın",
    location: "Kül Sokağı",
    place: "kul-sokagi",
    mood: "tense",
    lighting: "dim",
    timeOfDay: "night",
    sound: "crypt",
    text:
      "Altı Gümüş Muhafız'la Kül Sokağı'na iniyorsun. Meydan boş. Ocak sönmüş. Sadece örsün başında, kolları kavuşmuş, Demir Ana duruyor.\n\n" +
      "\"Geleceğini biliyordum,\" diyor. \"Herkesi gönderdim. Beni al. Ama önce şuna bak.\"\n\n" +
      "Örsün üstüne bir şey koyuyor: Naip'in fener mührünü taşıyan teneke bir plaka. *\"Arındı. Kül Bahçesi, sıra 41.\"* \"Oğlum,\" diyor. \"Geçen yılın şenliği. Kül Bahçesi'ne git ve sıra 41'e bak. Orada bir oğlan yok. Orada bir avuç kül var.\"",
    choices: [
      {
        id: "tutukla", label: "\"Emir emirdir.\" Demir Ana'yı tutukla.",
        text: "Muhafızlar Demir Ana'yı zincire vuruyor. Direnmiyor. Yanından geçerken sana yalnızca bir şey söylüyor: \"Senin de bir sıran var, Fener Şövalyesi.\" O gece Nare odana gelmiyor. Elvan da. Kuzgun ise kapının eşiğinde duruyor: \"Ne yaptığını biliyor musun?\" Cevap veremiyorsun.",
        effects: [{ type: "flag", flag: "demir-ana-tutsak" }, { type: "flag", flag: "gorev-bitti" }, { type: "flag", flag: "naip-sadik" }, { type: "flag", flag: "elvan-soguk" }],
        goto: "anzara",
      },
      {
        id: "dinle", label: "Plakaya bak. Sonra muhafızlara dön: \"Burada kimse yok. Gidiyoruz.\"", hint: "Aldatma",
        check: {
          kind: "check", skill: "deception", dc: 12,
          success: { text: "Muhafızlar omuz silkip merdivene yöneliyor. Demir Ana ocağın arkasındaki gölgeye kayıyor. Gitmeden önce fısıldıyor: \"Şenlik gecesi, Kardeşlik orada olacak. Senin tarafında. Eğer bir tarafın varsa.\"", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }, { type: "flag", flag: "kardeslik-gelir" }, { type: "flag", flag: "cift-ajan" }, { type: "xp", amount: 75, reason: "Demir Ana'yı korumak" }], goto: "anzara" },
          failure: { text: "Muhafız çavuşu sana kuşkuyla bakıyor; ama Demir Ana çoktan gölgelere karışmış. Çavuş raporuna \"yuva boştu\" yazıyor — ve senin adını da. Naip seni izletmeye başlayacak.", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }, { type: "flag", flag: "naip-izliyor" }], goto: "anzara" },
        },
      },
      {
        id: "don", label: "Pelerini çıkar ve muhafızların karşısına geç",
        combat: {
          monsters: [{ key: "gumus-muhafiz", count: 2 }],
          victory: { text: "Muhafızların ikisi yerde, ötekiler kaçmış. Demir Ana çekicini omzuna alıyor. \"Taraf değiştirmek için iyi bir gece,\" diyor. \"Şenlik gecesi Kardeşlik senin yanında.\"", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }, { type: "flag", flag: "kardeslik-gelir" }, { type: "flag", flag: "naip-hain" }], goto: "anzara" },
          flee: { text: "Demir Ana'yı kolundan tutup karanlık bir tünele dalıyorsun.", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }, { type: "flag", flag: "naip-hain" }], goto: "anzara" },
          defeat: { text: "Yere yığılıyorsun. Kardeşler seni ve Demir Ana'yı tünellerden çıkarıyor. Pelerin geride, çamurda kalıyor.", effects: [{ type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "gorev-bitti" }, { type: "flag", flag: "naip-hain" }, { type: "flag", flag: "kardeslik-gelir" }], goto: "anzara" },
        },
      },
    ],
  },

  // ─────────────── Şehrin diğer yüzleri ───────────────
  {
    id: "iskele",
    title: "Deniz",
    location: "Fener İskelesi",
    place: "fener-iskelesi",
    mood: "calm",
    lighting: "bright",
    timeOfDay: "dusk",
    weather: "wind",
    sound: "harbor",
    illustration: "kul-fener",
    text:
      "İskelenin ucuna yürüyorsunuz. Martılar. Tuz. Ufka kadar uzanan, akşam güneşinde altın ve mor bir su.\n\n" +
      "Nare durmuyor. Yürüyor. İskelenin son tahtasına kadar yürüyor ve ayakkabılarını çıkarıp ayaklarını suya sarkıtıyor. Bir şey söylemiyor. Uzun süre hiçbir şey söylemiyor.\n\n" +
      "Sonra omuzları sarsılmaya başlıyor. Ağlıyor — ama gülüyor da. İkisi birden.\n\n" +
      "\"Bu kadar büyük olduğunu bilmiyordum,\" diyor. \"Nine anlatırdı ama… bu kadar büyük olduğunu bilmiyordum.\"",
    onEnter: [{ type: "flag", flag: "nare-deniz" }, { type: "reveal", location: "fener-iskelesi", level: "discovered" }],
    choices: [
      {
        id: "yanina", label: "Yanına otur ve ayaklarını sen de suya sok", once: true,
        text: "Yanına oturuyorsun. Su soğuk. Nare başını omzuna yaslıyor. \"Bir şey söyleyeyim mi?\" diyor. \"Bu gece ölsem, fark etmez. Gördüm. Artık gördüm.\" Ona ölmeyeceğini söylemek istiyorsun. Söylemiyorsun. Çünkü yalan olabilir ve bu ana yalan yakışmaz.\n\nBir süre sonra kolundaki közden damarlara bakıp gülümsüyor: \"Bak. Su değince sönüyorlar. Biraz.\"",
        effects: [{ type: "flag", flag: "nare-bag-4" }, { type: "heal", dice: "1d8", reason: "Denizin serinliği" }, { type: "journal", category: "growth", title: "Nare denizi gördü", content: "Fener İskelesi'nde Nare hayatında ilk kez denizi gördü. 'Bu gece ölsem fark etmez. Gördüm.'" }],
      },
      {
        id: "fener", label: "İskeledeki yaşlı adamdan bir kâğıt fener al (1 altın)", requires: { minGold: 1 }, once: true,
        text: "Yaşlı fenerci size bir kâğıt fener ve bir fırça veriyor. \"Şenlik gecesi suya bırakın,\" diyor. \"Üstüne dileğinizi yazın.\" Nare fırçayı alıp bir şey yazıyor ve sana göstermiyor. Feneri göğsüne bastırıyor.",
        effects: [{ type: "gold", amount: -1 }, { type: "flag", flag: "fener-dilek" }],
      },
      { id: "don", label: "Güneş batınca şehre dön", goto: "anzara" },
    ],
  },
  {
    id: "simin",
    title: "Çamaşırhane",
    location: "Gümüş Saray, çamaşırhane",
    place: "gumus-saray",
    mood: "tense",
    lighting: "dim",
    timeOfDay: "night",
    sound: "city",
    text:
      "Saray'ın çamaşırhanesi ırmak kıyısında, buharla dolu bir taş salon. Kazanlar, yıkama tahtaları, ip ip asılı gümüş pelerinler. Kuzgun'un planı: çamaşırcı kılığına girip kirli sepetlerle içeri gir, Simin'i sepetle çıkar.\n\n" +
      "Buharın içinde onu görüyorsun: on dört yaşında, Kuzgun'un gözleri, Kuzgun'un inatçı çenesi. Kollarına kadar köpük. Bileğinde mühür. Bir muhafız kapıda, bir başkası avluda.\n\n" +
      "Kuzgun'un nefesi kesiliyor. \"Simin,\" diye fısıldıyor. Kız başını kaldırıyor.",
    choices: [
      {
        id: "kilik", label: "Çamaşırcı kılığıyla muhafızı oyala, Kuzgun kızı alsın", hint: "Aldatma",
        check: {
          kind: "check", skill: "deception", dc: 13,
          success: {
            text: "Muhafıza Naip'in pelerinlerinden birinin kanla lekelendiğini, hemen bakması gerektiğini söylüyorsun. Adam sepetin başına eğildiği anda Kuzgun ile Simin buharın içinde kayboluyor. Saray'ın dışında, köprünün altında, Kuzgun kız kardeşine sarılıyor ve bir çocuk gibi ağlıyor. Sonra sana dönüyor. Hiçbir şey söylemiyor. Söylemesine gerek yok.",
            effects: [{ type: "flag", flag: "simin-kurtarildi" }, { type: "flag", flag: "kuzgun-bag-4" }, { type: "flag", flag: "kuzgun-sadik" }, { type: "xp", amount: 100, reason: "Simin'i kurtarmak" }, { type: "journal", category: "triumph", title: "Simin", content: "Kuzgun'la birlikte kız kardeşi Simin'i Gümüş Saray'ın çamaşırhanesinden kaçırdık. Naip'in Kuzgun üzerindeki zinciri koptu." }],
            goto: "anzara",
          },
          failure: { text: "Muhafız yüzüne uzun uzun bakıyor. \"Seni daha önce görmedim.\" Mızrağını indiriyor ve bağırıyor.", goto: "simin-savas" },
        },
      },
      { id: "zorla", label: "Muhafızları sessizce etkisiz hale getir", goto: "simin-savas" },
    ],
  },
  {
    id: "simin-savas",
    title: "Buharın İçinde",
    location: "Gümüş Saray, çamaşırhane",
    place: "gumus-saray",
    mood: "combat",
    lighting: "dim",
    timeOfDay: "night",
    sound: "battle",
    text: "Buharın içinden bir Gümüş Muhafız çıkıyor. Kuzgun Simin'i bir kazanın arkasına itiyor ve bir yıkama tahtasını kalkan gibi kaldırıyor.",
    choices: [
      {
        id: "savas", label: "Muhafızla dövüş",
        combat: {
          monsters: [{ key: "gumus-muhafiz", count: 1 }],
          victory: { text: "Muhafız ıslak taşa yığılıyor. Kuzgun Simin'i omzuna alıyor ve üçünüz ırmağa açılan su kapağından kayıp gidiyorsunuz. Köprünün altında Kuzgun kız kardeşini bırakmadan sana bakıyor. \"Borçluyum,\" diyor. \"Ömrüm boyunca.\"", effects: [{ type: "flag", flag: "simin-kurtarildi" }, { type: "flag", flag: "kuzgun-bag-4" }, { type: "flag", flag: "kuzgun-sadik" }, { type: "xp", amount: 75, reason: "Simin'i kurtarmak" }], goto: "anzara" },
          flee: { text: "Su kapağından ırmağa atlıyorsunuz — Simin'siz. Kuzgun'u sürükleyerek çıkarıyorsun. Bir saat boyunca seninle konuşmuyor.", goto: "anzara" },
          defeat: { text: "Taşa yığılıyorsun. Kuzgun seni ve Simin'i su kapağından sürükleyerek çıkarıyor. Kanıyorsun — ama kız kurtuldu.", effects: [{ type: "flag", flag: "simin-kurtarildi" }, { type: "flag", flag: "kuzgun-bag-4" }, { type: "flag", flag: "kuzgun-sadik" }], goto: "anzara" },
        },
      },
    ],
  },
  {
    id: "tarhan-bahce",
    title: "Sıra Sıra",
    location: "Kül Bahçesi",
    place: "kul-bahcesi",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    sound: "forest-night",
    text:
      "Tarhan seni mutfak kapısından alıp sarayın arkasına, yüksek duvarlı bir bahçeye götürüyor. Kapıyı kendi anahtarıyla açıyor. Fenerini kaldırıyor.\n\n" +
      "Bahçede çiçek yok. Sıra sıra taş kaideler, her birinin üstünde bir avuç gri kül. Her kaidede bir teneke plaka. Yüzlerce. Belki binlerce. Rüzgâr esince kül kıpırdıyor — ve fısıldıyor. Her yığın kendi adını fısıldıyor.\n\n" +
      "\"Dört yıldır bu plakaları ben dağıtıyorum,\" diyor Tarhan. Sesi taş gibi. \"Dört yıldır 'dinleniyorlar' dedim. Kendi kardeşimin cesedini kadırgada bıraktım. Şimdi bunları görüyorum.\"\n\n" +
      "Kılıcını çekip toprağa saplıyor. \"Şenlik gecesi terasta yüz muhafız olacak. Yarısı benim adamlarım. Sana söz veriyorum: o gece emir verdiğimde, yanlış yöne bakacaklar.\"",
    onEnter: [{ type: "flag", flag: "bahce-goruldu" }, { type: "flag", flag: "naip-kanit" }, { type: "flag", flag: "tarhan-dost" }, { type: "reveal", location: "kul-bahcesi", level: "discovered" }, { type: "journal", category: "discovery", title: "Kül Bahçesi", content: "Tarhan beni Kül Bahçesi'ne götürdü: sıra sıra taş kaideler, her birinde fısıldayan bir avuç kül. 'Arınanlar' burada. Tarhan şenlik gecesi muhafızlarının yarısını bizim tarafa çevirecek." }],
    choices: [{ id: "don", label: "Sessizce bahçeden çık", goto: "anzara" }],
  },
  {
    id: "bahce-yalniz",
    title: "Duvarın Ardı",
    location: "Kül Bahçesi",
    place: "kul-bahcesi",
    mood: "eerie",
    lighting: "dark",
    timeOfDay: "midnight",
    text:
      "Hiçbir gruba, hiçbir efendiye ait değilsin. Bu yüzden kimse sana kapı açmıyor; kapıları sen açacaksın.\n\n" +
      "Kül Bahçesi'nin duvarı yüksek, üstü cam kırıklarıyla dolu. Ama duvarın dibinde bir ırmak kapağı var ve Kuzgun'un sana öğrettiği bir iki numara.",
    choices: [
      {
        id: "tirman", label: "Duvara tırman", hint: "Atletizm",
        check: {
          kind: "check", skill: "athletics", dc: 13,
          success: { text: "Duvarın tepesinden bahçeye bakıyorsun: sıra sıra taş kaideler, her birinin üstünde bir avuç kül ve bir plaka. Rüzgâr esince kül fısıldıyor. Yüzlerce ad. Bir kaidenin plakasını söküp cebine koyuyorsun: *\"Arındı. Sıra 212.\"*", effects: [{ type: "flag", flag: "bahce-goruldu" }, { type: "flag", flag: "naip-kanit" }, { type: "reveal", location: "kul-bahcesi", level: "discovered" }, { type: "xp", amount: 50, reason: "Kül Bahçesi" }], goto: "anzara" },
          failure: { text: "Cam kırıkları avuçlarını kesiyor ama tepeye ulaşıyorsun. Gördüğün şey seni neredeyse aşağı düşürüyor: sıra sıra kül, sıra sıra plaka.", effects: [{ type: "damage", dice: "1d4", damageType: "slashing", reason: "Cam kırıkları" }, { type: "flag", flag: "bahce-goruldu" }, { type: "flag", flag: "naip-kanit" }, { type: "reveal", location: "kul-bahcesi", level: "discovered" }], goto: "anzara" },
        },
      },
      { id: "don", label: "Vazgeç ve geri dön", goto: "anzara" },
    ],
  },

  // ─────────────── Fener Şenliği ───────────────
  {
    id: "senlik",
    title: "Bin Fener",
    location: "Anzara, Fener Şenliği",
    place: "anzara",
    mood: "festive",
    lighting: "dim",
    timeOfDay: "dusk",
    weather: "clear",
    sound: "city",
    illustration: "kul-fener",
    text:
      "Güneş batarken Anzara yanıyor — ama ateşle değil, ışıkla. Bin fener aynı anda yakılıyor: köprülerde, kubbelerde, kayıklarda, çocukların ellerinde. Irmak bir ışık nehrine dönüşüyor. Davullar, zurnalar, dans eden kalabalıklar. Havada şerbet ve kızarmış kestane kokusu.\n\n" +
      "Ve ırmağın ortasında, adanın üstünde, Gümüş Saray'ın terası beyaz ışıkla aydınlatılmış. Terasın merdivenlerinde bileği bezli insanlardan bir kuyruk. Yüzlercesi. Umutlu, gülümseyen, ellerinde fenerler.\n\n" +
      "Nare elindeki kâğıt fenere bakıyor. Elvan kılıcının kabzasındaki kurdeleye. Kuzgun hiçbir şeye bakmıyor.",
    triggers: [
      {
        id: "kule", requires: { flag: "nare-kule" },
        text: "Ama Nare yanında değil. Şafak Kulesi'nin hücresinden kaçırıldığı geceden beri onu görmedin. Ve terasın kenarında, gümüş zincirler içinde, beyaz bir elbise giydirilmiş ince bir kız duruyor.",
        effects: [{ type: "flag", flag: "nare-alindi" }],
      },
      {
        id: "ihanet", requires: { noneFlags: ["kuzgun-sadik", "kuzgun-gitti", "simin-kurtarildi", "nare-kule"] },
        goto: "ihanet",
      },
    ],
    choices: [
      {
        id: "fener", label: "Önce Nare'yle iskeleye in ve fenerini suya bırak", requires: { flag: "fener-dilek", noneFlags: ["nare-kule"] }, once: true,
        text: "Kalabalığın arasından iskeleye iniyorsunuz. Nare kâğıt fenerin içindeki mumu yakıyor ve suya bırakıyor. Fener yüzlerce başka fenerin arasına karışıp denize doğru süzülüyor. Üstünde, onun eğri harfleriyle, şimdi okuyabiliyorsun: *\"Hepimiz yaşayalım.\"*\n\n\"Hepimiz,\" diyor Nare. \"Yalnız ben değil. Sen, Elvan, Kuzgun, Ece, Simin… Hepimiz.\"",
        effects: [{ type: "flag", flag: "dilek-hepimiz" }, { type: "flag", flag: "nare-bag-4" }],
      },
      {
        id: "elvan-son", label: "Elvan'a terasa çıkmadan önce bir şey söyle", requires: { flag: "elvan-katildi" }, once: true,
        text: "\"Ne olursa olsun,\" diyorsun, \"bu geceden sonra yeminin sana ait.\" Elvan bir an sana bakıyor, sonra miğferini takıyor. \"Bu gece,\" diyor, \"Taylan'ın şövalyesiyim. Tarikat'ın değil.\"",
        effects: [{ type: "flag", flag: "elvan-bag-4" }],
      },
      { id: "teras", label: "Terasa, Arınma Töreni'ne yürü", goto: "toren" },
    ],
  },
  {
    id: "ihanet",
    title: "Şerbet",
    location: "Anzara, Fener Şenliği",
    place: "anzara",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "night",
    sound: "city",
    text:
      "Kuzgun elinde iki kadeh şerbetle geliyor. \"Şenliğe,\" diyor gülümseyerek. \"Ne olursa olsun.\" Kadehleri tokuşturuyorsunuz.\n\n" +
      "Şerbet tatlı. Çok tatlı. Bir an sonra dünya sallanmaya başlıyor; fenerler uzayıp çizgiye dönüşüyor, davul sesleri suyun altından geliyor gibi.\n\n" +
      "Dizlerinin üstüne çöküyorsun. Son gördüğün şey: Kuzgun Nare'yi kolundan tutmuş, kalabalığın arasından terasa doğru götürüyor. Nare dönüp sana bakıyor. Kuzgun dönüp bakmıyor.\n\n" +
      "Kafanın içindeki ses kıkırdıyor: *Yürek… Geliyor…*",
    onEnter: [{ type: "flag", flag: "kuzgun-ihanet" }, { type: "flag", flag: "nare-alindi" }, { type: "journal", category: "failure", title: "Kuzgun'un ihaneti", content: "Fener Şenliği gecesi Kuzgun şerbetime uyku otu kattı ve Nare'yi Naip'in terasına götürdü. Kız kardeşi Simin'in karşılığında." }],
    choices: [
      {
        id: "uyan", label: "Uyanmak için kendini zorla", hint: "Dayanıklılık kurtarması",
        check: {
          kind: "save", ability: "con", dc: 12,
          success: { text: "Dilini ısırıyorsun; acı seni bir an kendine getiriyor. Sendeleyerek kalkıyorsun. Elvan seni omzundan tutmuş. \"Terasa!\" diyorsun. \"Nare'yi terasa götürdü!\"", goto: "toren" },
          failure: { text: "Karanlık. Sonra Elvan'ın sesi, yüzüne çarpan soğuk su. Ne kadar süre geçti? Terastan bir uğultu yükseliyor — tören başlamış.", effects: [{ type: "flag", flag: "toren-gec" }], goto: "toren" },
        },
      },
    ],
  },
  {
    id: "toren",
    title: "Arınma",
    location: "Gümüş Saray, teras",
    place: "gumus-saray",
    mood: "tense",
    lighting: "bright",
    timeOfDay: "night",
    weather: "clear",
    sound: "city",
    illustration: "kul-toren",
    text:
      "Teras beyaz ışıkla yıkanıyor. Aşağıda, ırmağın iki yakasında on bin kişi. Terasın ortasında, gümüş bir kürsünün önünde, beyaz giysiler içinde Naip Oruç. Ellerini açıyor ve kalabalık susuyor.\n\n" +
      "\"Çocuklarım,\" diyor. Sesi her köprüye, her kayığa ulaşıyor. \"Bu gece bir kez daha laneti söndüreceğiz.\"\n\n" +
      "Kuyruğun başındaki ilk mühürlü öne çıkıyor: bir dokumacı, otuzlarında, kollarında közden damarlar. Naip onun bileğini avucuna alıyor. Bir şey mırıldanıyor. Mühür parlıyor — sonra sönüyor.\n\n" +
      "Kalabalık alkışlarla patlıyor. Dokumacı ağlıyor, Naip'in elini öpüyor, iki muhafız onu nazikçe merdivenlerden aşağı, sarayın arka kapısına götürüyor.\n\n" +
      "Ama sen gördün. Naip'in avucundan, dokumacının bileğinden kopup göğe süzülen o ince kül şeridini. Ve dokumacının merdivende, bir an, sendeleyip adını unutmuş gibi baktığını.",
    triggers: [
      {
        id: "nare-sahnede", requires: { flag: "nare-alindi" },
        text: "Ve Nare. Nare terasın kenarında, iki muhafızın arasında. Bileklerinde gümüş zincir. Kuzgun bir adım geride duruyor; yanında on dört yaşında bir kız — Simin. Kuzgun kız kardeşine sarılmış ama gözleri Nare'de.",
      },
    ],
    choices: [
      {
        id: "ifsa", label: "Kalabalığa haykır: \"Arınma bir yalan! Kül Bahçesi'ni görün!\"", requires: { flag: "naip-kanit" }, hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 13,
          success: {
            text: "Sesin terastan ırmağa yayılıyor. Kanıtlarını haykırıyorsun: defter, kavanozlar, sıra sıra kül, oğlunun plakasını tutan bir anne. Kalabalık önce susuyor. Sonra aşağıdan, bir köprüden, bir ses: \"Oğlum Kül Bahçesi'nde! Sıra 41!\" Demir Ana. Ardından bir başka ses, bir başkası.\n\nVe Naip gülümsüyor.\n\nGülümsemesi yüzünden aşağı akıyor — gerçekten akıyor, mum gibi, yüzünün derisi çatlayıp dökülüyor ve altından kor gibi yanan, gözleri iki sönmez ocak olan bir yüz çıkıyor.",
            effects: [{ type: "flag", flag: "halk-uyandi" }, { type: "xp", amount: 100, reason: "Yalanın ifşası" }],
            goto: "gercek-yuz",
          },
          failure: { text: "Kalabalık seni yuhalıyor. Biri bir meyve fırlatıyor. Naip ellerini kaldırıyor: \"Bırakın onu. Korku insanlara bunu yapar.\" Sonra muhafızlarına dönüyor: \"Yüreği getirin.\"", goto: "gercek-yuz" },
        },
      },
      {
        id: "saldir", label: "Kılıcını çek ve kürsüye koş",
        text: "Muhafızların arasından yararak kürsüye koşuyorsun. Naip dönüp sana bakıyor ve — gülümsüyor.",
        goto: "gercek-yuz",
      },
      {
        id: "emir", label: "Fener Şövalyesi olarak yerinde dur ve emri bekle", requires: { flag: "grup-naip", noneFlags: ["naip-hain", "cift-ajan"] },
        text: "Naip sana bakıyor ve başıyla hafifçe selam veriyor. \"Fener Şövalyem,\" diyor kalabalığa. \"Yüreği getirsin.\"",
        goto: "karanlik-secim",
      },
      {
        id: "bekle", label: "Bekle ve izle",
        text: "Naip'in gözleri on bin kişinin arasında, şaşmaz bir kesinlikle, Nare'yi buluyor. \"Yürek,\" diyor şefkatle. \"Gel, yavrum. Sıra sende.\" İki muhafız kalabalığı yarıp Nare'yi kollarından tutuyor.",
        effects: [{ type: "flag", flag: "nare-alindi" }],
        goto: "gercek-yuz",
      },
    ],
  },
  {
    id: "karanlik-secim",
    title: "Fener Şövalyesinin Emri",
    location: "Gümüş Saray, teras",
    place: "gumus-saray",
    mood: "dangerous",
    lighting: "bright",
    timeOfDay: "night",
    text:
      "Bütün şehir sana bakıyor. Naip, kürsünün başında, sana elini uzatmış. Nare iki muhafızın arasında. Elvan'ın gözleri senin gözlerinde. Kuzgun'unkiler yerde.\n\n" +
      "\"Getir onu,\" diyor Naip yumuşakça. \"Yürek arınsın. Sen de benim yanımda yükselirsin. Bir zamanlar yedi şehir vardı, Fener Şövalyem. Yeniden olacak. Ve her birinin bir valisi.\"\n\n" +
      "Kafandaki ses artık fısıldamıyor. Konuşuyor. Ve sesi Naip'in sesi.",
    choices: [
      {
        id: "getir", label: "Nare'yi kolundan tut ve Naip'e götür",
        text: "Nare direnmiyor. Bu, direnmesinden daha kötü. Sadece sana bakıyor — deniz kıyısında, ayakları suda, ağlayıp gülerken baktığı gibi. Naip onun bileğini avucuna alıyor.",
        effects: [{ type: "flag", flag: "nare-teslim" }],
        goto: "son-kul-hizmetkari",
      },
      {
        id: "don", label: "Gümüş pelerini çıkarıp terasın taşına at",
        text: "Pelerin taşa düşüyor. Kalabalıktan bir uğultu. Naip'in gülümsemesi bir an donuyor — sonra yüzünden aşağı akmaya başlıyor.",
        effects: [{ type: "flag", flag: "naip-hain" }],
        goto: "gercek-yuz",
      },
    ],
  },
  {
    id: "gercek-yuz",
    title: "Kül Kral",
    location: "Gümüş Saray, teras",
    place: "gumus-saray",
    mood: "combat",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "wind",
    sound: "battle",
    illustration: "kul-toren",
    text:
      "Fenerler bir anda sönüyor. Bütün şehirde. Bin fener, aynı nefeste.\n\n" +
      "Karanlıkta Naip Oruç'un bedeni büyüyor. Beyaz giysileri tutuşuyor ve küle dönüyor; altından kemik değil, kor çıkıyor. Omuzları genişliyor, başı göğe kalkıyor ve başının üstünde, havada, altı kül şeridi dönerek birbirine dolanıyor: yarım bir taç.\n\n" +
      "\"Oruç,\" diyor varlık, kendi sesiyle — üç yüz yıllık, çatlak, yanık bir sesle. \"İyi bir adamdı. Bir yıl önce kendi mührünü 'arındırmaya' kalktı. Ben de içeri girdim. O zamandan beri onun gülümsemesini giyiyorum. Halk o gülümsemeyi çok sevdi.\"\n\n" +
      "Közden gözler Nare'yi buluyor. \"Ve sen, küçük yürek. Üç yüz yıldır kalbimi taşıdın. Artık geri istiyorum.\"\n\n" +
      "Kül Kral Vahrâm, terasın ortasında, bütün şehrin önünde dikiliyor. Muhafızlar silahlarını kime doğrultacaklarını bilmiyor.",
    onEnter: [
      { type: "flag", flag: "vahram-gorundu" },
      { type: "codex", ref: "monster:vahram", level: "heard" },
      { type: "journal", category: "discovery", title: "Naip'in gerçek yüzü", content: "Naip Oruç bir yıl önce kendi mührünü söktü ve Kül Kral Vahrâm onun bedenine girdi. Bütün 'arınmalar' kralın parçalarını toplamak içindi. Şimdi altı soyun külü bir taç gibi başının üstünde dönüyor; eksik olan yalnızca Yürek: Nare." },
    ],
    triggers: [
      {
        id: "tarhan", requires: { flag: "tarhan-dost" },
        text: "Terasın öbür ucundan Kaptan Tarhan'ın sesi gürlüyor: \"Gümüş Muhafız! Kılıçlar KRALA!\" Muhafızların yarısı dönüyor. Mızraklar Vahrâm'ın kül şövalyelerine doğrultuluyor.",
      },
      {
        id: "kardeslik", requires: { flag: "kardeslik-gelir" },
        text: "Aşağıdan, köprülerin altından, yüzlerce el feneri birden yanıyor: Kül Kardeşliği. Demir Ana çekicini kaldırmış, merdivenlerden yukarı koşuyor.",
      },
      {
        id: "tarikat", requires: { flag: "tarikat-muttefik" },
        text: "Şafak Kulesi'nin çanları çalıyor. Beyaz zırhlı şövalyeler köprüleri tutmuş; kalkanlarında yükselen güneş, sönmüş fenerlerin yerine yanıyor.",
      },
      {
        id: "kuzgun-don", requires: { flag: "kuzgun-ihanet" },
        text: "Kuzgun'un yüzü bembeyaz. Simin'i kolundan tutmuş, Vahrâm'a bakıyor — sonra Nare'ye, sonra sana. \"Ben… bilmiyordum,\" diyor. \"Bir kralı… bilmiyordum.\"",
      },
    ],
    choices: [
      {
        id: "muttefik", label: "Müttefiklerinle birlikte Vahrâm'ın muhafızlarına saldır", requires: { anyFlags: ["tarhan-dost", "kardeslik-gelir", "tarikat-muttefik"] },
        combat: {
          monsters: [{ key: "kullenmis", count: 1 }, { key: "gumus-muhafiz", count: 1 }],
          victory: { text: "Önündeki muhafızlar düşüyor. Terasın her yerinde savaş. Vahrâm'a ulaşmak üzeresin—", goto: "nare-alinir" },
          flee: { text: "Kalabalığın içine çekiliyorsun—", goto: "nare-alinir" },
          defeat: { text: "Yere yığılıyorsun. Elvan seni sürükleyerek bir sütunun arkasına çekiyor—", goto: "nare-alinir" },
        },
      },
      {
        id: "yalniz", label: "Vahrâm'a doğru koş, aradaki herkesi yar",
        combat: {
          monsters: [{ key: "kullenmis", count: 2 }, { key: "gumus-muhafiz", count: 1 }],
          victory: { text: "Son muhafız da düşüyor. Önünde yalnızca Vahrâm var—", goto: "nare-alinir" },
          flee: { text: "Sayıları çok fazla. Geri çekiliyorsun—", goto: "nare-alinir" },
          defeat: { text: "Darbeler üst üste iniyor. Taşa yığılırken Vahrâm'ın kahkahasını duyuyorsun—", goto: "nare-alinir" },
        },
      },
    ],
  },
  {
    id: "nare-alinir",
    title: "Kül Kapısı",
    location: "Gümüş Saray, teras",
    place: "gumus-saray",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "wind",
    text:
      "Vahrâm Nare'yi tek eliyle havaya kaldırıyor. Nare çığlık atmıyor. Bileğindeki mühür beyaz bir ışıkla yanıyor ve bir an — bir anlığına — Vahrâm'ın eli yanıp geri çekiliyor. Kral şaşkın. Sonra öfkeli.\n\n" +
      "\"Burada değil,\" diyor. \"Taç, tahtında giyilir.\"\n\n" +
      "Arkasında, havada, külden bir kapı açılıyor. Ardında bir fırtına, kara bazalt kuleler, uçurumlar. Vahrâm Nare'yi kucaklayıp kapıdan geçiyor. Kapı kapanmadan önce Nare'nin sesi geliyor, sana:\n\n" +
      "\"Hepimiz! Hepimiz yaşayalım, unutma!\"\n\n" +
      "Kapı kapanıyor. Fenerler yeniden yanmıyor. Anzara karanlıkta.",
    onEnter: [{ type: "flag", flag: "nare-kacirildi" }, { type: "reveal", location: "kul-kalesi", level: "known" }],
    choices: [{ id: "devam", label: "Kılıcını yerden al", goto: "toren-sonrasi" }],
  },
];
