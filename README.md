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
| `npm test` | Vitest birim testleri (motor) |
| `npm run typecheck` | TypeScript kontrolü |
| `npm run db:reset` | Veritabanını sıfırla ve yeniden tohumla |
| `npm run db:studio` | Prisma Studio |

## Yapay zekâ anahtarları

Uygulama anahtarsız tamamen çalışır (karakterler, zarlar, kurallar). AI DM için ya `.env` içine
`ANTHROPIC_API_KEY` / `OPENAI_API_KEY` ekle ya da **Ayarlar** sayfasından kişisel anahtarını gir
(AES-256-GCM ile şifrelenip sunucuda saklanır, tarayıcıya asla geri gönderilmez).

## Durum

- **Phase 0 — Temel altyapı:** tamamlandı
- **Phase 1 — Karakterler ve kurallar:** tamamlandı
- Phase 2–5: yol haritası sayfalarında listelenir (Solo Macera, Dünyalar, DM Stüdyosu, Macera Atölyesi, Günlük)

Ayrıntılar: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DECISIONS.md](docs/DECISIONS.md).

## Lisans ve atıf

Oyun kuralı içeriği **System Reference Document 5.2** temel alınarak Türkçeye uyarlanmıştır;
SRD 5.2, Wizards of the Coast LLC tarafından **CC-BY-4.0** lisansıyla yayımlanmıştır.
Bkz. [src/content/srd/LICENSE.md](src/content/srd/LICENSE.md). SRD dışı kitap içeriği kullanılmaz.
