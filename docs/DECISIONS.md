# Kritik Kararlar

Kısa karar kayıtları (ADR). Her biri: karar → gerekçe → sonuç.

### 1. Next.js (App Router) + TypeScript tek depo
Sunucu bileşenleri gizli veriyi istemciye göndermeden render etmeyi, route handler'lar AI çağrılarını
sunucuda tutmayı kolaylaştırır. Tek dil (TS) motorun sunucu ve istemcide paylaşılmasını sağlar.

### 2. Geliştirmede SQLite, şema Postgres'e hazır
Makinede Postgres yoktu; kurulum yükü olmadan çalışan bir ortam önceliklendirildi. Şemada enum ve
skaler liste kullanılmadı, böylece `provider = "postgresql"` değişikliği + migrasyon yeterli olur.

### 3. SRD verisi veritabanı yerine TypeScript dosyalarında
Sınıf/tür/geçmiş tanımları kodla birlikte sürümlenir, tip denetiminden geçer ve motor tarafından
doğrudan kullanılır. Katalog nesneleri (eşya, büyü, canavar) arama/filtre ve ev yapımı içerik için
ayrıca veritabanına tohumlanır (`ownerId = null` → SRD).

### 4. Deterministik motor, enjekte edilebilir RNG
Motor saf fonksiyonlardan oluşur; zar üreteci parametre olarak verilir. Üretimde `crypto.randomInt`,
testlerde `sequenceRng`. Yapay zekâ hiçbir zaman sayı üretmez; yalnızca motor komutları önerir
(`MechanicCommand`), sunucu bunları doğrular ve uygular.

### 5. 2024 kuralları varsayılan
Yetenek artışları geçmişten (+2/+1 veya +1/+1/+1), köken özellikleri, yarım büyücülerin 1. seviyeden
yuva alması, kontrol/kurtarmalarda doğal 20'nin otomatik başarı olmaması, uzun dinlenmede tüm can
zarlarının yenilenmesi, Bitkinlik'in seviye başına −2 d20 ve −5 ft hız etkisi.

### 6. Seviye atlamada sabit ortalama CP
Hile/tartışma riskini azaltmak için seviye atlama CP'si sabit ortalama (d/2+1 + Day) kullanır.
Zar atarak CP artışı ileride masa kuralı seçeneği olarak eklenebilir.

### 7. Seçim gerektiren özellikler veriyle tanımlanır
Uzmanlık ve ek dil gibi seçimler sınıf özelliklerinde `choice` alanıyla tanımlanır; `engine/choices.ts`
bunları hem karakter oluşturmada hem seviye atlamada doğrular. Yeni seçimli özellikler aynı yolu kullanır.

### 8. Sahte düğme yok
Henüz yapılmamış modüller (Solo Macera, Dünyalar, DM Stüdyosu, Atölye, Günlük) gerçek kapsamı ve
fazı listeleyen yol haritası sayfalarıdır; işlevsiz kontrol içermezler.

### 9. Türkçe arayüz, İngilizce rota adları
URL'ler kısa ve kararlı (`/characters`, `/spells`), arayüz metinleri Türkçe. İngilizce orijinal
terimler (`term-en`) kullanıcı tercihiyle gizlenebilir. `lang="tr"` büyük harf dönüşümlerini
doğru yaptığından İngilizce etiketlere `lang="en"` verilir.

### 10. AI sağlayıcıları takılabilir ve opsiyonel
Tur döngüsü sağlayıcıdan bağımsızdır; her sağlayıcı yalnızca bir `callModel` bağdaştırıcısı yazar.
Phase 2'de **Anthropic** bağdaştırıcısı yazıldı (varsayılan `claude-opus-5-5`; Sonnet 5.5 ve Haiku 5.5
seçilebilir). Phase 2.5'te yerel model (Ollama), Phase 5 sonunda **OpenAI** (Chat Completions, akış + araç çağrısı,
bkz. ADR 34) eklendi. Bağdaştırıcısı olmayan bir sağlayıcı `supported: false` ile işaretlenir — sahte
çalışıyormuş gibi gösterilmez. Anahtar yoksa AI özellikleri açıkça "anahtar gerekli"
durumundadır; motor, karakterler, zarlar ve günlük AI'sız çalışır. `.env`'de `ANTHROPIC_API_KEY` varsa
ve kullanıcı sağlayıcı seçmemişse Anthropic otomatik kullanılır.

### 11. AI mekanik üretmez; sabit araç setiyle motoru çağırır
Serbest biçimli "mekanik komut" JSON'u yerine sabit, sunucuda tanımlı 15 araç kullanılır. Böylece her
mekanik değişiklik (zar, hasar, XP, eşya, altın, durum, savaş) tek bir doğrulanmış kod yolundan geçer ve
`DiceRoll`/`StoryEvent` kayıtları oluşur. Canavarlar yalnızca SRD stat bloklarından, eşyalar yalnızca
katalogdan gelir; AI yeni istatistik uyduramaz. Oyuncu zarları **oyuncu düğmeye bastığında** sunucuda atılır.

### 12. Append-only geçmiş, dondurulmuş sistem istemi, basit sıkıştırma
Modelin önceki düşünme blokları yalnızca geçmiş birebir korunursa geçerli kalır ve istem önbelleği de
ancak öyle isabet eder. Bu yüzden: sistem istemi ve araçlar oturum başında dondurulur; değişen durum
`role: "system"` mesajı olarak eklenir; geçmiş asla düzenlenmez. Bağlam büyüyünce "özet + yeni dönem"
sıkıştırması yapılır (eski dönem saklanır ama gönderilmez). Bedeli: her eylemde küçük bir durum mesajı
geçmişe eklenir (sıkıştırma bunu sınırlar).

### 13. NDJSON akışı ve süreç içi tur kilidi
Anlatım, satır başına bir JSON olay (`text`, `event`, `notice`, `state`, `error`, `done`) içeren bir
akışla istemciye gelir; SSE yerine `fetch` + `ReadableStream` ile POST gövdesi gönderilebilir. İstemci
bağlantıyı koparırsa tur sunucuda tamamlanır (geçmiş tutarlı kalır). Aynı oturumda eşzamanlı turları
süreç içi bir kilit engeller; tek örnekli dağıtım için yeterli, yatay ölçeklemede DB tabanlı kilide geçilmeli.

### 14. Ret yedeklemesi açık
Anthropic çağrıları `server-side-fallback-2026-07-01` beta'sı ve `fallbacks: "default"` ile yapılır:
güvenlik sınıflandırıcısı bir isteği reddederse API aynı isteği önerilen yedek modelde yeniden çalıştırır.
Zincirin tamamı reddederse tur araç çalıştırmadan kapanır ve oyuncuya eylemini yeniden ifade etmesi söylenir.

### 15. Oyuncu görünümü ile DM görünümü ayrı üretilir
`dmStateText` (DM'e) canavar CP'si, gizli hafıza ve tam sayılarla; `publicView` (oyuncuya) yalnızca
anlatım, olay kartları ve sağlık kademeleriyle üretilir. İki görünüm aynı veriden ayrı fonksiyonlarla
türetildiği için gizli alanın yanlışlıkla istemciye sızması tek bir yerde denetlenebilir.

### 16. Hibrit macera modeli: AI'sız Hazır Macera + isteğe bağlı AI anlatıcı
Uygulama hiçbir zaman "anahtar gerekli" duvarında takılmamalı. Bu yüzden iki mod var:
**Hazır Macera** (oyun kitabı) önceden yazılmış özgün bir sahne grafiğidir; seçimler, beceri kontrolleri,
savaş ve günlük, AI DM'in kullandığı aynı sunucu yürütücüsüyle (`execute.ts`) çözülür, yani kurallar iki
modda da birebir aynıdır. **Serbest Macera** bir AI anlatıcı gerektirir: Claude (API anahtarı) veya
anahtar gerektirmeyen yerel model (Ollama). İçerik TypeScript verisi olarak tutulur
(`src/content/adventures`); `validateModule` her modül için kırık bağlantı, ulaşılamayan sahne, kilitlenen
sahne ve geçersiz SRD anahtarlarını testte yakalar. Seçim/sonuç bayrakları ve KS'ler istemciye gönderilmez.

### 17. Hazır Macera'da 0 CP kuralı
Oyun kitabında ölüm kurtarması turu oynatılmaz: kahraman 0 CP'ye düşerse savaş yenilgiyle biter, sahnenin
yenilgi sonucu uygulanır ve kahraman 1 CP ile uyanır (savaş dışında da 1 CP ile kendine gelir). Ağır hasarla
anında ölüm (SRD) kalıcıdır. Gerekçe: önceden yazılmış bir hikâyede "bilinçsiz yatarken canavarların sırası"
anlatılamaz; yenilgi dalları hikâyeyi sürdürür. Serbest Macera'da SRD ölüm kurtarmaları aynen geçerlidir.
Ayrıca anında ölüm artık kalıcı olarak saklanır (`deathSaveFailures = 3`).

### 18. Yerel model (Ollama) bağdaştırıcısı
Ollama'nın yerel `/api/chat` uç noktası akışlı NDJSON ve fonksiyon araçlarıyla çağrılır; saklanan geçmiş
(Anthropic içerik blokları) her istekte OpenAI benzeri mesajlara çevrilir (düşünme atılır, `tool_use` →
`tool_calls`, `tool_result` → `role: "tool"`). Araç kimliklerini sunucu üretir. Sunucu adresi yalnızca
`OLLAMA_BASE_URL` ortam değişkeninden gelir; kullanıcı adres giremez (SSRF önlemi). Model Ayarlar'da
sunucunun gerçekten yüklü modelleri arasından seçilir. Küçük bağlam pencereleri için sıkıştırma eşiği
~40 bin karakterdir. Her AI oturumu başladığı sağlayıcıya sabitlenir (`GameSession.aiProvider`); kullanıcı
sonradan Ayarlar'ı değiştirse de eski geçmiş başka bir sağlayıcıya gönderilmez.

### 19. Ses dosyası yerine üretken ses
Telifli ses kullanmama şartı ve "ilk sürümden itibaren çalışan atmosfer" hedefi için ortam sesleri ve müzik Web Audio
ile tarayıcıda sentezlenir (gürültü + filtre + LFO + rastgele olaylar; ölçek tabanlı müzik). Avantaj: sıfır lisans riski,
sıfır indirme, sahneye göre anlık karışım. Bedel: gerçekçilik kayıt kadar yüksek değil. Katman arayüzü (`SoundLayerKind`)
sabit tutuldu; lisanslı/açık lisanslı kayıtlar ileride `Asset` üzerinden aynı katmanlara bağlanabilir. Ses yalnızca
kullanıcı düğmeye basınca başlar (otomatik oynatma politikası).

### 20. Keşif oturuma özgüdür ve sunucuda filtrelenir
Keşif düzeyi karakterde değil oyun oturumunda (`Discovery`) tutulur: aynı dünyada iki farklı macera farklı haritalar
görür ve ileride çok oyunculu oturumda ortak harita doğal olarak paylaşılır. Oyuncuya giden harita `playerMapView` ile
sunucuda üretilir; istemcide gizleme yapılmaz, böylece sırlar ve gizli yerler ağ trafiğinde de görünmez. Düzey asla
geri gitmez.

### 21. Hazır maceralar kod içi dünya şablonu kullanır
Hazır maceraların haritası veritabanına değil, sürüm kontrolündeki şablona (`src/content/worlds`) bağlıdır; böylece
modül doğrulayıcısı (`validateModule`) sahne mekânlarını ve `reveal` etkilerini testte denetleyebilir ve her kullanıcıda
aynı içerik çalışır. Kullanıcı şablonu Dünya Kütüphanesi'ne kopyalayıp kendi dünyası olarak düzenleyebilir.

### 22. AI DM dünya mekânlarını adla eşler
Model kimlik ezberlemek yerine mekân adlarını kullanır: `set_scene.location` birebir (Türkçe büyük/küçük harf duyarsız)
eşleşirse konum işaretlenir; `reveal_location` yalnızca listedeki adları kabul eder, aksi hâlde hata döner ve model
düzeltir. Dünya özeti sistem istemine bir kez, kırpılarak (en çok 60 mekân, 80 yol) eklenir; DM sırları yalnızca
sunucu tarafı istemde bulunur.

### 23. Kampanyalar oyun kitabı modülüne derlenir
DM Stüdyosu ayrı bir "kampanya oynatıcısı" yazmak yerine kampanyayı mevcut `AdventureModule` biçimine derler. Böylece
kullanıcının kampanyası AI olmadan, hazır maceralarla aynı motor, aynı savaş/zar kuralları ve aynı doğrulayıcıyla
oynanır; doğrulayıcıdaki her iyileştirme iki tarafa da yarar. Kampanya her istekte veritabanından derlenir (önbellek
yok): DM'in oyun sırasındaki düzenlemeleri anında yansır; bedeli küçük bir sorgu maliyetidir. Bulunulan sahne
silinirse oturum açık bir hata verir ve DM Canlı panelden oyuncuyu başka sahneye taşır.

### 24. Sahne geçişleri seçim + sonuç satırlarıdır
Şemadaki eski `SceneConnection` (tek koşul alanlı kenar) yerine `SceneChoice` + `ChoiceOutcome` kullanıldı: bir seçim
türüne göre bir (düz), iki (kontrol: başarı/başarısızlık) ya da üç (savaş: zafer/yenilgi/kaçış) sonuca sahiptir; her
sonucun metni, etkileri ve hedef sahnesi ayrı satırdır ve sorgulanabilir (ör. "bu sahneye hangi seçimler gidiyor").
Koşul ve etki listeleri motor tipleriyle birebir aynı `Json` biçimindedir ve zod ile doğrulanır; tek dev JSON alanı yoktur.
Seçim kimlikleri yeniden kaydetmede korunur ki süren oyunlardaki "bir kez" kayıtları bozulmasın.

### 25. Koşullu olaylar hem girişte hem sahne içinde değerlendirilir
"Sahne C'de mektup bulunursa Sahne E açılır" türü kurallar sahnenin `triggers` listesidir: koşul (bayrak, eşya, altın,
görev durumu…), metin, etkiler ve isteğe bağlı geçiş. Sahneye girişte ve sahnede kalınan her sonuçtan (ör. arama
kontrolü, DM'in bayrağı) sonra değerlendirilir; her olay oturum başına bir kez tetiklenir. Zincirleme geçişler 8 ile
sınırlıdır (sonsuz döngü koruması). Gizli nesneler `obj:<id>` bayrağı ürettiği için editörde koşul olarak seçilebilir.

### 26. Görev ve NPC tutumu oturum tablolarında, adla eşleşen AI araçlarıyla
Görev durumu `QuestProgress`, NPC tutumu `NpcRelationship` (-100..100) tablolarında oturum başına tutulur; tasarımdaki
varsayılan tutum yalnızca başlangıç değeridir. Motor etkileri (`quest`, `objective`, `attitude`), AI araçları
(`update_quest`, `complete_objective`, `npc_attitude`) ve Canlı DM aynı servis fonksiyonlarını çağırır. Görev XP'si
tamamlanınca motor tarafından bir kez verilir (AI'ın ayrıca XP vermesi istemde yasaklanır). AI kimlik ezberlemez;
adlar Türkçe büyük/küçük harf duyarsız eşlenir, bilinmeyen ad hata olarak döner.

### 27. Canlı DM müdahaleleri motor üzerinden ve iki ayrı kayıtla
Canlı DM hiçbir sayıyı doğrudan yazmaz: eşya/altın/XP/savaş/olay müdahaleleri AI DM'in kullandığı yürütücüden
(`executeTool`) ya da hazır macera motorundan (`Runner`) geçer, böylece kurallar ve sınırlar aynı kalır. Oyuncu eylemiyle
aynı oturum kilidini kullanır. Her müdahale `AuditLog(live.*)` ve DM'e özel `StoryEvent(visibility=dm)` olarak yazılır;
oyuncuya görünen sonuçlar ayrıca oyuncu olayı olarak eklenir. AI DM oturumlarında müdahaleler `dm-directive` olarak
kaydedilir ve AI'ya bir sonraki durum mesajında "DM MÜDAHALESİ" olarak iletilir — ek AI çağrısı yapılmaz. Yetki
kampanya sahipliğidir; bugün oyuncu ile DM aynı hesaptır, çok oyunculu oturumda (DM ≠ oyuncu) aynı kontrol geçerli kalır.

### 28. Kendi canavarlar veritabanında, SRD canavarları kodda; motor `MonsterLookup` alır
SRD canavarları sürümlü içerik olarak kodda kalır; kullanıcı canavarları `Monster` tablosunda sahibine bağlıdır
(`hb-<12hex>` anahtarı, SRD anahtarlarıyla çakışmaz). Savaş motoru sabit sözlük yerine `MonsterLookup` parametresi
alır; sunucu her istekte SRD + kullanıcının canavarlarını birleştirir. Kampanya derlenirken kullanılan kendi canavarlar
modüle gömülür, böylece oyun sırasında canavar silinse bile oturum bozulmaz. Doğrulayıcı yalnızca standart zarları
(d4–d20) kabul eder ve MO'dan XP'yi tablodan türetir; istemcinin gönderdiği XP'ye güvenilmez.

### 29. Kodeks keşfi oturum başına, karakterde birleştirilir, yalnızca yükselir
Keşif harita keşfiyle aynı modeli izler (ADR 20): `Discovery` satırları oturuma aittir, karakter görünümü tüm
oturumlarının en yüksek düzeyini alır. Düzey geri gitmez (düşürme denemesi 409). Açma yolları — sahne etkisi, AI
`reveal_lore`, Canlı DM — tek fonksiyondan geçer ve oyuncuya "Bestiary: X" / "Ansiklopedi: X" olayı yazar. Ayıklama
sunucuda yapılır; düzeyin açmadığı alanlar ve DM sırrı istemciye hiç gönderilmez.

### 30. Tek lore deposu: `EncyclopediaEntry`
12 kategori (bölge, şehir, krallık, halk, ırk, din, örgüt, önemli kişi, tarihsel olay, mitolojik varlık, efsane,
siyasi yapı) tek tablo + kategori
sütunuyla tutulur; içerik düzey başına ayrı sütunlardadır (özet → Duyulmuş, içerik → Kısmen, derin bilgi → Keşfedilmiş,
`secretContent` → yalnızca DM). Hiç kullanılmamış `Faction`, `People`, `WorldHistoryEvent`, `StoryNode`,
`StoryEdge` tabloları kaldırıldı: dallanan hikâye zaten `Scene`/`SceneChoice`/`ChoiceOutcome` ile ifade ediliyor
(ADR 24) ve ikinci bir grafik modeli iki doğruluk kaynağı yaratırdı.

### 31. Atölye önerileri taslaktır; AI yalnızca açık istekle ve tek çağrıyla çalışır
AI çıktısı doğrudan kampanyaya yazılmaz: `WorkshopDraft` (pending/accepted/rejected) olarak saklanır, DM önizler,
düzenler, öğe seçer. Her üretim tek araç çağrısıdır (serbest metin ayrıştırma yok), geçersiz yanıt bir kez yeniden
denenir, saatte 30 taslak sınırı vardır; otomatik/arka plan AI çağrısı yoktur. Kabulde yük istemciden geldiği için
yeniden doğrulanır ve `preflight` sınırları/canavar anahtarlarını önceden kontrol eder — çok öğeli kabul yarım kalmaz.
Uygulama Stüdyo servisleri üzerinden yapılır (aynı sahiplik kontrolleri ve denetim kaydı: `workshop.*` + varlık kayıtları).

### 32. Doğrulama raporu yalnızca kural motorundan
Rapor (`analyzeModule`) derlenmiş oyun kitabı modülü üzerinde çalışır: oyunda kullanılacak yapı neyse denetlenen de
odur. Tutarsızlık *incelemesi* (anlatı düzeyi) isteğe bağlı bir AI önerisidir ve rapordan ayrıdır; rapor AI olmadan
her zaman üretilir ve "oynanabilir" kararı yalnızca hatalara bağlıdır.

### 33. zod 4: isteğe bağlı anahtarlı kayıtlar için `z.partialRecord`
zod 4'te `z.record(z.enum([...]), …)` tüm enum anahtarlarını zorunlu kılar. Hız gibi isteğe bağlı anahtarlı alanlarda
`z.partialRecord` kullanılır. Prisma `Json?` alanları güncellemede boşaltılırken `Prisma.DbNull` yazılır
(`undefined` alanı değiştirmez).

### 34. OpenAI bağdaştırıcısı doğrudan HTTP ile, aynı araç seti ve geçmiş biçimiyle
OpenAI, Ollama bağdaştırıcısıyla aynı yapıda yazıldı: saf biçim dönüştürücüler (`src/ai/openai-format.ts`, test
edilir) + akış okuyan ince bir çağırıcı (`src/ai/openai.ts`). Yeni bir paket bağımlılığı eklenmedi. Saklanan geçmiş
Anthropic içerik blokları olarak kalır; her istekte `tool_calls` / `role: "tool"` mesajlarına çevrilir, yalnızca
istenmiş çağrı kimliklerinin sonuçları gönderilir. Parçalı gelen araç argümanları birleştirilip JSON olarak
ayrıştırılır; bozuksa araç hatası olarak modele döner. `length` → `max_tokens` (mekanik uygulanmaz), ret ve içerik
filtresi → `refusal`. 429/5xx bir kez kısa beklemeyle yeniden denenir (kota hatası hariç). Adres yalnızca
`OPENAI_BASE_URL` ortam değişkeninden gelir (SSRF önlemi); anahtar şifreli saklanır ve istemciye dönmez.

### 35. Düğüm düzenleyicide bağlantı = ekleme, toptan yazma değil
Grafikte sürükleyerek bağlamak ayrı bir uç noktadır (`POST …/connect`): kaynak sahnenin sonuna tek bir düz seçim
ekler, var olan seçimlere dokunmaz. Böylece istemcinin bütün seçim listesini yeniden göndermesi gerekmez ve süren
oyunlardaki "bir kez" kayıtları bozulmaz. Son sahnesinden çıkış, kendine bağlantı, aynı iki sahne arasında ikinci
bağlantı ve 12 seçenek sınırı sunucuda reddedilir. Aynı sınır Atölye'nin dallanma kabulünde de önceden denetlenir.

### 36. Yerel modelde düşünme varsayılan olarak kapalı; yalnızca düşünen modeller tanınır
Gerçek donanımda (4 GB ekran kartı) `qwen3:4b` yanıt başına 1.000+ görünmeyen düşünme tokeni üretip ~1,8 token/sn
hızla dakikalarca sessiz kaldı. Açılıp kapatılabilen modellerde `think: false` gönderilir (`OLLAMA_THINK=1` açar).
Yalnızca düşünen ince ayarlarda (ad ya da `/api/show` model bilgisinde "Thinking") düşünme kapatılmaz: kapatılınca
akıl yürütme düz metne, yani oyuncuya giden anlatıma karışıyor. Bu modeller Ayarlar'da "yavaş" diye işaretlenir ve
düşünmeyen sürüm önerilir. Model yetenekleri model başına bir kez sorulur (`showOllamaModel`).

### 37. Masaüstü sürümü: bağımsız Next sunucusu + gömülü Node + tarayıcı
Windows paketi Electron yerine Next'in `output: "standalone"` çıktısını, kopyalanmış `node.exe`'yi ve PowerShell
başlatıcısını kullanır: ek çalışma zamanı ya da yerel derleme (Prisma + Electron uyumu) gerektirmez, paket ~104 MB
kalır ve oyun bugünkü web arayüzüyle birebir aynıdır. Sunucu yalnızca `127.0.0.1`'i dinler; düz HTTP olduğu için
oturum çerezinin `secure` bayrağı `COOKIE_SECURE=0` ile kapatılır (yalnızca bu yerel kurulumda). Program ve
kayıtlar ayrıdır: program `%LOCALAPPDATA%\Programs\CHRONICLES`, veritabanı ve kuruluma özel `APP_SECRET`
`%LOCALAPPDATA%\CHRONICLES\data`. İlk açılışta SRD içeriği yüklü şablon veritabanı kopyalanır. Standalone çıktıdaki
Windows bağlantı klasörleri (junction, mutlak yol) paketlenirken gerçek kopyaya çevrilir. Bilinen sınır: gelecekte
veritabanı şeması değişirse var olan kayıtları taşıyacak bir geçiş adımı pakete eklenmelidir.

### 38. Buluta geçiş: Vercel + Neon Postgres
Proje yerel bilgisayardan GitHub (herkese açık depo) + Vercel'e taşındı. SQLite sunucusuz ortamda kalıcı olmadığı için
Postgres'e geçildi; Supabase ücretsiz proje sınırı dolu olduğundan Vercel Storage üzerinden Neon seçildi. Şema
yönetimi `db push` yerine migration'larla yapılır (`prisma/migrations`), böylece canlı veride değişiklikler
izlenebilir ve geri alınabilir. Derleme sırasında seed çalışır (upsert, idempotent). Sunucu bölgesi veritabanıyla aynı
(Frankfurt). Masaüstü paketi SQLite'a bağlı kaldığı için `masaustu-v0.1.0` etiketinde dondurulmuştur. Commit
yazarı olarak GitHub'ın gizli e-posta adresi kullanılır.

### 39. Kodla çizilen eskizler (sahne ve karakter)
Sahne ve karakter görselleri dış görsel dosyası ya da yapay zekâ üretimi değil, kodla çizilen SVG'dir
(`src/lib/sketch.ts`, `src/components/sketch/`). Böylece telif sorunu olmaz, ek ağ isteği ve AI çağrısı yapılmaz,
görseller birkaç KB tutar ve her çizim tohumlu rastgelelikle deterministiktir. Kurşun kalem görünümü SVG filtreleriyle
(titreme, grafit dokusu), taramalar ve hafif suluboya lekeleriyle verilir. Sahne eskizi oyun kitabı sahnesine
`illustration` anahtarıyla bağlanır ve anlatım olayının payload'ına yazılır; böylece geçmiş kayıt da aynı görseli
gösterir ve katalog dışı anahtarlar (`isSceneSketch`) istemciye ulaşmaz. Eskiz yalnızca vurucu sahnelerde kullanılır.
Karakter eskizi görünüş alanlarındaki Türkçe anahtar sözcüklerden (`src/lib/portrait.ts`) çıkarılır; tür ve sınıf
varsayılanları tamamlar. Tohum karakter adından gelir, sihirbazdaki önizleme ile kaydedilen karakter aynı görünür.
Veritabanında görsel saklanmaz; görünüş alanı değişince eskiz kendiliğinden güncellenir.

### 40. Eskizlerin yaygınlaşması: portre, bestiyer, stüdyo, kart ve son ekranı
ADR 39'daki kodla çizim yaklaşımı genişletildi. Karakter portresinin iki düzeyi var: küçük listelerde sade çizim,
profil, sihirbaz ve oyun içi kenar çubuğunda yakın kadrajlı "özenli" çizim (iris, kaş kılları, dudak, kırpılmış çapraz
tarama gölgesi). Canavar eskizleri SRD anahtarına göre, kendi canavarlarında türe göre seçilir; oyuncunun yalnızca
duyduğu canavarın eskizi soluk gösterilir ve hiçbir yeni bilgi açılmaz. DM sahneye katalogdan eskiz seçebilir: seçim
`Scene.sketchKey` sütununda (migration `1_scene_sketch`) saklanır, şema sabit listeyle doğrular, derleyici katalog dışı
değeri yok sayar; serbest URL ya da dosya kabul edilmez. Karakter kartı tek bir SVG'dir; PNG dönüşümü tarayıcıda
canvas ile yapılır, sunucuya görüntü gönderilmez. Yeni sahne efektleri (sayfa çevirme, eskizin çizilmesi) yalnızca o
oturumda gelen kayıtlara uygulanır, azaltılmış hareket tercihinde ve yazdırmada kapanır.

### 41. Hazır macerada kayıt noktaları
Oyun kitabı modunda ilerleme `GameCheckpoint` tablosuna kopyalanır (migration `2_checkpoints`). Karakterin değerleri
sütunlarda; eşyalar, büyü yuvaları, durumlar, görev ilerlemesi ve NPC tutumları ayrı alt tablolarda tutulur, yalnızca
motorun küçük durumu (bayraklar, ziyaret edilen sahneler, kullanılan seçimler) JSON'dur. Otomatik kayıt maceranın
başında ve `checkpoint` işaretli sahneye ilk girişte, eylem tamamlandıktan sonra alınır; savaşta, 0 CP'de ve macera
bitmişken kayıt alınmaz. Geri yükleme tek transaction'dır, süren savaşı bitirir, audit kaydı ve oyuncuya görünür bir
olay yazar. Seviye düşürülmez: kayıttan sonra seviye atlandıysa XP yeni seviyenin alt sınırına çekilir (sınıf
özelliklerini geri almak karakter sayfasındaki seviye atlamayı bozardı). Keşifler ve günlük geri alınmaz: oyuncunun
öğrendiği bilgi silinmez. Karakter kayıttan sonra başka bir maceraya çıktıysa ya da macera zaferle bittiyse kayda
dönülmez; aksi hâlde başka maceradaki kazanımlar silinir ya da ödüller tekrar toplanabilirdi. Oturum başına her
türden en fazla üç kayıt tutulur.

### 42. Kül Tacı: uzun hazır macera ve modül canavarları
İkinci hazır macera dört perdeye bölünmüş dosyalarda (`src/content/adventures/kul-taci/`) yazıldı; motor biçimi değişmedi.
Yoldaş bağı, grup üyeliği ve sırlar yalnızca bayraklarla tutulur, çünkü görev, hedef ve tutum etkileri yalnızca
veritabanı kampanyalarında çalışır. Çoklu bayrak koşulu için `Requirement` alanına `allFlags`, `anyFlags` ve
`noneFlags` eklendi (mevcut alanlarla VE ile birleşir). Modülün kendi canavarları `AdventureModule.monsters` içinde
tanımlanır; DM yürütücüsü savaşta ve XP hesabında önce bu tabloya, sonra SRD tablosuna bakar. Kodeks modül
canavarlarını yalnızca oyuncu onları duyduğunda ya da gördüğünde gösterir. Macerada Baldur's Gate 3'ten içerik
alınmadı: yalnızca tür ve yapı fikirleri (sırları olan yoldaşlar, kamp sohbetleri, gruplar, geç gelen ihanet)
kullanıldı; bütün adlar, mekânlar ve metinler özgündür. Bu, telif ve SRD dışı içerik kuralına uyar.
