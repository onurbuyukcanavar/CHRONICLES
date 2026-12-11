// Kül Tacı — Birinci Perde: "Kara Kadırga". Enkazda uyanış, yoldaşlarla tanışma, Sazköy ve Elvan.
import type { Scene } from "@/engine/gamebook";

export const PERDE_1: Scene[] = [
  {
    id: "uyanis",
    title: "Kara Su",
    location: "Kara Kadırga'nın ambarı",
    place: "kara-kadirga",
    mood: "dangerous",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "fog",
    temperature: "cold",
    visibility: "poor",
    sound: "storm",
    illustration: "kul-kadirga",
    text:
      "Önce su geliyor. Buz gibi, tuz ve pas kokan bir su; dizlerine, sonra beline tırmanıyor.\n\n" +
      "Gözlerini açtığında dünya yan yatmış. Tavan dediğin şey bir duvar, duvar dediğin şey tavan. Tahtalar inliyor; uzaklarda bir yerde zincirler, ağlayan biri, dua eden biri. Bir fener sallanıyor ve her sallanışında gördüğün şey değişiyor: kafes parmaklıkları, yüzüstü yatan bir muhafız, suyun üstünde dönen bir tahta tabak.\n\n" +
      "Sonra bileğin yanmaya başlıyor.\n\n" +
      "Sol bileğinin iç yüzünde, derinin altında közden bir işaret parlıyor: yedi köşeli, ortası boş bir mühür. Daha önce orada olmayan bir şey. Ona baktığın anda, kulağının değil kafatasının içinden, çok yaşlı ve çok sabırlı bir ses fısıldıyor:\n\n" +
      "*Yedi… Yedinin biri…*\n\n" +
      "Bileklerindeki pranga, gövdenin iç omurgasına çakılı bir halkaya bağlı. Su çenene ulaşmak üzere.",
    onEnter: [
      { type: "journal", category: "milestone", title: "Kara Kadırga", content: "Batan bir hapis gemisinin ambarında uyandım. Sol bileğimde yanan, yedi köşeli bir mühür var. Nasıl geldiğini hatırlamıyorum." },
      { type: "reveal", location: "kara-kadirga", level: "discovered" },
    ],
    choices: [
      {
        id: "kopar", label: "Halkayı çürümüş tahtadan sökmeye çalış", hint: "Atletizm",
        check: {
          kind: "check", skill: "athletics", dc: 12,
          success: { text: "Omzunu omurgaya dayayıp çekiyorsun; çürük tahta bir inlemeyle pes ediyor ve halka elinde kalıyor. Zincirini sürükleyerek yukarı, havaya doğru tırmanıyorsun.", goto: "ambar" },
          failure: { text: "Halka yerinden oynuyor ama sökülmüyor. Bir dalga ambarı dolduruyor ve ağzına tuzlu su doluyor. Öksürerek bir kez daha asılıyorsun; tahta sonunda çatlıyor ama bileğin kanıyor.", effects: [{ type: "damage", dice: "1d4", damageType: "bludgeoning", reason: "Pranga" }], goto: "ambar" },
        },
      },
      {
        id: "kilit", label: "Prangayı yerdeki bir kemik çiviyle açmaya çalış", hint: "El Çabukluğu",
        check: {
          kind: "check", skill: "sleightOfHand", dc: 12,
          success: { text: "Çivi kilidin içinde iki kez boşa dönüyor, üçüncüsünde bir tık. Pranga açılıyor; bileğin serbest.", goto: "ambar" },
          failure: { text: "Çivi kilitte kırılıyor. Panikle prangayı çekiştiriyorsun; sonunda kilit pas yüzünden kendiliğinden çözülüyor — ama derini de beraberinde götürerek.", effects: [{ type: "damage", dice: "1d4", damageType: "slashing", reason: "Paslı pranga" }], goto: "ambar" },
        },
      },
      { id: "seslen", label: "Karanlığa seslen: \"Kimse var mı?\"", goto: "kafes" },
    ],
  },
  {
    id: "kafes",
    title: "Yan Kafesteki Ses",
    location: "Kara Kadırga'nın ambarı",
    place: "kara-kadirga",
    mood: "tense",
    lighting: "dark",
    timeOfDay: "midnight",
    sound: "storm",
    text:
      "\"Var,\" diyor karanlık. Sesi neşeli; ölmek üzere olan birine göre fazla neşeli. \"Hem de en iyisi var. Sağ tarafına bak, güzel insan.\"\n\n" +
      "Fener sallanıyor ve yan kafeste bir adam beliriyor: kırk yaşına varmamış, sakalı birkaç günlük, gözlerinin altı mor. Su onun kafesinde de yükseliyor ama o parmaklıklara yaslanmış, sanki bir meyhane tezgâhındaymış gibi rahat.\n\n" +
      "\"Kuzgun,\" diyor, başıyla selam vererek. \"Herkes öyle der. Sana bir teklifim var. Senin prangan eski model — iğneyle açılır. Benimki ise yeni model, Naip'in kendi demircisinden. Kilidini ben açarım, sen de şu anahtar halkasını bana uzatırsın.\" Çenesiyle suda yüzen ölü muhafızın kemerini gösteriyor.\n\n" +
      "Bileğine bakıyorsun. Onun bileğinde de aynı közden mühür yanıyor.\n\n" +
      "\"Evet,\" diyor yüzündeki gülüş bir anlığına sönerek. \"Biz aynı kervanın yolcularıyız, dostum.\"",
    choices: [
      {
        id: "guven", label: "Anlaşmayı kabul et", goto: "ambar",
        text: "Elini parmaklıklardan uzatıyorsun. Kuzgun saçından bir firkete çekip dişleriyle büküyor ve prangana sokuyor; üç nefeste kilit açılıyor. Sen de anahtar halkasını muhafızın kemerinden koparıp ona fırlatıyorsun. \"Sözünü tutan biri,\" diyor kafesinden çıkarken. \"Bu ambarda ilk.\"",
        effects: [{ type: "flag", flag: "kuzgun-guven" }],
      },
      {
        id: "sorgula", label: "\"Neden bu gemide olduğunu biliyor gibisin?\"", hint: "Sezgi", once: true,
        check: {
          kind: "check", skill: "insight", dc: 14,
          success: { text: "Gözleri bir an kapıya, dümen dairesinin olduğu yöne kayıyor. Bu adam geminin neden battığını biliyor — belki de geminin batmasıyla ilgili bir şey biliyor. \"Bildiğim tek şey yüzme bilmediğim,\" diyor gülerek. \"Acele edelim mi?\"", effects: [{ type: "flag", flag: "kuzgun-suphe" }] },
          failure: { text: "\"Herkes bir şey biliyor gibidir, dostum. Ben sadece biraz daha yüksek sesle biliyorum.\" Gözlerinde hiçbir şey okuyamıyorsun." },
        },
      },
      {
        id: "kendin", label: "Yardımını reddet ve halkayı kendin sök", hint: "Atletizm",
        check: {
          kind: "check", skill: "athletics", dc: 12,
          success: { text: "Tahta kırılıyor. Kuzgun ıslık çalıyor: \"Kaba ama etkili.\" Anahtar halkasını sen almıyorsun; o, suyun içinden ayağıyla çekip kendi alıyor.", goto: "ambar" },
          failure: { text: "Halka zor da olsa sökülüyor ama bileğinden kan sızıyor. Kuzgun arkandan anahtarları bir şekilde ele geçirmiş, kafesinden çıkıyor. \"Bir dahaki sefere,\" diyor, \"teklifim yine geçerli.\"", effects: [{ type: "damage", dice: "1d4", damageType: "bludgeoning", reason: "Pranga" }], goto: "ambar" },
        },
      },
    ],
  },
  {
    id: "ambar",
    title: "Kırılan Direk",
    location: "Kara Kadırga'nın ambarı",
    place: "kara-kadirga",
    mood: "dangerous",
    lighting: "dim",
    timeOfDay: "midnight",
    sound: "storm",
    text:
      "Ambarın yukarı kısmında su henüz bele kadar. Fenerin ışığında görüyorsun: kafeslerin çoğu boş, kapıları ardına kadar açık. Kaçabilenler kaçmış.\n\n" +
      "Biri kaçamamış.\n\n" +
      "Kırılan ana direğin altında, yarısı suya gömülü bir kız. On altı, belki on yedi yaşında; ince, solgun, saçları suda yosun gibi dağılmış. Direk bacaklarının üstüne düşmüş. Su yükseldikçe başını kaldırmaya çalışıyor. Bileğinde aynı mühür — ama onunkinin etrafındaki deri kararmış, damarlarında közden çizgiler bileğinden dirseğine kadar uzanmış.\n\n" +
      "\"Lütfen,\" diyor. Sesi boğuk. \"Lütfen gitme.\"\n\n" +
      "Ve tam o anda, ambarın karanlık ucunda yüzüstü yatan muhafız kıpırdıyor. Sırtındaki yanık açılıyor; içinden kül dökülüyor. Ayağa kalkıyor. Yüzü yok — sadece içinde kor yanan iki çukur. Dudağı olmayan bir ağızla bir ad fısıldıyor: *\"Ha… san… Ha… san…\"*\n\n" +
      "Kendi adını. Onu unutmamak için tekrarlıyor.",
    choices: [
      {
        id: "kaldir", label: "Önce kızı kurtar: direği kaldır", hint: "Atletizm",
        check: {
          kind: "check", skill: "athletics", dc: 13,
          success: {
            text: "Bütün ağırlığını direğe veriyorsun. Tahta inliyor, kalkıyor; kız bacaklarını çekiyor. Kolundan tutup ayağa kaldırıyorsun. \"Nare,\" diyor nefes nefese. \"Adım Nare. Ben… borçluyum.\" Arkanda Küllenmiş'in ayak sesleri yaklaşıyor.",
            effects: [{ type: "flag", flag: "nare-kurtarildi" }, { type: "flag", flag: "nare-bag-1" }],
            goto: "ilk-kul",
          },
          failure: {
            text: "Direk kayıyor ama bir kez daha düşüyor; bu kez senin de elini eziyor. İkinci denemede, haykırarak kaldırıyorsun. Nare sürünerek çıkıyor. \"Nare,\" diyor. \"Adım Nare.\" Elinden kan damlıyor — ama kız yaşıyor.",
            effects: [{ type: "damage", dice: "1d6", damageType: "bludgeoning", reason: "Direk" }, { type: "flag", flag: "nare-kurtarildi" }, { type: "flag", flag: "nare-bag-1" }],
            goto: "ilk-kul",
          },
        },
      },
      {
        id: "kuzgun-yardim", label: "\"Kuzgun! Şu direğin öbür ucundan tut!\"", requires: { flag: "kuzgun-guven" },
        text: "Kuzgun bir an tereddüt ediyor — sonra homurdanarak direğin öbür ucuna geçiyor. İkiniz birlikte kaldırıyorsunuz; Nare kurtuluyor. \"Sırf sen kibar biri olduğun için,\" diyor Kuzgun, \"yoksa ben yüzme bilmeyen kızları kurtarmam.\" Ama Nare'ye ceketini veren de o.",
        effects: [{ type: "flag", flag: "nare-kurtarildi" }, { type: "flag", flag: "nare-bag-1" }, { type: "flag", flag: "kuzgun-bag-1" }],
        goto: "ilk-kul",
      },
      {
        id: "kac", label: "Kıza bakma. Merdivene koş.",
        text: "Arkanı dönüyorsun. Kızın sesi peşinden geliyor — önce yalvaran, sonra sessiz. Merdiveni tırmanırken Kuzgun yanından geçiyor, aşağı iniyor. Ne yaptığını görmüyorsun. Görmek istemiyorsun.",
        effects: [{ type: "flag", flag: "nare-terk" }],
        goto: "guverte",
      },
    ],
  },
  {
    id: "ilk-kul",
    title: "Adını Fısıldayan",
    location: "Kara Kadırga'nın ambarı",
    place: "kara-kadirga",
    mood: "combat",
    lighting: "dim",
    timeOfDay: "midnight",
    sound: "battle",
    text:
      "Küllenmiş, suyun içinden yürüyerek geliyor. Her adımında sırtından kül dökülüyor, su cızırdıyor. Nare arkana saklanıyor.\n\n" +
      "\"Onu tanıyorum,\" diye fısıldıyor kız. \"Hasan. Bizi kafeslere o kapattı. Ama bileğinde mühür yoktu… Yemin ederim, yoktu!\"\n\n" +
      "Yaratığın bileğine bakıyorsun. Orada bir mühür yok — onun yerinde, sanki biri bıçakla oyup çıkarmış gibi, kapkara bir yara var.",
    onEnter: [{ type: "codex", ref: "monster:kullenmis", level: "heard" }],
    choices: [
      {
        id: "savas", label: "Nare'nin önünde dur ve savaş",
        combat: {
          monsters: [{ key: "kullenmis", count: 1 }],
          victory: {
            text: "Son darbeyle yaratık diz çöküyor. Bir an — sadece bir an — közden gözlerinde bir insan bakışı beliriyor. \"Teşekkür…\" diyor. Sonra kül olup suya dağılıyor.\n\nNare titriyor. \"Mühür yoktu,\" diye tekrarlıyor. \"Neden onun gibi oldu?\"",
            effects: [{ type: "journal", category: "discovery", title: "Mührü sökülmüş adam", content: "Ambarda bir muhafız küle dönüşüp yeniden kalktı. Bileğinde mühür yoktu; yerinde oyulmuş bir yara vardı. Küllenmenin mühürle bir ilgisi var — ama halkın sandığı gibi değil." }],
            goto: "guverte",
          },
          flee: { text: "Nare'nin kolunu kapıp merdivene atılıyorsun. Küllenmiş arkanızdan yavaşça geliyor ama su onu yavaşlatıyor. Güverteye çıkınca ambar kapağını üstüne kapatıyorsun.", goto: "guverte" },
        },
      },
    ],
  },
  {
    id: "guverte",
    title: "Sis ve Fenerler",
    location: "Kara Kadırga'nın güvertesi",
    place: "kara-kadirga",
    mood: "eerie",
    lighting: "dim",
    timeOfDay: "midnight",
    weather: "fog",
    visibility: "limited",
    sound: "storm",
    text:
      "Güverte bir kum seddinin üstüne oturmuş ve ortadan ikiye ayrılmış. Kıç tarafı yavaşça kara suya gömülüyor. Etraf sis; sazların arasından ancak birkaç adım ötesi görünüyor. Uzakta, sisin içinde yanıp sönen yeşil ışıklar var — bataklık ateşleri ya da başka bir şey.\n\n" +
      "Güvertede Gümüş Muhafız sancağı ıslak bir paçavra gibi direğe yapışmış. Kaptanın cesedi dümenin başında. Dümen zinciri kopmamış; biri onu temiz bir kesikle kesmiş.\n\n" +
      "Kaptanın kemerinde mühürlü, deri bir zarf duruyor. Mühür balmumunda gümüş bir fener: Naip'in mührü.",
    triggers: [
      { id: "kuzgun-nare", requires: { flag: "nare-terk" }, text: "Ambar kapağından önce Kuzgun'un başı, sonra Nare'nin sırılsıklam bedeni çıkıyor. Kuzgun kızı tek başına kurtarmış. Nare sana bakıyor; bir şey söylemiyor. Söylemesine gerek yok." },
    ],
    choices: [
      {
        id: "mektup", label: "Zarfı aç ve oku", once: true,
        text: "Islak parşömendeki mürekkep dağılmış ama okunuyor:\n\n*\"Kaptan Ruşen'e. Deltadan topladığın yedi taşıyıcıyı Fener Şenliği'nden önce Anzara'ya ulaştır. Hiçbirine zarar gelmesin; özellikle kıza. Mühürler canlı taşıyıcıda değerlidir. — N. O.\"*\n\nN. O. Naip Oruç. Anzara'nın sevilen hükümdarı. Halkın 'Fenerlerin Babası'.",
        effects: [
          { type: "flag", flag: "mektup" },
          { type: "journal", category: "discovery", title: "Naip'in mektubu", content: "Kaptanın üstünde Naip Oruç'un mühürlü bir emri vardı: 'Yedi taşıyıcıyı canlı getir. Özellikle kızı.' Mühürlüleri neden toplatıyor?" },
        ],
      },
      { id: "ara", label: "Kaptanın ve muhafızların üstünü ara", once: true, text: "Bir kese, ıslak bir ekmek ve mantarlı tıpası hâlâ sağlam küçük bir şişe buluyorsun: kırmızı, ılık bir iksir.", effects: [{ type: "gold", amount: 12 }, { type: "item", key: "potion-of-healing", qty: 1 }] },
      {
        id: "zincir", label: "Kesik dümen zincirini incele", hint: "Araştırma", once: true,
        check: {
          kind: "check", skill: "investigation", dc: 13,
          success: { text: "Kesik eğri bir bıçakla yapılmış; biri dümeni bilerek serbest bırakmış ki gemi akıntıyla sazlığa sürüklensin. Geminin batışı bir kaza değil. Kesiğin yanında, tahtaya kazınmış küçük bir kuş: kanatları açık bir kuzgun.", effects: [{ type: "flag", flag: "kuzgun-suphe" }, { type: "flag", flag: "kadirga-kesik" }] },
          failure: { text: "Zincir paslı ve tahtalar kayıyor. Kopmuş mu, kesilmiş mi, emin olamıyorsun." },
        },
      },
      { id: "kiyi", label: "Kum seddinden sazlığa in", goto: "kiyi" },
    ],
  },
  {
    id: "kiyi",
    title: "Küçük Ateş",
    location: "Sazlık Deltası, bir kum adacığı",
    place: "sazlik-deltasi",
    mood: "somber",
    lighting: "dark",
    timeOfDay: "night",
    weather: "fog",
    temperature: "cold",
    sound: "forest-night",
    checkpoint: true,
    text:
      "Bir saat sonra, sazların ortasındaki kuru bir kum adacığında küçük bir ateş yanıyor. Kuzgun'un tutuşturduğu ateş — kaptanın kemerinden çaldığı çakmak taşıyla.\n\n" +
      "Üçünüz ateşin etrafında oturuyorsunuz. Islak, üşümüş, birbirine yabancı üç kişi. Bileklerinizdeki üç mühür sanki birbirini tanıyormuş gibi aynı ritimde nabız atıyor.\n\n" +
      "Nare dizlerini kollarıyla sarmış, gözlerini ateşten ayırmıyor. Kolundaki közden çizgiler ateşin ışığında daha belirgin. Kuzgun bir sazı dişliyor ve sisin içine bakıyor — kulağı hep bir şey dinler gibi.\n\n" +
      "Kafanın içindeki ses susmuş. Ama sessizlik de bir tür ses.",
    onEnter: [{ type: "reveal", location: "sazlik-deltasi", level: "known" }],
    choices: [
      {
        id: "nare", label: "Nare'ye kolundaki izleri sor", once: true,
        text: "\"Üç ay önce başladı,\" diyor, sesini alçaltarak. \"Önce sadece mühür vardı — doğduğumdan beri, Nine öyle diyor. Hiç yanmazdı. Sonra bir gece yanmaya başladı. Her gün biraz daha yukarı çıkıyor.\" Kolunu ateşe tutuyor; közden damarlar dirseğini geçmiş. \"Kara Nine… beni büyüten kadın… bir yıl dayanırsın dedi. Belki daha az.\"\n\nBir süre susuyor. \"Hiç deniz görmedim, biliyor musun? Deltada büyüdüm, denize yarım günlük yol. Hep 'yarın' dedim.\"",
        effects: [{ type: "flag", flag: "nare-bag-2" }, { type: "journal", category: "npc", title: "Nare", content: "Bataklıkta Kara Nine'nin büyüttüğü genç bir cadı. Mührü doğuştan, ama üç aydır yanıyor ve kolundan yukarı közden damarlar tırmanıyor. 'Bir yıl dayanırsın,' demiş Nine. Hiç deniz görmemiş." }],
      },
      {
        id: "kuzgun", label: "Kuzgun'a gemide ne aradığını sor", once: true,
        text: "\"Ben mi?\" Saz dişlerinin arasında dönüyor. \"Çinçin Hanı'nda yanlış adamın kesesine el attım. Adam Gümüş Muhafız subayı çıktı, kese Naip'in parası. İdam fermanı yazılırken bileğimdeki şu güzel işaret yanmaya başladı ve fermanın üstüne biri 'canlı' yazdı.\" Omuz silkiyor. \"Hayat böyle, dostum. Bir gün darağacı, bir gün kadırga.\"\n\nHikâye kusursuz. Fazla kusursuz.",
        effects: [{ type: "flag", flag: "kuzgun-bag-1" }],
      },
      {
        id: "muhur", label: "Kendi mührünü dikkatle incele", hint: "Arkana", once: true,
        check: {
          kind: "check", skill: "arcana", dc: 13,
          success: {
            text: "Mührün çizgileri rastgele değil. Bu bir kilit deseni — eski Şafak büyüsünde kapıları ve sandıkları kapatmak için kullanılan 'bağlayıcı halka'. Ama bir kilit neden insan bileğine vurulur? Bir şeyi dışarıda tutmak için mi… yoksa içeride?",
            effects: [{ type: "flag", flag: "muhur-bilgi" }, { type: "journal", category: "discovery", title: "Mührün deseni", content: "Mühür bir lanet işareti gibi değil, Şafak Tarikatı'nın eski kilit büyülerine benziyor. Bir şeyi içeride tutuyor olabilir." }],
          },
          failure: { text: "Mühür baktıkça bulanıklaşıyor; gözlerin sulanıyor ve kafandaki ses bir an kıkırdıyor gibi geliyor. Bakmayı bırakıyorsun." },
        },
      },
      { id: "uyu", label: "Nöbet sırası belirle ve uyumaya çalış", goto: "tazilar" },
    ],
  },
  {
    id: "tazilar",
    title: "Kül Kokusu",
    location: "Sazlık Deltası",
    place: "sazlik-deltasi",
    mood: "dangerous",
    lighting: "dark",
    timeOfDay: "midnight",
    weather: "fog",
    sound: "forest-night",
    text:
      "Seni uyandıran şey bir ses değil, bir koku: ıslak külün, söndürülmüş ocağın kokusu.\n\n" +
      "Kuzgun zaten ayakta, eli bir sopada. \"Ses yapma,\" diye fısıldıyor. Sisin içinde, sazların arasında iki çift köz parlıyor. Sonra üç. Sonra yine iki.\n\n" +
      "Uzaklardan, sisin öbür yakasından, uzun ve ince bir ıslık geliyor. Kızıl gözler ıslığa doğru bir an dönüyor — sonra yeniden size.\n\n" +
      "\"Kül tazıları,\" diyor Nare titreyerek. \"Nine anlatırdı. Mühür kokusunu bir milden alırlarmış. Biri onları üstümüze salıyor.\"",
    onEnter: [{ type: "codex", ref: "monster:kul-tazisi", level: "heard" }],
    choices: [
      {
        id: "birlikte", label: "Kuzgun'la sırt sırta ver", requires: { flag: "kuzgun-guven" },
        text: "Kuzgun'la göz göze geliyorsunuz ve konuşmadan anlaşıyorsunuz. O, sağdaki tazının üstüne bir köz fırlatıyor; tazı çığlık atarak sise kaçıyor. Geriye bir tane kalıyor — ve o da senin.",
        combat: {
          monsters: [{ key: "kul-tazisi", count: 1 }],
          victory: { text: "Tazı son bir hırıltıyla kül yığınına dönüşüyor. Kuzgun sopasını omzuna atıyor: \"Fena değil. Hiç fena değil.\" Sisin ötesindeki ıslık bir kez daha çalıyor, öfkeli — sonra susuyor.", effects: [{ type: "flag", flag: "kuzgun-bag-2" }], goto: "delta-safak" },
          defeat: { goto: "yakalanis" },
          flee: { text: "Sazların arasına dalıyorsunuz. Tazıların uğultusu arkada kalıyor; şafak sökerken sisin içinde soluk soluğa duruyorsunuz.", goto: "delta-safak" },
        },
      },
      {
        id: "savas", label: "Ateşten bir odun kap ve tazıları karşıla",
        combat: {
          monsters: [{ key: "kul-tazisi", count: 2 }],
          victory: { text: "İkinci tazı da kül olup dağılıyor. Nare ateşe yeşil bir ot atıyor; duman kokuyu bastırıyor. \"Nine'nin hilesi,\" diyor. \"Bir süre bizi bulamazlar.\"", goto: "delta-safak" },
          defeat: { goto: "yakalanis" },
          flee: { text: "Nare'nin elinden tutup sazlara dalıyorsunuz. Kuzgun bir yerlerden arkanızdan geliyor. Şafağa kadar susarak yürüyorsunuz.", goto: "delta-safak" },
        },
      },
      {
        id: "nare-ot", label: "Nare'den bir bataklık büyüsü iste", requires: { flag: "nare-kurtarildi" }, hint: "Nare",
        text: "\"Bir şey deneyebilirim,\" diyor Nare. Avucuna bir tutam ıslak toprak alıp bir şey mırıldanıyor; sis sizin etrafınızda kalınlaşıyor, sütten bir duvar gibi. Tazıların hırıltısı bir an şaşkınlığa dönüyor. Biri yine de sisin içinden çıkıyor — ama yalnız.",
        combat: {
          monsters: [{ key: "kul-tazisi", count: 1 }],
          victory: { text: "Tazı kül oluyor. Nare dizlerinin üstüne çöküyor; burnu kanamış, kolundaki közden damarlar bir parmak daha yukarı çıkmış. \"Büyü yaptıkça,\" diyor gülümsemeye çalışarak, \"biraz daha hızlı.\" Ona bakıyorsun. O bakışını kaçırıyor.", effects: [{ type: "flag", flag: "nare-bag-2" }, { type: "flag", flag: "nare-buyu-bedel" }], goto: "delta-safak" },
          defeat: { goto: "yakalanis" },
          flee: { text: "Sisin içinde kaybolup gidiyorsunuz.", goto: "delta-safak" },
        },
      },
    ],
  },
  {
    id: "yakalanis",
    title: "Gümüş Kılıç",
    location: "Sazlık Deltası",
    place: "sazlik-deltasi",
    mood: "tense",
    lighting: "dim",
    timeOfDay: "dawn",
    weather: "fog",
    illustration: "kul-elvan",
    text:
      "Kendine geldiğinde boğazında soğuk bir şey var: bir kılıcın ucu.\n\n" +
      "Şafak sökmüş. Tazılardan geriye kül yığınları kalmış ve kılıcın öbür ucunda, sisin içinden çıkmış gibi beyaz bir zırh duruyor. Göğsünde yükselen güneş işlenmiş. Miğferini çıkarmış: kırklarında bir kadın, kısa kesilmiş kır saçlı, bir kaşını ikiye bölen eski bir yara izi.\n\n" +
      "\"Kımıldama, mühürlü,\" diyor. Sesi yorgun. \"Tazıları ben dağıttım. Yaşamanı bana borçlusun — ve hayatın artık Şafak Tarikatı'na ait.\"\n\n" +
      "Nare ve Kuzgun birkaç adım ötede, elleri bağlı. Kadının kalkanında bir isim kazılı: *Elvan*.",
    onEnter: [{ type: "flag", flag: "elvan-borc" }],
    choices: [{ id: "devam", label: "Başını kaldır ve onun gözlerine bak", goto: "elvan-esir" }],
  },
  {
    id: "elvan-esir",
    title: "Şafak Şövalyesinin Esiri",
    location: "Sazköy yolu",
    place: "sazlik-deltasi",
    mood: "somber",
    lighting: "bright",
    timeOfDay: "morning",
    weather: "cloudy",
    text:
      "Elvan sizi atının arkasında, ip bağlı yürütüyor. Bütün sabah tek kelime etmiyor. Öğle sıcağında bir söğüdün gölgesinde duruyor ve size su veriyor — önce Nare'ye, sonra Kuzgun'a, en son sana.\n\n" +
      "\"Sizi Sazköy'e götüreceğim,\" diyor sonunda. \"Oradan Tarikat'ın kayığıyla Anzara'ya. Şafak Kulesi'nde mühürlüler için hücreler var. Güvende olursunuz.\"\n\n" +
      "\"Hapiste mi?\" diyor Kuzgun.\n\n" +
      "\"Güvende,\" diye tekrarlıyor Elvan. Ama sesi bu kez daha az emin.",
    choices: [
      {
        id: "mektup", label: "Naip'in mektubunu ona göster", requires: { flag: "mektup" },
        text: "Elvan mektubu iki kez okuyor. Üçüncüsünde yüzü değişiyor. \"Naip mühürlüleri canlı istiyor,\" diyor yavaşça. \"Tarikat'a da aynı emir geldi: 'Bulduğunuz mühürlüleri Gümüş Saray'a teslim edin, arınma törenine.' Ben… sizi kuleye götürecektim. Ama Başrahibe sizi zaten saraya verecekti.\" Bıçağını çekip iplerinizi kesiyor. \"Bir şey yanlış. Ve ben yanlışın içinde olmayı reddediyorum.\"",
        effects: [{ type: "flag", flag: "elvan-bag-1" }],
        goto: "elvan-katilir",
      },
      {
        id: "ikna", label: "Onunla konuş: \"Bizi kafese koymak için kurtarmadın.\"", hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 13,
          success: { text: "Elvan uzun süre sana bakıyor. \"Tazılara saldırmadan önce bir an tereddüt ettim,\" diyor. \"Size mi, onlara mı… Tarikat bana mühürlülerin canavar olacağını öğretti. Ama sen Nare'nin önünde durdun.\" İpleri kesiyor. \"Anzara'ya kadar birlikte yürüyeceğiz. Sonra… sonrasını göreceğiz.\"", effects: [{ type: "flag", flag: "elvan-bag-1" }], goto: "elvan-katilir" },
          failure: { text: "\"Güzel sözler,\" diyor Elvan, \"ama ben sözlere değil yeminlere bakarım.\" O gece, sizi bir söğüde bağlayıp nöbet tutuyor. Gece yarısı uyanıp, onun da uyumadığını görüyorsun: ateşe bakıp dua ediyor, ve duasında senin adın geçiyor.", goto: "elvan-katilir" },
        },
      },
      {
        id: "sabir", label: "Sessiz kal ve Sazköy'e kadar yürü",
        text: "Akşamüstü Sazköy'ün ışıkları göründüğünde Elvan atını durduruyor. Bütün gün sizi izlemiş: Nare'nin yorulunca Kuzgun'un omzuna yaslanmasını, senin suyunu ona vermeni. Tek kelime etmeden iplerinizi kesiyor. \"Kaçarsanız peşinizden gelmem,\" diyor. \"Kalırsanız… konuşuruz.\" Kalıyorsunuz.",
        goto: "elvan-katilir",
      },
    ],
  },
  {
    id: "delta-safak",
    title: "Sazların Üstünde Şafak",
    location: "Sazlık Deltası",
    place: "sazlik-deltasi",
    mood: "calm",
    lighting: "dim",
    timeOfDay: "dawn",
    weather: "fog",
    sound: "forest-day",
    text:
      "Şafak deltanın üstüne pembe ve gri bir örtü gibi iniyor. Sis yavaşça çekiliyor ve ilk kez nerede olduğunuzu görüyorsunuz: binlerce saz, gümüş su kolları, uzakta bacaları tüten kazıklı evler. Doğuda, ufkun üstünde, belli belirsiz bir parıltı: Anzara'nın kubbeleri olmalı.\n\n" +
      "Kuzgun gerinirken bileğine bakıyor; mühür sakinleşmiş. \"Planım şu,\" diyor. \"Sazköy'e gideriz, bir kayık çalarız — pardon, ödünç alırız — ve buradan olabildiğince uzağa gideriz.\"\n\n" +
      "Nare ise kuzeye, sisin hâlâ kalın olduğu yere bakıyor. \"Nine orada,\" diyor. \"Bataklıkta. Bu mührün ne olduğunu biri biliyorsa, o bilir.\"",
    choices: [
      { id: "sazkoy", label: "Sazköy'e git", goto: "sazkoy" },
      { id: "bataklik", label: "Nare'yle kuzeye, bataklığa git", requires: { flag: "nare-kurtarildi" }, effects: [{ type: "flag", flag: "nare-bag-3" }], goto: "bataklik" },
      {
        id: "bataklik-ozur", label: "Nare'ye ambarda olanlar için özür dile ve bataklığa git", requires: { flag: "nare-terk" },
        text: "\"Seni orada bıraktım,\" diyorsun. Nare uzun süre susuyor. \"Biliyorum,\" diyor sonunda. \"Ben de olsam belki kaçardım. Ama kaçmadın şimdi — o da bir şey.\" Kuzeye doğru yürümeye başlıyor, sen de ardından.",
        effects: [{ type: "flag", flag: "nare-bag-1" }],
        goto: "bataklik",
      },
    ],
  },
  {
    id: "sazkoy",
    title: "Kemik Çanları",
    location: "Sazköy",
    place: "sazkoy",
    mood: "tense",
    lighting: "bright",
    timeOfDay: "morning",
    weather: "wind",
    sound: "harbor",
    illustration: "kul-sazkoy",
    text:
      "Sazköy suyun üstünde duruyor: kazıklara oturtulmuş evler, aralarında sallanan tahta köprüler, her kapının önünde kurumaya asılmış ağlar. Rüzgâr çıktığında köprülerden sarkan kemik çanlar çalıyor — tok, boğuk, kulağı rahatsız eden bir ses.\n\n" +
      "İnsanlar size bakıyor ve bakmıyor. Bir kadın çocuğunu içeri çekiyor. Bir balıkçı ağını onarmayı bırakıp bileklerinize bakıyor. Neredeyse herkesin bileği bezle sarılı — mühürlü olsun olmasın.\n\n" +
      "Köprünün ucundaki direğe yeni bir ilan çakılmış: *\"NAİP'İN LÜTFU — Mühürlüler için Arınma Töreni, Fener Şenliği gecesi Gümüş Saray'da. Getirenlere yirmi altın.\"*\n\n" +
      "Altında kömürle, aceleyle çizilmiş küçük bir işaret var: yedi köşeli bir yıldız, ortası boş.",
    onEnter: [{ type: "reveal", location: "sazkoy", level: "known" }],
    triggers: [
      { id: "elvan-gelir", requires: { noneFlags: ["elvan-borc", "elvan-katildi"] }, goto: "elvan-gelis" },
    ],
    choices: [
      { id: "kayik", label: "Yüzen Kayık meyhanesine gir", goto: "yuzen-kayik" },
      { id: "ihtiyar", label: "Köy ihtiyarının evine git", goto: "ihtiyar" },
      { id: "kadin", label: "Çocuğunu içeri çeken kadının peşinden git", goto: "ece" },
      { id: "yola", label: "Köyden ayrıl ve Anzara yoluna çık", goto: "yol-ayrimi" },
    ],
  },
  {
    id: "elvan-gelis",
    title: "Beyaz Zırhlı Kadın",
    location: "Sazköy, iskele",
    place: "sazkoy",
    mood: "tense",
    lighting: "bright",
    timeOfDay: "morning",
    weather: "wind",
    illustration: "kul-elvan",
    text:
      "İskeleden bir kayık yanaşıyor. Önce kalkan görünüyor — beyaz, ortasında yükselen bir güneş — sonra onu taşıyan kadın: kırklarında, kır saçlı, bir kaşını ikiye bölen yara izi olan bir şövalye. Köylüler önünden çekiliyor, bazıları diz çöküyor.\n\n" +
      "\"Şafak Tarikatı adına,\" diyor kadın, sesini yükseltmeden ama herkes duyuyor. \"Ben Elvan. Bu gece deltada bir hapis gemisi battı. Gemideki mühürlüler kayıp. Onları saklayan, Tarikat'a karşı gelmiş olur.\"\n\n" +
      "Sonra gözleri kalabalıkta geziniyor ve sende duruyor. Senin, Nare'nin ve Kuzgun'un ıslak, tuz kabuğu bağlamış giysilerinde.\n\n" +
      "Elini kılıcının kabzasına koymuyor. Henüz.",
    choices: [
      {
        id: "mektup", label: "Ona Naip'in mektubunu uzat", requires: { flag: "mektup" },
        text: "Elvan mektubu okurken köy nefesini tutuyor. Okuyup bitirince mektubu katlıyor, zırhının içine koyuyor ve kalabalığa dönüyor: \"Burada mühürlü yok. Dağılın.\" Sonra sana, alçak sesle: \"Konuşmamız lazım. Burada değil.\"",
        effects: [{ type: "flag", flag: "elvan-bag-1" }],
        goto: "elvan-katilir",
      },
      {
        id: "kilic", label: "Kılıcını çek: \"Bizi almak istiyorsan gel al.\"", hint: "Atletizm",
        check: {
          kind: "check", skill: "athletics", dc: 14,
          success: { text: "Çelik çeliğe çarpıyor; iki kez, üç kez. Dördüncüde Elvan'ın kılıcı köprünün tahtasına saplanıyor. Kalabalık geri çekiliyor. Elvan, nefes nefese, gülümsüyor — ilk kez. \"Tazıları bu kılıç mı dağıttı dün gece? İyi. Sana ihtiyacım olacak.\"", effects: [{ type: "flag", flag: "elvan-bag-1" }, { type: "xp", amount: 50, reason: "Elvan'la düello" }], goto: "elvan-katilir" },
          failure: { text: "Elvan senin hamleni kalkanıyla savuşturuyor, kılıcının yassı yüzüyle şakağına vuruyor. Dünya bir an kararıyor. Gözlerini açtığında ellerin bağlı. \"Öfken iyi,\" diyor Elvan. \"Yolda işime yarayacak.\"", effects: [{ type: "damage", dice: "1d6", damageType: "bludgeoning", reason: "Kılıcın yassı yüzü" }, { type: "flag", flag: "elvan-borc" }], goto: "elvan-esir" },
        },
      },
      {
        id: "ikna", label: "\"Biz canavar değiliz. Gemide ne olduğunu bilmek istemez misin?\"", hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 14,
          success: { text: "Elvan bir süre susuyor. \"Gemide ne oldu?\" Ona her şeyi anlatıyorsun: ambar, Küllenmiş, mührü sökülmüş muhafız. Yüzü griye dönüyor. \"Mühürsüz biri… küllenmez,\" diyor. \"Tarikat öyle öğretir.\" Sonra kalkanını sırtına atıyor. \"Benimle gelin. Ama zincirsiz.\"", effects: [{ type: "flag", flag: "elvan-bag-1" }], goto: "elvan-katilir" },
          failure: { text: "\"Herkes canavar olmadığını söyler,\" diyor Elvan yorgun bir sesle. \"Ta ki olana kadar.\" Elinin bir işaretiyle iki köylü sizi yakalıyor.", effects: [{ type: "flag", flag: "elvan-borc" }], goto: "elvan-esir" },
        },
      },
      { id: "kac", label: "Kalabalığa karış ve sazlığa kaç", hint: "Gizlilik", check: {
        kind: "check", skill: "stealth", dc: 13,
        success: { text: "Köprülerin altından, ağların arasından sıvışıyorsunuz. Sazlığa ulaştığınızda Elvan'ın kalkanı hâlâ iskelede parlıyor. Ama akşam, kampınızın ateşi yanarken sisin içinden bir ses geliyor: \"Ateşinizi saklamayı da öğrenmeniz lazım.\" Elvan. Yalnız. Kanayan bir kolla. \"Tazılar,\" diyor. \"Sizin peşinizdelerdi, ben de onların.\"", effects: [{ type: "flag", flag: "elvan-kacti" }], goto: "elvan-katilir" },
        failure: { text: "Bir köprü gıcırdıyor, bir çan çalıyor. Elvan'ın sesi arkanızda: \"Durun.\" Duruyorsunuz.", effects: [{ type: "flag", flag: "elvan-borc" }], goto: "elvan-esir" },
      } },
    ],
  },
  {
    id: "yuzen-kayik",
    title: "Yüzen Kayık",
    location: "Sazköy, Yüzen Kayık meyhanesi",
    place: "sazkoy",
    mood: "mysterious",
    lighting: "dim",
    timeOfDay: "noon",
    sound: "tavern",
    illustration: "genel-han",
    text:
      "Meyhane, karaya çekilmiş ters bir kayığın içi. Tavandan tuzlanmış balıklar sarkıyor, ocakta bir tencere midye kaynıyor. Masalarda balıkçılar, bir köşede zar atan iki kayıkçı, tezgâhın arkasında kocaman elleriyle bardak silen, gözleri hiçbir şeyi kaçırmayan bir kadın.\n\n" +
      "\"Islak giysiler, tuz kabukları, bezsiz bilekler,\" diyor kadın, siz daha oturmadan. \"Ya çok cesursunuz ya çok aptal. Ben Fadime. Bir şey içecekseniz paranızı görmek isterim.\"",
    choices: [
      {
        id: "dedikodu", label: "Fadime'ye Arınma Töreni'ni sor (2 altın)", requires: { minGold: 2 }, once: true,
        text: "Fadime altını dişliyor. \"Naip her Fener Şenliği'nde arınma yapar. Mühürlüleri terasa çıkarır, bileklerine dokunur, mühür söner. Halk ağlar, alkışlar.\" Sesini alçaltıyor. \"Sonra arınanlar 'dinlenmek için' Kül Bahçesi'ne götürülür. Ben bu köyden dört kişi gönderdim. Hiçbiri geri gelmedi. Mektup bile gelmedi.\"",
        effects: [{ type: "gold", amount: -2 }, { type: "reveal", location: "kul-bahcesi", level: "known" }, { type: "journal", category: "discovery", title: "Kül Bahçesi", content: "Naip'in törende 'arındırdığı' mühürlüler Kül Bahçesi'ne dinlenmeye götürülüyormuş. Sazköy'den giden dört kişiden hiçbiri dönmemiş." }],
      },
      {
        id: "isaret", label: "Masanın altına kazınmış yedi köşeli işareti sor", once: true, hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 12,
          success: { text: "Fadime etrafına bakıyor, sonra bir bez parçasını avucuna sıkıştırıyor. Bezin içinde kömürden kararmış küçük bir demir nişan: yedi köşeli yıldız. \"Kül Kardeşliği,\" diye fısıldıyor. \"Mühürlüler mühürlüleri korur. Kemerli Köprü'deki adamlara bunu göster. Yollarını açarlar.\"", effects: [{ type: "flag", flag: "kardeslik-nisan" }, { type: "journal", category: "npc", title: "Kül Kardeşliği", content: "Mühürlülerin kendilerini koruyan gizli bir kardeşliği var. Fadime bana nişanlarından birini verdi; Kemerli Köprü'de işe yarayacakmış." }] },
          failure: { text: "\"Hangi işaret?\" diyor Fadime, bezini masaya sürterek. Kazıntı birden yok oluyor." },
        },
      },
      {
        id: "zar", label: "Kayıkçılarla zar at (5 altın)", requires: { minGold: 5 }, once: true, hint: "Hile ya da şans",
        check: {
          kind: "check", skill: "sleightOfHand", dc: 13,
          success: { text: "Zarlar senden yana dönüyor — ya da sen onları döndürüyorsun. Kayıkçılar homurdanarak kesesini uzatıyor. Biri, kaybetmenin acısını unutmak için gevezelik ediyor: \"Kemerli Köprü'de yüzü örtülüler geçiş parası alıyor. Ama Kral Yolu'ndan gidersen manastıra uğrarsın; orası lanetli. Bataklıktan gidersen de cadılar…\"", effects: [{ type: "gold", amount: 15 }] },
          failure: { text: "Zarlar seni sevmiyor. Kayıkçılar sırıtarak altınını alıyor.", effects: [{ type: "gold", amount: -5 }] },
        },
      },
      { id: "cik", label: "Meyhaneden çık", goto: "sazkoy" },
    ],
  },
  {
    id: "ece",
    title: "Saklanan Çocuk",
    location: "Sazköy, bir balıkçı evi",
    place: "sazkoy",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "noon",
    text:
      "Kadın kapıyı yüzüne kapatmaya çalışıyor ama Nare elini kapıya koyuyor ve kolunu gösteriyor: közden damarları, mührü. Kadının yüzü değişiyor. Kapı açılıyor.\n\n" +
      "İçeride, ağ yığınlarının arasında yedi yaşında bir kız çocuğu saklanıyor. Bileğinde, gözyaşı lekeli bir bezin altında, minicik bir mühür parıldıyor.\n\n" +
      "\"Ece,\" diyor annesi Derya, sesi titreyerek. \"Dört gün önce yandı. İhtiyar Murat biliyor — herkesi bilir o. Akşam Gümüş Muhafızlar uğrayacak, yirmi altın için… Kocamı da geçen yıl…\" Cümleyi bitiremiyor.\n\n" +
      "Ece ağların arasından sana bakıyor. Korkmuyor. Merak ediyor. \"Seninki de mi yanıyor?\" diye soruyor. \"Benimki geceleri şarkı söylüyor.\"",
    choices: [
      {
        id: "kayik", label: "Derya'ya Kardeşlik'i ve kaçış yolunu anlat", requires: { flag: "kardeslik-nisan" },
        text: "Nişanı Derya'nın avucuna bırakıyorsun. \"Kemerli Köprü. Bu işareti göster.\" Derya nişana bakıp ağlamaya başlıyor — bu kez umutla. O gece anne kız, bir balıkçı kayığıyla sazlığa süzülüyor. Ece giderken sana el sallıyor: \"Şarkıyı sen de duyarsan, benimkine cevap ver!\"",
        effects: [{ type: "flag", flag: "ece-kurtarildi" }, { type: "xp", amount: 50, reason: "Ece'yi kurtarmak" }, { type: "journal", category: "decision", title: "Ece", content: "Sazköy'de yedi yaşında, mühürlü bir kızı ve annesini Kül Kardeşliği'ne yönlendirdim. Ece mührünün geceleri şarkı söylediğini söyledi." }],
        goto: "sazkoy",
      },
      {
        id: "sakla", label: "Ece'yi gece kendi kayığınla sazlığa kaçırmayı teklif et", hint: "Gizlilik",
        check: {
          kind: "check", skill: "stealth", dc: 12,
          success: { text: "Gece yarısı, Gümüş Muhafız fenerleri köprülere yürürken siz kayığı sazların arasına itiyorsunuz. Derya'yı ve Ece'yi deltanın kuzey yakasında bir balıkçı kulübesine bırakıyorsunuz. Ece uykulu gözlerle bileğini senin bileğine değdiriyor. İki mühür bir an aynı anda parlıyor. \"Gördün mü?\" diyor. \"Tanışıyorlar.\"", effects: [{ type: "flag", flag: "ece-kurtarildi" }, { type: "xp", amount: 50, reason: "Ece'yi kurtarmak" }], goto: "sazkoy" },
          failure: { text: "Bir muhafız fenerini sazlara tutuyor. Kayığı geri çekmek zorunda kalıyorsunuz. Derya ağlayarak Ece'yi yeniden ağların arasına saklıyor. \"Belki bu gece gelmezler,\" diyor. İkiniz de inanmıyorsunuz.", effects: [{ type: "flag", flag: "ece-tehlikede" }], goto: "sazkoy" },
        },
      },
      { id: "git", label: "\"Elimden bir şey gelmez.\" Evden çık.", effects: [{ type: "flag", flag: "ece-tehlikede" }], goto: "sazkoy" },
    ],
  },
  {
    id: "ihtiyar",
    title: "İhtiyar Murat",
    location: "Sazköy, ihtiyarın evi",
    place: "sazkoy",
    mood: "mysterious",
    lighting: "dim",
    timeOfDay: "afternoon",
    text:
      "Köyün en yüksek kazığındaki ev, en sağlam ev. Kapıda boyalı bir fener, içeride Anzara işi halılar. İhtiyar Murat yetmişlerinde, beyaz sakallı, sesi yumuşak bir adam. Size çay koyuyor, balık ikram ediyor, başınızdan geçenleri dinlerken başını üzüntüyle sallıyor.\n\n" +
      "\"Zor zamanlar,\" diyor. \"Mühür yanmaya başladı mı, iş işten geçer. Naip'in lütfu tek umudumuz. Size bir kayık bulabilirim. Anzara'ya kadar rahat gidersiniz. Hatta… Gümüş Muhafız'dan tanıdıklarım var. Törende sizi ön sıraya koyarlar.\"\n\n" +
      "Duvarda, halıların arasında, gümüş bir fener mührü taşıyan çerçeveli bir belge asılı.",
    choices: [
      {
        id: "sezgi", label: "Murat'ın gözlerine dikkatle bak", hint: "Sezgi", once: true,
        check: {
          kind: "check", skill: "insight", dc: 13,
          success: { text: "Adam sana kayık teklif ederken parmakları masanın üstünde sayıyor: bir, iki, üç. Üç mühürlü — altmış altın. Duvardaki belgeyi şimdi okuyabiliyorsun: *\"Naip'in hizmetlerinden ötürü Sazköy ihtiyarı Murat'a teşekkürle.\"* Köyün mühürlülerini satan o.", effects: [{ type: "flag", flag: "murat-satici" }] },
          failure: { text: "Yaşlı bir adam, yumuşak bir ses, sıcak bir çay. Belki gerçekten iyi niyetlidir." },
        },
      },
      {
        id: "ifsa", label: "Köylüleri meydana topla ve Murat'ı ifşa et", requires: { flag: "murat-satici" }, hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 13,
          success: {
            text: "Meydanda belgeyi kalabalığa gösteriyorsun. Önce sessizlik, sonra bir kadın — Derya — öne çıkıyor: \"Kocamı da sen mi sattın?\" Murat'ın yüzü bembeyaz. Köylüler onu bir kayığa bindirip sazlığa itiyorlar; bir daha Sazköy'e adım atamayacak. O gece köy sana kurutulmuş balık, ip ve bir şişe iksir veriyor. Ve bileklerindeki bezleri çıkarıyorlar.",
            effects: [{ type: "flag", flag: "murat-ifsa" }, { type: "item", key: "potion-of-healing", qty: 1 }, { type: "item", key: "rope", qty: 1 }, { type: "xp", amount: 75, reason: "Sazköy'ün haini" }, { type: "journal", category: "triumph", title: "Murat'ın ihaneti", content: "Sazköy'ün ihtiyarı Murat köyün mühürlülerini Gümüş Muhafız'a satıyordu. Onu köylülerin önünde ifşa ettim; sürgün edildi." }],
            goto: "sazkoy",
          },
          failure: { text: "Kalabalık bölünüyor; kimi sana, kimi Murat'a inanıyor. Murat'ın adamları seni köprüden itmeye çalışıyor ve suya düşüyorsun. Köyden çıkarken arkandan taşlar atılıyor.", effects: [{ type: "damage", dice: "1d4", damageType: "bludgeoning", reason: "Taşlar" }], goto: "yol-ayrimi" },
        },
      },
      {
        id: "kabul", label: "Murat'ın kayık teklifini kabul et",
        text: "Murat ellerini ovuşturuyor. \"Akşamüstü iskeleye gelin.\" Akşamüstü iskelede bir kayık değil, altı Gümüş Muhafız bekliyor. Kuzgun ilk mızrak kalkmadan önce bir kazığa tırmanmış bile. \"Koş!\" diye bağırıyor. Sazlara koşuyorsunuz; mızraklar suya saplanıyor.",
        effects: [{ type: "damage", dice: "1d6", damageType: "piercing", reason: "Gümüş mızrak" }, { type: "flag", flag: "murat-satici" }],
        goto: "yol-ayrimi",
      },
      { id: "cik", label: "Nazikçe teşekkür et ve çık", goto: "sazkoy" },
    ],
  },
  {
    id: "elvan-katilir",
    title: "Şafak ile Kül",
    location: "Sazköy'ün dışında, bir söğüt altı",
    place: "sazkoy",
    mood: "somber",
    lighting: "dim",
    timeOfDay: "dusk",
    sound: "forest-night",
    checkpoint: true,
    illustration: "kul-kamp",
    text:
      "Akşam, köyün dışında, dev bir söğüdün altında kamp kuruyorsunuz. Dört kişisiniz artık. Elvan zırhını çıkarmış; altındaki keten gömlek yamalı ve beyaz zırhın içindeki kadın, zırhın vaat ettiğinden daha yaşlı, daha yorgun görünüyor.\n\n" +
      "Ateşin bir yanında Nare ve Kuzgun, öbür yanında Elvan. Aranızdaki boşluk bir kılıç boyu.\n\n" +
      "\"Yirmi iki yıldır Tarikat'tayım,\" diyor Elvan, kimseye bakmadan. \"Yirmi iki yıldır bize mühürlülerin küllenip canavara döneceği öğretildi. On iki mühürlüyü kendi elimle kuleye götürdüm. Hiçbirinin küllendiğini görmedim. Ama hiçbirini bir daha da görmedim.\"\n\n" +
      "Kuzgun ateşe bir dal atıyor. \"Ne güzel,\" diyor. \"Herkesin birini bir yere götürdüğü bir dünya.\"",
    onEnter: [
      { type: "flag", flag: "elvan-katildi" },
      { type: "journal", category: "npc", title: "Elvan", content: "Şafak Tarikatı'nın şövalyesi. Yirmi iki yıldır mühürlüleri kuleye götürmüş; hiçbirini bir daha görmemiş. Şimdi bizimle yürüyor — ama neden, henüz tam bilmiyorum." },
    ],
    choices: [
      {
        id: "elvan", label: "Elvan'a neden Tarikat'a girdiğini sor", once: true,
        text: "\"Kül Kral'ı anlatırlardı bize,\" diyor. \"Yedi şehri yakan tiranı. Benim köyüm yedi şehirden birinin yerine kurulmuştu; tarlalarımızdan hâlâ kararmış kemikler çıkardı. Tarikat, o ateşin bir daha yakılmaması için var. Ben de onun için varım.\" Kılıcının kabzasındaki eski bir ipek kurdeleyi parmaklarıyla düzeltiyor. \"Ya da öyle sanıyordum.\"",
        effects: [{ type: "flag", flag: "elvan-bag-2" }],
      },
      {
        id: "nare-elvan", label: "Nare ile Elvan'ın arasındaki gerginliği yumuşatmaya çalış", once: true, hint: "İkna",
        check: {
          kind: "check", skill: "persuasion", dc: 12,
          success: { text: "Nare'yi ateşin öbür yanına, Elvan'ın yanına oturtuyorsun. Bir süre ikisi de konuşmuyor. Sonra Elvan çantasından bir merhem çıkarıp Nare'nin kolundaki yanıklara sürüyor. \"Annem yapardı,\" diyor. Nare ilk kez ona gülümsüyor.", effects: [{ type: "flag", flag: "nare-elvan-baris" }, { type: "flag", flag: "elvan-bag-2" }] },
          failure: { text: "\"O beni kuleye götürmek istiyordu,\" diyor Nare. \"Ve hâlâ isteyebilir.\" Elvan cevap vermiyor. Sessizlik daha da büyüyor." },
        },
      },
      {
        id: "kuzgun", label: "Kuzgun'a kadırgadaki kesik zinciri sor", requires: { flag: "kadirga-kesik" }, once: true,
        text: "Kuzgun'un yüzündeki gülüş donuyor. Sonra gözlerini ateşten kaldırıp sana bakıyor — ilk kez maskesiz. \"Evet,\" diyor. \"Zinciri ben kestim. Bir kum seddi gördüm ve dümeni bıraktım. Gemi Anzara'ya varsaydı hepimiz… Neyse. Varmadı.\" Bir an duruyor. \"Bunu kimseye söyleme. Lütfen.\"\n\nNeden 'lütfen' dediğini anlamıyorsun. Ama bir sır taşıdığını anlıyorsun.",
        effects: [{ type: "flag", flag: "kuzgun-bag-2" }, { type: "flag", flag: "kuzgun-zincir-itiraf" }],
      },
      { id: "koy", label: "Sabah Sazköy'e geri dön", goto: "sazkoy" },
      { id: "yola", label: "Uyu. Yarın yol ayrımı var.", goto: "yol-ayrimi" },
    ],
  },
  {
    id: "yol-ayrimi",
    title: "Üç Yol",
    location: "Sazköy'ün doğusu, yol ayrımı",
    place: "sazkoy",
    mood: "calm",
    lighting: "bright",
    timeOfDay: "morning",
    weather: "clear",
    sound: "forest-day",
    text:
      "Sabah, Anzara'ya giden üç yolun ayrıldığı yerde duruyorsunuz. Eski bir yol taşı, üç kola üç ok:\n\n" +
      "**Kemerli Köprü** — kral yolu, en kısa ve en kalabalık. Köprüde yüzü örtülü adamların geçiş parası aldığı söyleniyor.\n\n" +
      "**Eski Kral Yolu** — Kül Kral'ın taş yolu; yıkık heykeller ve Yanık Manastır'dan geçer. Kimse oradan geçmez.\n\n" +
      "**Sisli Bataklık** — kuzeyden, cadıların ülkesinden. Yolu olmayan yol.\n\n" +
      "Taşın dibinde biri, çiçeklerle küçük bir mezar yapmış. Üstüne bir mühür çizmiş.",
    choices: [
      { id: "kopru", label: "Kemerli Köprü'ye git", effects: [{ type: "reveal", location: "kemerli-kopru", level: "known" }], goto: "kopru" },
      { id: "kral", label: "Eski Kral Yolu'na git", effects: [{ type: "reveal", location: "kral-yolu", level: "known" }], goto: "kral-yolu" },
      { id: "bataklik", label: "Sisli Bataklık'a git", requires: { notFlag: "bataklik-goruldu" }, goto: "bataklik" },
      {
        id: "birak", label: "Hepsini bırak. Güneye, mühürsüz bir hayata kaç.",
        text: "Yol taşına sırtını dönüyorsun. Kuzgun bir an sana bakıyor, sonra omuz silkip peşinden geliyor. Nare ve Elvan gelmiyor.",
        goto: "son-kacak",
      },
    ],
  },
];
