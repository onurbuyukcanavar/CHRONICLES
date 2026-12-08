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

## Yapay zekâ anahtarları

Uygulama anahtarsız tamamen çalışır (karakterler, zarlar, kurallar, günlük). **Solo Macera** (AI DM)
için bir Anthropic API anahtarı gerekir:

- `.env` içine `ANTHROPIC_API_KEY=...` ekle (sunucu geneli), **veya**
- **Ayarlar** sayfasından kişisel anahtarını gir (AES-256-GCM ile şifrelenip sunucuda saklanır, tarayıcıya asla geri gönderilmez).

Varsayılan model `claude-opus-5-5` (Ayarlar'dan Sonnet 5.5 / Haiku 5.5 seçilebilir). Ret durumunda
sunucu tarafı yedek model (`fallbacks: "default"`) açıktır. OpenAI bağdaştırıcısı henüz yazılmadı;
Ayarlar'da "yakında" olarak işaretlidir.

## Durum

- **Phase 0 — Temel altyapı:** tamamlandı
- **Phase 1 — Karakterler ve kurallar:** tamamlandı
- **Phase 2 — Solo Macera (AI DM) ve Macera Günlüğü:** tamamlandı
- Phase 3–5: yol haritası sayfalarında listelenir (Dünyalar, DM Stüdyosu, Macera Atölyesi)

### Solo Macera nasıl çalışır?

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
