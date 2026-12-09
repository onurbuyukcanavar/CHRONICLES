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

## Macera modları ve yapay zekâ

Uygulama AI olmadan tamamen çalışır. **Solo Macera** iki moddan oluşur:

- **Hazır Macera (AI gerekmez):** CHRONICLES için yazılmış özgün maceralar (ilki: *Karaçam Değirmeni*,
  seviye 1–3). Seçimler, beceri kontrolleri, savaş, ödüller ve günlük oyun motoruyla çözülür.
- **Serbest Macera (AI DM):** Serbest metinle oynanır; anlatıcıyı Ayarlar'dan seçersin:
  - **Anthropic Claude:** `.env` içine `ANTHROPIC_API_KEY=...` ekle **veya** Ayarlar'dan kişisel anahtarını gir
    (AES-256-GCM ile şifrelenip sunucuda saklanır, tarayıcıya asla geri gönderilmez). Varsayılan model
    `claude-opus-5-5`; Sonnet 5.5 / Haiku 5.5 seçilebilir. Ret durumunda sunucu tarafı yedek model açıktır.
  - **Yerel model (Ollama, ücretsiz, anahtarsız):** [Ollama](https://ollama.com/download)'yı kur, araç çağırmayı
    destekleyen bir model indir (ör. `ollama pull qwen3:8b`), Ayarlar'dan "Yerel model (Ollama)" ve modeli seç.
    Sunucu varsayılan olarak `http://127.0.0.1:11434` adresine bağlanır; farklıysa `.env` içinde
    `OLLAMA_BASE_URL` (ve isteğe bağlı `OLLAMA_NUM_CTX`) ayarla. Küçük modeller Claude kadar tutarlı
    anlatamayabilir; zarları ve mekanikleri her durumda oyun motoru çözer.

OpenAI bağdaştırıcısı henüz yazılmadı; Ayarlar'da "yakında" olarak işaretlidir.

## Durum

- **Phase 0 — Temel altyapı:** tamamlandı
- **Phase 1 — Karakterler ve kurallar:** tamamlandı
- **Phase 2 — Solo Macera (Hazır Macera + AI DM), yerel model desteği ve Macera Günlüğü:** tamamlandı
- **Phase 3 — Dünya & Atmosfer:** tamamlandı (Dünya Kütüphanesi, harita düzenleyici, keşif ve sis perdesi, atmosfer motoru, üretken ses)
- Phase 4–5: yol haritası sayfalarında listelenir (DM Stüdyosu, Macera Atölyesi)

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
