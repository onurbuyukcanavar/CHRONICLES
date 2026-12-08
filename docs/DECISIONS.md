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
`LLMProvider` arayüzü; Anthropic (varsayılan `claude-sonnet-5-5`) ve OpenAI. Anahtar yoksa AI
özellikleri "bekliyor" olarak işaretlenir, geri kalan her şey çalışır. Adaptörler Phase 2'de yazılacak.
