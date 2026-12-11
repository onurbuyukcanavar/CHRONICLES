# CHRONICLES

Türkçe, D&D 2024 (SRD 5.2) uyumlu masaüstü RPG platformu. İki mod tek motor üzerinde çalışır:
**Solo Macera** (yapay zekâ Dungeon Master) ve **DM Stüdyosu** (insan DM araçları).

> Kurallar motoru deterministiktir; yapay zekâ yalnızca yorumlar ve anlatır. Her mekanik sonuç sunucudaki motor tarafından doğrulanır.

## Hızlı başlangıç

Gereksinimler: Node.js 22+, npm.

```powershell
npm install
copy .env.example .env        # APP_SECRET'i rastgele uzun bir değerle doldur
npm run db:push               # SQLite şemasını oluştur
npm run db:seed               # SRD içeriğini (eşya, büyü, canavar) yükle
npm run dev                   # http://localhost:3000
```

| Komut | Açıklama |
|---|---|
| `npm run dev` | Geliştirme sunucusu |
| `npm run build` / `npm start` | Üretim derlemesi |
| `npm test` | Vitest birim testleri (motor, AI araçları, tur döngüsü) |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run db:reset` | Veritabanını sıfırla ve yeniden tohumla |
| `npm run db:studio` | Prisma Studio |

## Canlı site ve bulut düzeni

- Canlı site: https://chronicles-ochre.vercel.app (Vercel, Frankfurt `fra1`)
- Veritabanı: Neon Postgres (Vercel Storage), bağlantılar `DATABASE_URL` / `DATABASE_URL_UNPOOLED`
- `main`'e her gönderim otomatik yayınlanır: `prisma migrate deploy` → SRD seed (idempotent) → `next build`
- Şema değişikliği: `npx prisma migrate dev --name <ad>` ile yeni migration oluştur ve commit'le; yayın uygular.
- Gizli anahtarlar yalnızca Vercel ortam değişkenlerindedir (`APP_SECRET` sensitive); depoya girmez.

## Masaüstü sürümü (Windows)

> Masaüstü paketi SQLite sürümüne bağlıdır ve `masaustu-v0.1.0` etiketinde sabittir.

`npm run package:win` → `release/CHRONICLES-Kurulum.zip`. Zip'i aç, **Kur.cmd**'ye çift tıkla: oyun
`%LOCALAPPDATA%\Programs\CHRONICLES` klasörüne kurulur (yönetici izni gerekmez), masaüstüne ve Başlat menüsüne
kısayollar eklenir. Paket Node.js çalışma ortamını içerir; ayrıca bir şey kurmak gerekmez.

- Oyun yalnızca bu bilgisayarda (`http://127.0.0.1:3737`) çalışan bir yerel sunucu olarak açılır ve varsayılan
  tarayıcıda gösterilir; internet gerekmez. Tamamen kapatmak için Başlat → CHRONICLES → *CHRONICLES'ı Kapat*.
- Kayıtlar `%LOCALAPPDATA%\CHRONICLES\data` içindedir (veritabanı + kuruluma özel gizli anahtar); yeni sürüm
  kurmak kayıtları silmez. Kaldırırken kayıtların silinip silinmeyeceği ayrıca sorulur.
- Geliştirme `.env` dosyası pakete girmez; paket betiği bunu ayrıca denetler.

## Macera modları ve yapay zekâ

Uygulama AI olmadan tamamen çalışır. **Solo Macera** iki moddan oluşur:

- **Hazır Macera (AI gerekmez):** CHRONICLES için yazılmış özgün maceralar (*Karaçam Değirmeni*, seviye 1–3,
  ~40 dk; *Kül Tacı*, seviye 1–4, ~100 dk). Seçimler, beceri kontrolleri, savaş, ödüller ve günlük oyun motoruyla çözülür.
- **Serbest Macera (AI DM):** Serbest metinle oynanır; anlatıcıyı Ayarlar'dan seçersin:
  - **Anthropic Claude:** `.env` içine `ANTHROPIC_API_KEY=...` ekle **veya** Ayarlar'dan kişisel anahtarını gir
    (AES-256-GCM ile şifrelenip sunucuda saklanır, tarayıcıya asla geri gönderilmez). Varsayılan model
    `claude-opus-5-5`; Sonnet 5.5 / Haiku 5.5 seçilebilir. Ret durumunda sunucu tarafı yedek model açıktır.
  - **Yerel model (Ollama, ücretsiz, anahtarsız):** [Ollama](https://ollama.com/download)'yı kur, araç çağırmayı
    destekleyen bir model indir (ör. `ollama pull qwen3:4b-instruct`; güçlü ekran kartında `qwen3:8b`), Ayarlar'dan
    "Yerel model (Ollama)" ve modeli seç. Yalnızca düşünen sürümler (ör. `qwen3:4b`, `*-thinking`) her yanıttan önce
    uzun uzun düşünür ve sıradan donanımda çok yavaştır; Ayarlar bunları işaretler. Açılıp kapatılabilen düşünme
    varsayılan olarak kapalıdır (`OLLAMA_THINK=1` açar).
    Sunucu varsayılan olarak `http://127.0.0.1:11434` adresine bağlanır; farklıysa `.env` içinde
    `OLLAMA_BASE_URL` (ve isteğe bağlı `OLLAMA_NUM_CTX`) ayarla. Küçük modeller Claude kadar tutarlı
    anlatamayabilir; zarları ve mekanikleri her durumda oyun motoru çözer.

  - **OpenAI:** `.env` içine `OPENAI_API_KEY=...` ekle ya da Ayarlar'dan kişisel anahtarını gir; modeli Ayarlar'dan seç.
    Aynı araç seti ve kural motoru kullanılır. Uyumlu bir ağ geçidi için `OPENAI_BASE_URL` ayarlanabilir.

## Kül Tacı (destansı hazır macera)

Velhan Toprakları'nda geçen, dört perdelik, 79 sahnelik özgün bir macera. Kendi dünyası (*Velhan*, 17 mekân, gizli
geçitler), kendi canavarları (Kül Tazısı, Küllenmiş, Kül Rahibi, Gümüş Muhafız, Sis Yılanı, Kül Şövalyesi, Kül Kral
Vahrâm) ve 13 yeni sahne eskizi vardır.

- **Yoldaşlar:** Nare (ölmekte olan yarı elf cadı kız), Kuzgun (sırrı olan hırsız), Elvan (inancı sarsılan şövalye).
  Her birinin bağı ayrı bayraklarla tutulur; kamp sohbetleri, itiraflar ve kararlar sonları değiştirir.
- **Gruplar:** Şafak Tarikatı, Kül Kardeşliği ya da Naip'in Gümüş Muhafızları; birine katılabilir ya da hiçbirine
  katılmadan kendi yolunu çizebilirsin. Her grubun kendi görevi ve finaldeki müttefik desteği vardır.
- **Sırlar:** üç büyük dönüm noktası; ipuçları birden çok yoldan (bataklık, manastır, köprü, saray) toplanır.
- **Sonlar:** dört zafer sonu, üç tarafsız son ve iki yenilgi sonu; epilog yaşadıklarına göre (kimi kurtardın, kimi
  kaybettin) kişiselleşir. Yedi kayıt noktası vardır.
- Baldur's Gate 3 gibi oyunlardan yalnızca tür ve yapı ilhamı alınmıştır (sırları olan yoldaşlar, kamp sohbetleri,
  grup seçimi); bütün karakterler, yerler ve metinler özgündür.

## Durum

- **Phase 0 — Temel altyapı:** tamamlandı
- **Phase 1 — Karakterler ve kurallar:** tamamlandı
- **Phase 2 — Solo Macera (Hazır Macera + AI DM), yerel model desteği ve Macera Günlüğü:** tamamlandı
- **Phase 3 — Dünya & Atmosfer:** tamamlandı (Dünya Kütüphanesi, harita düzenleyici, keşif ve sis perdesi, atmosfer motoru, üretken ses)
- **Phase 4 — DM Stüdyosu:** tamamlandı (Kampanya Oluşturucu, sahne grafiği ve Sahne Düzenleyici, koşullu geçişler ve olaylar, NPC/Görev yöneticileri, Karşılaşma Oluşturucu, Canlı DM Kontrolü)
- **Phase 5 — Macera Atölyesi & Ansiklopedi:** tamamlandı (AI önerileri önizle/düzenle/kabul et, dallanan A/B/C/D kararlar, doğrulama raporu, kendi canavarların, kodeks keşif düzeyleri, Dünya Ansiklopedisi, büyü ve eşya filtreleri)

## Kayıt noktaları (hazır maceralar)

- Macera başlarken ve önemli sahnelere ilk girişte ilerleme **otomatik kaydedilir** (Karaçam Değirmeni'nde orman yolu,
  değirmen önü ve mezar kapısı). DM Stüdyosu'nda sahne düzenleyicisindeki "Kayıt noktası" kutusuyla işaretlenir.
- Oyun ekranındaki **Kayıtlar** panelinden istediğin an elle kayıt alabilirsin (savaşta ve bilinçsizken alınamaz).
  Her türden en yeni üç kayıt saklanır.
- **Yenilgide** son ekranında "Son kayıttan devam et" düğmesi çıkar; karakter, eşyalar, altın, XP, büyü yuvaları,
  görevler ve NPC tutumları kayıttaki hâline döner. Haritada/kodekste öğrendiklerin ve günlüğün korunur.
- Zaferle biten maceradan ve karakter kayıttan sonra başka bir maceraya çıktıysa kayda dönülmez.

## Eskizler

- **Sahne eskizleri:** Karaçam Değirmeni'nin vurucu sahnelerinde (köy, kurt saldırısı, değirmen, kript, şafak) metnin
  yanında küçük bir kurşun kalem çizim görünür; tıklayınca büyür. Sahneye `illustration` alanıyla bağlanır.
- **Karakter eskizi:** Saç, göz, ten, yaş, görünüş ve ayırt edici özellik alanlarından otomatik çizilir (ör. "uzun
  kızıl örgülü saç", "yara izi", "gözlük", "kapüşonlu"). Tür ve sınıf da görünümü etkiler. Sihirbazda canlı önizlenir,
  karakter listesinde ve karakter sayfasında görünür.
- **Oyun içinde:** kenar çubuğunda can puanının yanında karakter portresi (ağır yaralıyken çerçeve kızarır,
  bilinçsizken portre solar). Yeni sahne hafif bir sayfa çevirmeyle gelir, eskiz kalemle çiziliyormuş gibi belirir.
  Macera bitince sonun türüne göre büyük eskizli bir kapanış sayfası açılır.
- **Bestiyer:** her canavar kartında bir eskiz (kurt, iskelet, zombi, goblin, haydut; kendi canavarlarında türe göre).
- **DM Stüdyosu:** sahne düzenleyicisinde "Sahne eskizi" bölümünden hazır eskizlerden biri seçilebilir (genel sahneler,
  son ekranları, Karaçam Değirmeni ve Kül Tacı çizimleri).
- **Karakter kartı:** karakter sayfasındaki "Kart" düğmesi portreli tek sayfalık bir kart açar; yazdırılabilir ya da PNG
  olarak indirilebilir.
- Tüm çizimler kodla üretilir (SVG); dış görsel ya da AI çağrısı yoktur.

## Dünyalar, harita ve atmosfer

- **Dünya Kütüphanesi** (`/worlds`): boş bir dünya kur ya da hazır *Karaçam Vadisi* bölgesini kopyala. Dünya bilgileri
  (tarihçe, coğrafya, mitoloji, büyü düzeni…), mekânlar (şehir, köy, han, zindan, orman… 15 tür), yollar/patikalar/gizli
  geçitler ve DM sırları düzenlenir. Mekânlar haritada sürüklenerek taşınır, "Mekân ekle" ile haritaya tıklanarak eklenir.
- **Keşif ve sis perdesi:** her macerada mekânlar *Bilinmeyen → Keşfedilmiş → Bilinen* düzeylerinde açılır.
  Keşfedilmiş yerde yalnızca ad ve özet, bilinen yerde açıklama ve tarihçe görünür. Gizli mekânlar, gizli yollar ve
  DM sırları oyuncuya hiçbir zaman gönderilmez; filtreleme sunucuda yapılır.
- **Serbest Macera'da kendi dünyan:** yeni macerada dünyanı seçersen AI DM mekânlarını kullanır; sahne bir mekâna
  taşınınca haritada işaretlenir, DM `reveal_location` ile duyduğun yerleri açar.
- **Atmosfer motoru:** her sahnenin zamanı, havası, sıcaklığı, ışığı, görüşü, ruh hâli ve mekân türünden renk paleti,
  ışık, parçacıklar (yağmur, kar, sis, kor, ateş böcekleri…), şimşek ve ses profili türetilir.
- **Ses:** yağmur, rüzgâr, ateş, orman, kuşlar, dalgalar, mağara, şehir, kalabalık, savaş, gerilim, gece böcekleri ve
  altı modlu müzik tarayıcıda Web Audio ile **üretilir** — hiçbir ses dosyası yoktur, telif sorunu yoktur. Ses yalnızca
  "Sesi aç" düğmesiyle başlar; ana ses, ortam, müzik ve efekt seviyeleri ayrı ayarlanır ve kaydedilir.

## DM Stüdyosu

- **Kampanya Oluşturucu** (`/studio`): ad, açıklama, oyuncuya tanıtım, ana hikâye, ana çatışma, antagonist, dönüm
  noktaları ve gizli sırlar; isteğe bağlı bir dünya (mekânlar ve harita oradan gelir). Yeni kampanya, oynanabilir bir
  iskeletle (başlangıç → son) başlar.
- **Sahne Düzenleyici:** sürüklenebilir sahne grafiği (oklar geçişleri, başarı/başarısızlığı ve koşullu olayları gösterir);
  her sahnede mekân, açıklama, atmosfer (ruh hâli, ışık, saat, hava, sıcaklık, görüş, ortam, ses), NPC'ler, nesneler
  (gizli → "Etrafı dikkatle ara" kontrolüyle bulunur; etkileşimli → bir kez incelenir), giriş etkileri, **koşullu olaylar**
  (ör. *mektup bulunduysa → Sahne E*), oyuncu seçenekleri (düz / zar kontrolü / savaş) ve her sonucun metni, etkileri
  ve geçeceği sahne, başarı/başarısızlık koşulları, DM notları ve oyuncudan gizli bilgi.
- **NPC Yöneticisi:** kimlik, tür, yaş, görünüş, meslek, kişilik, konuşma tarzı, motivasyon, hedef, korku, sırlar,
  geçmiş, bildikleri, envanter, konum, varsayılan tutum. Tutum oyunda seçimlerle, AI DM ve Canlı DM ile değişir.
- **Görev Yöneticisi:** ana/yan/kişisel görevler, hedefler (isteğe bağlı/gizli), görevi veren NPC, görev zincirleri,
  XP ödülü (tamamlanınca motor verir).
- **Karşılaşma Oluşturucu:** SRD canavarlarıyla karşılaşma; SRD 5.2 XP bütçesine göre zorluk (Düşük/Orta/Yüksek/Ölümcül).
- **Doğrulama ve yayın:** kampanya hazır macera motorunun doğrulayıcısından geçer (kırık bağlantı, ulaşılamayan sahne,
  çıkmaz sahne, bilinmeyen görev/NPC/eşya…). Yayınlanan kampanya *Solo Macera*'da hem **AI'sız** (aynı kural motoruyla)
  hem de **AI DM'in hikâye iskeleti** olarak oynanır.
- **Canlı DM Kontrolü** (`/studio/live/:oturum`): oyun sürerken sahne değiştir, NPC ekle/sahneye çağır, tutum değiştir,
  gizli ya da açık zar at, karşılaşma başlat, görev/hedef ilerlet, eşya ve altın ver/al, oyuncuya özel bilgi gönder,
  olay tetikle, haritaya yeni yer ekle, bayrak kur (hazır macera) ya da AI DM'e talimat ver, macerayı bitir ve gizli
  notlar tut. Her müdahale motor üzerinden uygulanır, oturum günlüğüne ve denetim kaydına yazılır; oyuncu ekranı
  kendiliğinden yenilenir.

## Macera Atölyesi ve Ansiklopedi

- **Macera Atölyesi** (`/workshop` ve kampanyada *Atölye (AI)* sekmesi): macera fikri, ana hikâye, NPC, yan görev,
  karşılaşma, gizli sırlar, diyalog, alternatif yollar, farklı sonlar, sahne açıklaması ve tutarsızlık incelemesi
  önerileri. AI **yalnızca DM "Öneri üret"e bastığında** ve tek bir araç çağrısıyla çalışır; sonuç bir *taslak* olarak
  gelir. DM önizler, alanları düzenler, öğeleri tek tek seçer, kabul eder ya da reddeder — **hiçbir şey kendiliğinden
  eklenmez**. Kabulde sunucu öneriyi yeniden doğrular (bilinmeyen canavar, sınırlar…); geçersizse hiçbir şey eklenmez.
  AI anahtarı yoksa atölye kapanır, diğer her şey AI'sız çalışır.
- **Düğüm düzenleyici ve dallanan kararlar:** sahne grafiğinde kutunun sağındaki tutamaçtan başka bir sahneye
  sürükleyip bırakınca iki sahne bir seçenekle bağlanır (metni sen yazarsın). *Hızlı karar (A/B/C/D)* 2–4 seçenek ve
  her biri için yeni sahne oluşturur; seçenekler düz ya da zar kontrollü (başarı → yeni sahne) olabilir.
- **Doğrulama raporu** (*Doğrulama* sekmesi): kırık bağlantı, ulaşılamayan/çıkmaz sahne, kapalı döngü, eksik son,
  bilinmeyen görev/NPC/canavar, sahneye yerleşmemiş NPC, karşılaşma zorluğu, ödül ve hasarın önerilen seviyeyle uyumu; tamamen kural
  motoruyla hesaplanır (AI yok). Oynanabilir kampanya tek tıkla *Oyna / test et* ile Solo'da açılır.
- **Bestiary:** SRD 5.2 canavarları + kendi canavarların (stat bloğu düzenleyici, zar notasyonu ve MO doğrulaması);
  kendi canavarların karşılaşma oluşturucuda ve oyunda SRD canavarları gibi kullanılır. İsteğe bağlı AI canavar önerisi.
- **Kodeks keşif düzeyleri:** *Bilinmiyor → Duyulmuş → Kısmen biliniyor → Keşfedilmiş*. Sahne etkisi, Canlı DM ya da
  AI DM (`reveal_lore`) bilgi açar; düzey yalnızca yükselir. Oyuncu yalnızca bildiğini görür, DM her şeyi.
- **Dünya Ansiklopedisi** (`/encyclopedia`): bölgeler, şehirler, krallıklar, halklar, ırklar, dinler, örgütler,
  önemli kişiler, tarihsel olaylar, mitolojik varlıklar, efsaneler ve siyasi yapılar — 12 kategori; arama, favoriler, düzey başına içerik (özet / içerik /
  derin bilgi) ve oyuncuya asla gitmeyen DM sırrı.
- **Büyü Kitabı / Eşya Kataloğu:** seviye, okul, sınıf, konsantrasyon/ritüel, karakterin bildikleri (hazırlananlar
  vurgulu), eşya grubu, nadirlik ve favori filtreleri.

### Serbest Macera (AI DM) nasıl çalışır?

1. Oyuncu serbest metinle eylemini yazar.
2. Sunucu, güncel karakter/savaş/hafıza durumunu DM'e sistem mesajı olarak ekler ve modeli akışla çağırır.
3. DM sayıları asla kendisi üretmez: zar, hasar, XP, eşya ve altın için sabit araç setini çağırır
   (`request_roll`, `start_combat`, `monster_attack`, `cast_spell`, `remember`, `set_scene`…).
   Her araç girdisi Zod ile doğrulanır ve oyun motoru tarafından sunucuda yürütülür.
4. `request_roll` turu durdurur; oyuncu **Zarı At**'a basınca zar sunucuda atılır, sonuç DM'e döner, anlatım sürer.
5. Önemli anlar DM tarafından karakterin ağzından **Günlük**'e yazılır; gizli bilgiler (`secret`) yalnızca AI hafızasında kalır.

Ayrıntılar: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DECISIONS.md](docs/DECISIONS.md).

## Lisans ve atıf

Oyun kuralı içeriği **System Reference Document 5.2** temel alınarak Türkçeye uyarlanmıştır;
SRD 5.2, Wizards of the Coast LLC tarafından **CC-BY-4.0** lisansıyla yayımlanmıştır.
Bkz. [src/content/srd/LICENSE.md](src/content/srd/LICENSE.md). SRD dışı kitap içeriği kullanılmaz.
