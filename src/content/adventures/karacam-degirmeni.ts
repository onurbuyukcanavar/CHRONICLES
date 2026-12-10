// "Karaçam Değirmeni" — CHRONICLES için yazılmış özgün hazır macera (SRD dışı kitap içeriği kullanılmaz).
// Yalnızca SRD 5.2 canavarları (kurt, haydut, goblin savaşçı, iskelet, zombi) ve SRD eşyaları kullanır.
import type { AdventureModule } from "@/engine/gamebook";

export const KARACAM_DEGIRMENI: AdventureModule = {
  key: "karacam-degirmeni",
  title: "Karaçam Değirmeni",
  summary:
    "Karaçam köyünün değirmencisi ve ailesi üç gündür kayıp. Geceleri, suyu kurumuş derenin kıyısındaki eski değirmenin çarkı kendi kendine dönüyor. Köy muhtarı yardım arıyor.",
  levelRange: [1, 3],
  estimatedMinutes: 40,
  world: "karacam-vadisi",
  start: "koy",
  scenes: [
    {
      id: "koy",
      illustration: "karacam-koy",
      title: "Karaçam Köyü",
      location: "Karaçam köy meydanı",
      place: "karacam-koyu", weather: "wind", temperature: "cold", sound: "village-evening",
      mood: "tense",
      lighting: "dim",
      timeOfDay: "dusk",
      text:
        "Güneş Karaçam ormanının ardına çekilirken köy meydanında kimse oyalanmıyor. Kapılar erkenden sürgüleniyor, pencerelerde mumlar titriyor.\n\n" +
        "Muhtar Selvi Hanım seni kuyunun başında karşılıyor. Sesi yorgun: \"Değirmenci Davut, karısı ve kızı Leyla üç gündür ortada yok. Değirmen dere kuruduğundan beri durmuştu… ama iki gecedir çarkı dönüyor. Gıcırtısı buraya kadar geliyor.\" Eline elli altınlık bir kese tutuşturmaya çalışıyor: \"Onları bulursan bu senin.\"\n\n" +
        "Uzakta, ormanın derinliklerinden ağır, ritmik bir gıcırtı yükseliyor.",
      onEnter: [
        { type: "reveal", location: "cinarli", level: "discovered" }, { type: "reveal", location: "yorgun-kaz", level: "discovered" }, { type: "reveal", location: "karacam-ormani", level: "discovered" }, { type: "reveal", location: "degirmen", level: "discovered" },
        { type: "journal", category: "quest-start", title: "Kayıp değirmenci", content: "Muhtar Selvi, değirmenci Davut ve ailesinin üç gündür kayıp olduğunu söyledi. Kuru derenin yanındaki eski değirmenin çarkı geceleri kendi kendine dönüyor. Ödül: 50 altın." },
      ],
      choices: [
        { id: "meyhane", label: "Yorgun Kaz meyhanesine uğra ve dedikodu topla", goto: "meyhane" },
        { id: "ev", label: "Davut'un evini incele", goto: "davut-evi" },
        { id: "yola", label: "Vakit kaybetmeden orman yoluna çık", goto: "orman-yolu" },
      ],
    },
    {
      id: "meyhane",
      title: "Yorgun Kaz Meyhanesi",
      location: "Karaçam, Yorgun Kaz meyhanesi",
      place: "yorgun-kaz", temperature: "warm", sound: "tavern",
      mood: "calm",
      lighting: "dim",
      timeOfDay: "dusk",
      text:
        "İçerisi is ve arpa kokuyor. Birkaç oduncu ocak başında fısıldaşıyor; seni görünce susuyorlar. Meyhaneci Hamza bir bez parçasıyla aynı bardağı dakikalardır siliyor.\n\n" +
        "Tezgâhın arkasındaki rafta mühürlü, kırmızı bir şişe dikkatini çekiyor: bir şifacının hazırladığı iksir.",
      choices: [
        {
          id: "hamza",
          label: "Hamza'yı konuşmaya ikna et",
          hint: "İkna",
          once: true,
          check: {
            kind: "check",
            skill: "persuasion",
            dc: 12,
            success: {
              text: "Hamza bardağı bırakıp eğiliyor: \"Geçen hafta kukuletalı bir yabancı geldi. Bir fıçı lamba yağı aldı… bir de kasaptan ne kadar kemik varsa. Davut'la tartıştıklarını gördüm. Adam ona 'değirmenin altı senin değil' dedi.\"",
              effects: [
                { type: "flag", flag: "yabanci-bilgisi" },
                { type: "reveal", location: "degirmen", level: "known" },
                { type: "journal", category: "npc", title: "Kukuletalı yabancı", content: "Meyhaneci Hamza'ya göre kukuletalı bir yabancı lamba yağı ve kemik satın almış, Davut'la 'değirmenin altı' yüzünden tartışmış." },
                { type: "xp", amount: 25, reason: "Hamza'yı konuşturdun" },
              ],
            },
            failure: { text: "Hamza omuz silkiyor: \"Ben bir şey bilmem yolcu. Akşam akşam bela arama.\" Oduncular arkanı döndüğünde yeniden fısıldaşmaya başlıyor." },
          },
        },
        {
          id: "iksir",
          label: "Rafta duran iyileştirme iksirini satın al (50 altın)",
          once: true,
          requires: { minGold: 50 },
          text: "Hamza şişeyi sana uzatırken ilk kez gülümsüyor: \"Umarım ihtiyacın olmaz.\"",
          effects: [{ type: "gold", amount: -50 }, { type: "item", key: "potion-of-healing" }],
        },
        { id: "ev", label: "Davut'un evine git", goto: "davut-evi" },
        { id: "yola", label: "Orman yoluna çık", goto: "orman-yolu" },
      ],
    },
    {
      id: "davut-evi",
      title: "Değirmencinin Evi",
      location: "Karaçam, Davut'un evi",
      place: "karacam-koyu", temperature: "cold",
      mood: "mysterious",
      lighting: "dark",
      timeOfDay: "night",
      text:
        "Kapı aralık. İçeride masa devrilmiş, un çuvalları yarılmış; beyaz toz döşemeye dağılmış. Ocak çoktan sönmüş. Yatağın yanında bir çocuk oyuncağı — tahtadan oyulmuş küçük bir değirmen — yere düşmüş.\n\n" +
        "Burada aceleyle ve zorla çıkarılan insanların izleri var.",
      choices: [
        {
          id: "arastir",
          label: "Evi dikkatlice araştır",
          hint: "Araştırma",
          once: true,
          check: {
            kind: "check",
            skill: "investigation",
            dc: 13,
            success: {
              text: "Devrilmiş masanın çekmecesinde, aceleyle karalanmış bir not buluyorsun: \"Değirmen taşının altında bir kapak var. Dedem 'oraya inme' derdi. O adam aşağıda bir şey arıyor. Selvi'ye söylemeliyim…\"",
              effects: [
                { type: "flag", flag: "gizli-kapak" }, { type: "reveal", location: "kemik-mahzeni", level: "discovered" },
                { type: "journal", category: "discovery", title: "Davut'un notu", content: "Davut'un notuna göre değirmen taşının altında gizli bir kapak var ve kukuletalı adam aşağıda bir şey arıyor." },
                { type: "xp", amount: 25, reason: "Davut'un notunu buldun" },
              ],
            },
            failure: { text: "Her yeri karıştırıyorsun ama dağınıklığın içinde anlamlı bir şey seçemiyorsun." },
          },
        },
        {
          id: "iz",
          label: "Döşemedeki un tozunda iz ara",
          hint: "Algı",
          once: true,
          check: {
            kind: "check",
            skill: "perception",
            dc: 12,
            success: {
              text: "Unun üzerinde küçük, çıplak ayak izleri — insan değil, goblin. Kapıya doğru sürüklenme izleri. Döşeme tahtalarından birinin altında da Davut'un sakladığı birkaç altın parlıyor.",
              effects: [
                { type: "flag", flag: "goblin-izleri" },
                { type: "gold", amount: 10 },
                { type: "journal", category: "discovery", title: "Goblin izleri", content: "Davut'un evinde goblin ayak izleri ve sürüklenme izleri buldum. Aileyi goblinler kaçırmış olabilir." },
              ],
            },
            failure: { text: "Toz o kadar karışık ki izleri ayırt edemiyorsun." },
          },
        },
        { id: "yola", label: "Orman yoluna çık", goto: "orman-yolu" },
      ],
    },
    {
      id: "orman-yolu",
      checkpoint: true,
      title: "Karaçam Ormanı",
      location: "Değirmene giden orman yolu",
      place: "karacam-ormani", weather: "fog", temperature: "cold", visibility: "limited", sound: "forest-night",
      mood: "dangerous",
      lighting: "dark",
      timeOfDay: "night",
      text:
        "Yol, birbirine dolanmış kara çamların arasından kıvrılarak ilerliyor. Ay ışığı dallardan güçlükle sızıyor. Bir süre sonra soluk soluğa bir sessizlik çöküyor ormana.\n\n" +
        "Sonra sol yanından bir uluma yükseliyor. Ardından bir tane daha — bu kez çok daha yakından.",
      onEnter: [{ type: "reveal", location: "kuru-dere-koprusu", level: "discovered" }, { type: "reveal", location: "kartal-tepesi", level: "discovered" }],
      choices: [
        {
          id: "gizlen",
          label: "Rüzgârın altında kalıp sessizce ilerle",
          hint: "Gizlilik",
          check: {
            kind: "check",
            skill: "stealth",
            dc: 12,
            success: { text: "Nefesini tutup ağaçların gölgesinde ilerliyorsun. Kurtlar kokunu alamadan uzaklaşıyorsun.", goto: "dere-gecidi" },
            failure: { text: "Ayağının altında kuru bir dal çatırdıyor. Çalıların arasında iki çift göz parlıyor.", goto: "kurt-saldirisi" },
          },
        },
        {
          id: "kestirme",
          label: "Yoldan ayrılıp tepe üzerinden kestirme bul",
          hint: "Hayatta Kalma",
          check: {
            kind: "check",
            skill: "survival",
            dc: 13,
            success: { text: "Yosunlu kayalardan ve geyik patikalarından yolunu buluyorsun. Değirmenin arkasındaki tepeye çıkıyorsun.", goto: "kestirme", effects: [{ type: "xp", amount: 25, reason: "Kestirmeyi buldun" }] },
            failure: { text: "Patika seni bir çukura çıkarıyor — ve kurtların tam ortasına.", goto: "kurt-saldirisi" },
          },
        },
        { id: "mesale", label: "Meşale yak ve dosdoğru ilerle", text: "Alev etrafını aydınlatıyor — ama seni de görünür kılıyor.", goto: "kurt-saldirisi" },
      ],
    },
    {
      id: "kurt-saldirisi",
      illustration: "karacam-kurtlar",
      title: "Kurt Sürüsü",
      location: "Karaçam Ormanı",
      place: "karacam-ormani", weather: "fog", visibility: "limited",
      mood: "combat",
      lighting: "dark",
      timeOfDay: "night",
      text: "İki zayıf, aç kurt sağından ve solundan çıkıyor. Dişlerini gösterip etrafında daire çiziyorlar. Birinin boynunda yeşilimsi bir pas lekesi gibi bir iz var — sanki bir şey onları buraya sürmüş.",
      choices: [
        {
          id: "savas",
          label: "Silahını çek ve savaş",
          combat: {
            monsters: [{ key: "wolf", count: 2 }],
            victory: { text: "Son kurt da yere yığılıyor. Orman yeniden sessizliğe gömülüyor.", goto: "dere-gecidi" },
            defeat: { text: "Dişler, toprak, karanlık…", goto: "yarali-uyanis" },
            flee: { text: "Sırtını bir ağaca vererek geri çekiliyor, sonra koşuyorsun. Kurtlardan biri bacağını sıyırıyor.", effects: [{ type: "damage", dice: "1d4", damageType: "piercing", reason: "Kaçarken kurt ısırığı" }], goto: "dere-gecidi" },
          },
        },
      ],
    },
    {
      id: "yarali-uyanis",
      title: "Avcının Kulübesi",
      location: "Ormandaki avcı kulübesi",
      place: "avci-kulubesi", temperature: "warm",
      mood: "calm",
      lighting: "dim",
      timeOfDay: "dawn",
      text:
        "Kekik ve duman kokusuyla uyanıyorsun. Yaraların temiz bezlerle sarılmış. Ateşin başında, gri saçlarını örmüş bir kadın yay kirişi değiştiriyor.\n\n" +
        "\"Adım Ayşe,\" diyor gözünü işinden ayırmadan. \"Seni yol kenarında buldum. Şanslısın. Bu ormanda son zamanlarda ölüler bile rahat durmuyor.\"",
      onEnter: [{ type: "heal", dice: "1d8+2", reason: "Ayşe yaralarını sardı" }],
      choices: [
        {
          id: "sor",
          label: "Ayşe'ye değirmeni sor",
          once: true,
          text: "Ayşe kaşlarını çatıyor: \"Değirmenin altında eski bir mezarlık var. Davut'un dedesi üstüne taşı oturtup kapatmıştı. Taşın altındaki kapağı ancak bilen bulur.\" Sonra kemerindeki şişeyi sana uzatıyor. \"Al. Benim kadar yaşlanmak istiyorsan lazım olur.\"",
          effects: [
            { type: "flag", flag: "gizli-kapak" }, { type: "reveal", location: "kemik-mahzeni", level: "discovered" },
            { type: "item", key: "potion-of-healing" },
            { type: "journal", category: "npc", title: "Avcı Ayşe", content: "Avcı Ayşe beni ormanda buldu ve yaralarımı sardı. Değirmenin altında eski bir mezarlık olduğunu, değirmen taşının altında bir kapak bulunduğunu söyledi." },
          ],
        },
        { id: "git", label: "Teşekkür et ve değirmene doğru yola çık", goto: "degirmen-onu" },
      ],
    },
    {
      id: "dere-gecidi",
      title: "Kuru Dere Köprüsü",
      location: "Değirmen deresi üzerindeki eski köprü",
      place: "kuru-dere-koprusu", weather: "wind",
      mood: "tense",
      lighting: "dim",
      timeOfDay: "night",
      text:
        "Ağaçlar açılıyor; önünde kurumuş bir dere yatağı ve üzerinde çürük tahtalı bir köprü. Köprünün başında, bir fener ışığında iki kişi zar atıyor: kaba deri zırhlı, kılıçlı iki haydut.\n\n" +
        "Biri ayağa kalkıp kılıcını omzuna yaslıyor: \"Geçiş ücreti on altın, yabancı. Değirmene gidenden yirmi.\"",
      choices: [
        { id: "ode", label: "On altını öde ve geç", requires: { minGold: 10 }, text: "Haydut altınları dişleyip kenara çekiliyor: \"Akıllı adam. Değirmene yaklaşma ama, duydun mu?\"", effects: [{ type: "gold", amount: -10 }], goto: "degirmen-onu" },
        {
          id: "sor",
          label: "\"Kukuletalı adam size ne kadar ödedi?\" diye sor",
          requires: { flag: "yabanci-bilgisi" },
          once: true,
          text: "Haydutlar bakışıyor. Uzun olanı kıkırdıyor: \"Kemikçi mi? Yolu boş tutalım diye günde beş altın veriyor. Gece değirmenden gelen sesler bizi ilgilendirmez.\" Kemikçi… bir ölü çağırıcı.",
          effects: [
            { type: "flag", flag: "haydut-bilgisi" },
            { type: "journal", category: "discovery", title: "Kemikçi", content: "Haydutlar, kukuletalı yabancıya 'Kemikçi' dediklerini ve yolu boş tutmaları için onlara para ödediğini söyledi. Bir ölü çağırıcı olabilir." },
          ],
        },
        {
          id: "korkut",
          label: "Onları korkutup yolundan çekil diye emret",
          hint: "Gözdağı",
          check: {
            kind: "check",
            skill: "intimidation",
            dc: 13,
            success: { text: "Sesinin tonu ve bakışların yetiyor. Haydutlar fenerlerini alıp karanlığa karışıyor.", effects: [{ type: "xp", amount: 25, reason: "Haydutları savdın" }], goto: "degirmen-onu" },
            failure: { text: "Kahkahalarla kılıçlarını çekiyorlar.", goto: "haydut-kavgasi" },
          },
        },
        { id: "saldir", label: "Silahını çek", goto: "haydut-kavgasi" },
      ],
    },
    {
      id: "haydut-kavgasi",
      title: "Köprüde Çatışma",
      location: "Kuru Dere Köprüsü",
      place: "kuru-dere-koprusu", weather: "wind",
      mood: "combat",
      lighting: "dim",
      timeOfDay: "night",
      text: "Fener devriliyor, ışık köprü tahtalarına dökülüyor. İki haydut iki yandan üzerine yürüyor.",
      choices: [
        {
          id: "savas",
          label: "Savaş",
          combat: {
            monsters: [{ key: "bandit", count: 2 }],
            victory: {
              text: "Haydutların ceplerinden birkaç altın ve buruşuk bir not çıkıyor: \"Gece yarısından sonra köprüyü kimse geçmeyecek. — K.\"",
              effects: [{ type: "gold", amount: 15 }, { type: "flag", flag: "haydut-bilgisi" }],
              goto: "degirmen-onu",
            },
            defeat: { text: "Bir kılıç kabzası şakağına iniyor…", goto: "yarali-uyanis" },
            flee: { text: "Dere yatağına atlayıp karanlığa karışıyorsun ve tepeye tırmanıyorsun.", goto: "kestirme" },
          },
        },
      ],
    },
    {
      id: "kestirme",
      title: "Değirmenin Arkası",
      location: "Değirmenin arkasındaki tepe",
      place: "kartal-tepesi", weather: "wind", temperature: "cold",
      mood: "mysterious",
      lighting: "dark",
      timeOfDay: "midnight",
      text:
        "Tepeden değirmeni görüyorsun: taş gövdeli, üç katlı, damı yarı çökmüş. Kuru derede su olmadığı halde dev çark ağır ağır dönüyor; her dönüşte kanatlarından yeşil bir ışık damlıyor.\n\n" +
        "Arka duvarda, ikinci katta açık bir pencere var. Duvar eski ama taşları çıkıntılı.",
      choices: [
        {
          id: "tirman",
          label: "Duvara tırmanıp pencereden gir",
          hint: "Atletizm",
          check: {
            kind: "check",
            skill: "athletics",
            dc: 12,
            success: { text: "Parmak uçlarını taşların arasına sokarak tırmanıyorsun ve sessizce pencereden içeri süzülüyorsun.", effects: [{ type: "flag", flag: "arkadan-girdi" }], goto: "degirmen-ici" },
            failure: { text: "Bir taş yerinden oynuyor ve sırt üstü yere düşüyorsun. Gürültüyü duyan biri olmasın diye öne dolaşıyorsun.", effects: [{ type: "damage", dice: "1d6", damageType: "bludgeoning", reason: "Duvardan düştün" }], goto: "degirmen-onu" },
          },
        },
        { id: "dolas", label: "Ön tarafa dolaş", goto: "degirmen-onu" },
      ],
    },
    {
      id: "degirmen-onu",
      checkpoint: true,
      illustration: "karacam-degirmen",
      title: "Değirmenin Kapısı",
      location: "Karaçam Değirmeni, ön avlu",
      place: "degirmen", temperature: "cold",
      mood: "eerie",
      lighting: "dim",
      timeOfDay: "midnight",
      text:
        "Değirmenin kapısının önünde iki goblin, mızraklarına yaslanmış uyuklamaya çalışıyor. Sıskalar; kaburgaları paçavralarının altından sayılıyor. Kapının ardından taşların öğütme sesi ve tuhaf, boğuk bir ilahi geliyor.\n\n" +
        "Goblinlerden biri burnunu çekip havayı kokluyor.",
      choices: [
        {
          id: "sizmak",
          label: "Gölgelerden kapıya süzül",
          hint: "Gizlilik",
          check: {
            kind: "check",
            skill: "stealth",
            dc: 13,
            success: { text: "Goblinlerin arkasından geçip kapıyı aralıyor ve içeri giriyorsun.", goto: "degirmen-ici" },
            failure: { text: "Goblin cırlıyor: \"Etli şey geldi!\" Mızraklar sana dönüyor.", goto: "goblin-kavgasi" },
          },
        },
        {
          id: "rusvet",
          label: "Goblinlere altın uzat ve yol iste (5 altın)",
          requires: { minGold: 5 },
          once: true,
          text: "Goblinler altına bakıyor, sonra birbirlerine. Biri fısıldıyor: \"Kemik-adam bize yemek vermiyor. Sadece emir. Sen geç. Biz hiç görmedik.\" Altınları kapıp ormana koşuyorlar.",
          effects: [
            { type: "gold", amount: -5 },
            { type: "flag", flag: "goblin-dost" },
            { type: "journal", category: "decision", title: "Aç goblinler", content: "Değirmenin kapısındaki goblinler Kemikçi'nin hizmetinde aç bırakılmıştı. Onlara altın verdim, kaçtılar." },
          ],
          goto: "degirmen-ici",
        },
        {
          id: "mola",
          label: "Ağaçların arasına çekilip kısa bir mola ver",
          once: true,
          text: "Değirmenin görüş alanından çıkıp bir kayanın dibinde soluklanıyorsun. Yaralarını sarıp mataradan bir yudum alıyorsun. Goblinler hâlâ uyukluyor.",
          effects: [{ type: "heal", dice: "1d10+2", reason: "Kısa mola" }],
        },
        { id: "saldir", label: "Saldır", goto: "goblin-kavgasi" },
      ],
    },
    {
      id: "goblin-kavgasi",
      title: "Avluda Çatışma",
      location: "Karaçam Değirmeni, ön avlu",
      place: "degirmen",
      mood: "combat",
      lighting: "dim",
      timeOfDay: "midnight",
      text: "Goblinler çığlık atarak mızraklarını savuruyor. Çarkın yeşil ışığı yüzlerine ürkütücü gölgeler düşürüyor.",
      choices: [
        {
          id: "savas",
          label: "Savaş",
          combat: {
            monsters: [{ key: "goblin-warrior", count: 2 }],
            victory: { text: "İkinci goblin de yere düşüyor. Kapı artık önünde.", goto: "degirmen-ici" },
            defeat: { text: "Mızrak sapı başına iniyor ve dünya kararıyor.", goto: "esir" },
            flee: { text: "Avludan geri çekilip tepeye kaçıyorsun.", goto: "kestirme" },
          },
        },
      ],
    },
    {
      id: "esir",
      illustration: "karacam-esir",
      title: "Ambar",
      location: "Değirmenin ambarı",
      place: "degirmen",
      mood: "somber",
      lighting: "dark",
      timeOfDay: "midnight",
      text:
        "Kendine geldiğinde bilekleri bağlı halde un çuvallarının arasındasın. Yanında, aynı şekilde bağlanmış on yaşlarında bir kız çocuğu sessizce ağlıyor. \"Ben Leyla,\" diye fısıldıyor. \"Annemle babamı aşağı götürdüler. Kemik-adam onları… ayağa kaldıracakmış.\"",
      onEnter: [
        { type: "flag", flag: "leyla-bulundu" },
        { type: "journal", category: "npc", title: "Leyla", content: "Davut'un kızı Leyla'yı değirmenin ambarında buldum. Ailesi aşağıdaki mezarlığa götürülmüş." },
      ],
      choices: [
        {
          id: "coz",
          label: "İpleri gevşetmeye çalış",
          hint: "El Çabukluğu",
          check: {
            kind: "check",
            skill: "sleightOfHand",
            dc: 12,
            success: { text: "Düğüm sonunda çözülüyor. Leyla'yı da serbest bırakıyorsun. \"Kapak değirmen taşının altında,\" diyor, \"seni götürürüm.\"", effects: [{ type: "flag", flag: "gizli-kapak" }, { type: "reveal", location: "kemik-mahzeni", level: "discovered" }], goto: "degirmen-ici" },
            failure: { text: "İpler bileklerini kesiyor ama sonunda gevşiyor. Leyla'yı da çözüp ambardan çıkıyorsunuz.", effects: [{ type: "damage", dice: "1d4", damageType: "slashing", reason: "İpler bileklerini kesti" }], goto: "degirmen-ici" },
          },
        },
      ],
    },
    {
      id: "degirmen-ici",
      title: "Değirmenin İçi",
      location: "Karaçam Değirmeni, öğütme odası",
      place: "degirmen",
      mood: "eerie",
      lighting: "dim",
      timeOfDay: "midnight",
      text:
        "Öğütme odası un yerine gri bir tozla kaplı — ince öğütülmüş kemik. Kocaman değirmen taşı kendi kendine dönüyor; çarkın ışığı mil boyunca aşağı, taşın altına akıyor. Ayaklarının altından, döşemenin derinliklerinden boğuk bir ilahi yükseliyor.\n\n" +
        "Köşede, üzerinde Davut'un mührü olan sandıklar ve çuvallar duruyor.",
      choices: [
        { id: "kapak", label: "Davut'un sözünü ettiği kapağı aç", requires: { flag: "gizli-kapak" }, text: "Taşın kenarındaki demir halkayı buluyorsun. Kapak gıcırdayarak açılıyor; aşağı inen taş basamaklar karanlığa gömülüyor.", goto: "mahzen-kapisi" },
        {
          id: "ara",
          label: "Taşın çevresini incele",
          hint: "Araştırma",
          once: true,
          check: {
            kind: "check",
            skill: "investigation",
            dc: 12,
            success: { text: "Kemik tozunun bir yerde çöktüğünü fark ediyorsun: altında bir kapak var!", goto: "mahzen-kapisi" },
            failure: { text: "Toz ve gölgeler dışında bir şey göremiyorsun." },
          },
        },
        {
          id: "sandik",
          label: "Sandıkları karıştır",
          once: true,
          text: "Çuvalların arasında Davut'un erzak sandığını buluyorsun. İçinde bir iyileştirme iksiri ve birkaç gümüş eşya var.",
          effects: [{ type: "item", key: "potion-of-healing" }, { type: "gold", amount: 8 }],
        },
        {
          id: "kaldir",
          label: "Değirmen taşını omuzlayıp durdurmaya çalış",
          hint: "Atletizm",
          check: {
            kind: "check",
            skill: "athletics",
            dc: 14,
            success: { text: "Taşı durdurup kenara itiyorsun; altında bir kapak beliriyor.", effects: [{ type: "xp", amount: 25, reason: "Değirmen taşını durdurdun" }], goto: "mahzen-kapisi" },
            failure: { text: "Taş seni savuruyor ama döndükçe altındaki kapağın kenarını açığa çıkarıyor. Kolun sızlayarak kapağı açıyorsun.", effects: [{ type: "damage", dice: "1d6", damageType: "bludgeoning", reason: "Değirmen taşı seni savurdu" }], goto: "mahzen-kapisi" },
          },
        },
      ],
    },
    {
      id: "mahzen-kapisi",
      checkpoint: true,
      illustration: "karacam-mahzen",
      title: "Mezar Basamakları",
      location: "Değirmenin altındaki dar merdiven",
      place: "kemik-mahzeni", visibility: "poor", sound: "crypt",
      mood: "dangerous",
      lighting: "dark",
      timeOfDay: "midnight",
      text: "Basamaklar nemli ve kaygan. Duvarlarda eski mezar nişleri var; çoğu boş. İlahi artık çok yakın. Basamakların ortasındaki taşlardan biri ötekilerden biraz daha yüksekte duruyor.",
      choices: [
        {
          id: "dikkat",
          label: "Her adımda zemini kontrol ederek in",
          hint: "Algı",
          check: {
            kind: "check",
            skill: "perception",
            dc: 13,
            success: { text: "Yüksek taşın bir basınç plakası olduğunu fark edip üzerinden atlıyorsun.", effects: [{ type: "xp", amount: 25, reason: "Tuzağı fark ettin" }], goto: "kript" },
            failure: { text: "Taş ayağının altında çöküyor. Duvardaki deliklerden paslı oklar fışkırıyor!", effects: [{ type: "damage", dice: "2d4", damageType: "piercing", reason: "Ok tuzağı" }], goto: "kript" },
          },
        },
      ],
    },
    {
      id: "kript",
      illustration: "karacam-kript",
      title: "Kemik Mahzeni",
      location: "Değirmenin altındaki eski mezarlık",
      place: "kemik-mahzeni", sound: "crypt",
      mood: "eerie",
      lighting: "dim",
      timeOfDay: "midnight",
      text:
        "Tavanı alçak, yuvarlak bir mahzen. Ortada, kemik tozuyla çizilmiş bir çemberin içinde kukuletalı bir adam diz çökmüş ilahi okuyor. Çemberin dışında Davut ve karısı zincirlenmiş; baygınlar ama nefes alıyorlar.\n\n" +
        "Adamın iki yanında ayakta duranlar artık insan değil: biri paslı kılıçlı bir iskelet, diğeri yarı çürümüş bir zombi. Kemikçi başını kaldırıyor. \"Bir ruh daha,\" diye fısıldıyor. \"Ne güzel.\"",
      choices: [
        {
          id: "ikna",
          label: "\"Haydutların seni satacak. Bu iş bitti, Kemikçi.\"",
          hint: "İkna",
          requires: { flag: "haydut-bilgisi" },
          once: true,
          check: {
            kind: "check",
            skill: "persuasion",
            dc: 15,
            success: { text: "Kemikçi'nin ilahisi kesiliyor. Gözlerinde ilk kez korku var. Asası elinden düşüyor ve ölüler bir anda toza dönüşüyor.", goto: "teslim" },
            failure: { text: "\"Yalan!\" Kemikçi asasını kaldırıyor ve ölüler sana dönüyor." },
          },
        },
        {
          id: "cember",
          label: "Kemik çemberini bozmaya çalış",
          hint: "Arkana",
          once: true,
          check: {
            kind: "check",
            skill: "arcana",
            dc: 13,
            success: { text: "Çemberin bir rünini ayağınla dağıtıyorsun. Zombi sarsılıp bir kemik yığınına dönüşüyor! Kemikçi öfkeyle bağırıyor.", effects: [{ type: "xp", amount: 50, reason: "Ritüeli bozdun" }], goto: "kript-zayif" },
            failure: { text: "Çemberin enerjisi seni geri itiyor; parmakların uyuşuyor.", effects: [{ type: "damage", dice: "1d6", damageType: "necrotic", reason: "Ritüel çemberi" }] },
          },
        },
        {
          id: "savas",
          label: "Ölülerle savaş",
          combat: {
            monsters: [{ key: "skeleton", count: 1 }, { key: "zombie", count: 1 }],
            victory: { text: "Son ölü de yere yığılınca Kemikçi'nin ritüeli çöküyor. Adam merdivenlere doğru kaçarken tökezliyor ve yakalanıyor.", goto: "zafer" },
            defeat: { goto: "yenilgi-sonu" },
            flee: { text: "Merdivenlere koşup kapağı arkandan kapatıyorsun.", goto: "kacis-sonu" },
          },
        },
      ],
    },
    {
      id: "kript-zayif",
      title: "Bozulan Ritüel",
      location: "Değirmenin altındaki eski mezarlık",
      place: "kemik-mahzeni", sound: "crypt",
      mood: "combat",
      lighting: "dim",
      timeOfDay: "midnight",
      text: "Çember yarı yarıya karardı. Geriye yalnızca paslı kılıcını kaldıran iskelet kaldı; Kemikçi onun arkasına sinmiş, titreyen elleriyle yeni bir büyü çizmeye çalışıyor.",
      choices: [
        {
          id: "savas",
          label: "İskeletle savaş",
          combat: {
            monsters: [{ key: "skeleton", count: 1 }],
            victory: { text: "İskelet dağılınca Kemikçi asasını bırakıp ellerini kaldırıyor.", goto: "zafer" },
            defeat: { goto: "yenilgi-sonu" },
            flee: { text: "Merdivenlere koşup kapağı arkandan kapatıyorsun.", goto: "kacis-sonu" },
          },
        },
      ],
    },
    {
      id: "teslim",
      illustration: "karacam-safak",
      title: "Kemikçi'nin Teslimi",
      location: "Karaçam köyü",
      place: "karacam-koyu",
      mood: "festive",
      lighting: "bright",
      timeOfDay: "dawn",
      text:
        "Kemikçi'yi bağlayıp Davut'u ve karısını uyandırıyorsun. Tek bir kılıç bile kalkmadan biten bu gece, köyde yıllarca anlatılacak.\n\n" +
        "Şafakla birlikte Karaçam'a dönüyorsunuz. Muhtar Selvi gözyaşlarını saklamaya çalışmadan keseyi eline bırakıyor. Değirmenin çarkı artık dönmüyor.",
      onEnter: [
        { type: "gold", amount: 50 },
        { type: "xp", amount: 150, reason: "Değirmenciyi kan dökmeden kurtardın" },
        { type: "journal", category: "quest-complete", title: "Karaçam Değirmeni — barışçıl son", content: "Kemikçi'yi ikna ederek teslim aldım; Davut ve ailesi kurtuldu. Muhtar Selvi 50 altınlık ödülü verdi." },
      ],
      choices: [],
      ending: { kind: "victory", title: "Barışçıl Zafer" },
    },
    {
      id: "zafer",
      illustration: "karacam-veda",
      title: "Şafakta Dönüş",
      location: "Karaçam köyü",
      place: "karacam-koyu",
      mood: "festive",
      lighting: "bright",
      timeOfDay: "dawn",
      text:
        "Zincirleri kırıp Davut'u ve karısını kendine getiriyorsun. Leyla'yı da bulup ailesine kavuşturduğunda değirmenci ağlayarak elini sıkıyor.\n\n" +
        "Karaçam'a döndüğünüzde bütün köy meydanda. Kemikçi'yi muhtarın ambarına kapatıyorlar; Selvi Hanım vaat ettiği keseyi sana veriyor. O gece değirmenden hiçbir ses gelmiyor.",
      onEnter: [
        { type: "gold", amount: 50 },
        { type: "xp", amount: 100, reason: "Değirmenciyi ve ailesini kurtardın" },
        { type: "journal", category: "quest-complete", title: "Karaçam Değirmeni", content: "Kemikçi'nin ölüleri yenildi, Davut ve ailesi kurtarıldı. Muhtar Selvi 50 altınlık ödülü verdi." },
      ],
      choices: [],
      ending: { kind: "victory", title: "Zafer" },
    },
    {
      id: "kacis-sonu",
      title: "Yarım Kalan Görev",
      location: "Karaçam Ormanı",
      place: "karacam-ormani",
      mood: "somber",
      lighting: "dim",
      timeOfDay: "dawn",
      text:
        "Kapak arkanda kapanırken aşağıdaki ilahi yeniden yükseliyor. Sağ çıktın — ama Davut ve ailesi hâlâ orada.\n\n" +
        "Belki dinlenip güç toplayarak geri dönersin. Belki de Karaçam'ın değirmeni, köyün çocuklarına anlatılan bir korku hikâyesine dönüşür.",
      onEnter: [{ type: "journal", category: "failure", title: "Değirmenden kaçış", content: "Kemikçi'nin ölülerinden kaçtım. Davut ve ailesi hâlâ değirmenin altında." }],
      choices: [],
      ending: { kind: "neutral", title: "Kaçış" },
    },
    {
      id: "yenilgi-sonu",
      title: "Kemik Tozu",
      location: "Değirmenin altındaki eski mezarlık",
      place: "kemik-mahzeni",
      mood: "somber",
      lighting: "dark",
      timeOfDay: "midnight",
      text:
        "Soğuk taşa yığılırken son duyduğun Kemikçi'nin ilahisi oluyor.\n\n" +
        "Günler sonra seni değirmenin önünde, bilinçsiz ama nefes alır halde buluyorlar. Avcı Ayşe yaralarını sarıyor. Değirmenin çarkı ise hâlâ dönüyor…",
      onEnter: [{ type: "journal", category: "failure", title: "Mahzende yenilgi", content: "Kemikçi'nin ölülerine yenildim. Avcı Ayşe beni değirmenin önünde buldu." }],
      choices: [],
      ending: { kind: "defeat", title: "Yenilgi" },
    },
  ],
};
