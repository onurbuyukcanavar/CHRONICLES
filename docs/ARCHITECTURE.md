# Mimari

## Katmanlar

```
src/
  content/srd/     Statik SRD 5.2 verisi (TypeScript, tip güvenli). Tek doğruluk kaynağı.
  engine/          Saf, deterministik kural motoru. I/O yok, Prisma yok, React yok.
  server/          Sunucuya özel: Prisma, oturum/kimlik, kripto, sahiplik kontrolleri, denetim kaydı.
  ai/              LLM sağlayıcı arayüzü ve kayıt defteri (yalnızca sunucuda).
  app/             Next.js App Router: sayfalar (RSC) ve API route'ları.
  components/      İstemci bileşenleri (sihirbaz, karakter kâğıdı, zar masası, UI kiti).
  lib/             Paylaşılan zod şemaları ve navigasyon.
prisma/            Şema + SRD tohumlama betiği.
```

### Bağımlılık yönü

`content` ← `engine` ← `server` ← `app` (ve `components`). Motor yalnızca `content`'e bağımlıdır;
bu yüzden hem sunucuda (yetkili hesap) hem istemcide (anlık önizleme) aynı kod çalışır.
İstemcideki hesap **yalnızca önizlemedir**; kalıcı her değer sunucuda yeniden hesaplanır.

## Kural motoru (`src/engine`)

| Modül | Sorumluluk |
|---|---|
| `dice.ts` | Notasyon ayrıştırma (`4d6dl1`, `2d20kh1`, `d%`), atış, avantaj/dezavantaj, kritik zarları. RNG enjekte edilir. |
| `rules.ts` | Değiştiriciler, yeterlilik bonusu, XP eşikleri, puan satın alma/standart dizi/zar doğrulamaları, CP, ZS, beceri, pasif değerler, büyü KS. |
| `character.ts` | Oluşturma girdisinin doğrulanması ve kalıcı karakter kaydının üretilmesi. |
| `choices.ts` | Özellik seçimleri (Uzmanlık, ek diller) — oluşturma ve seviye atlamada ortak. |
| `sheet.ts` | Anlık görüntüden türetilmiş karakter kâğıdı (kurtarmalar, beceriler, saldırılar, ağırlık…). |
| `health.ts` | Hasar (direnç/bağışıklık, geçici CP, anında ölüm), iyileşme, ölüm kurtarmaları, dinlenmeler. |
| `checks.ts` | Yetenek kontrolü, saldırı, hasarlı kurtarma, inisiyatif sıralaması. |
| `progression.ts` | Seviye atlama planı (CP, alt sınıf, YPA, yeni özellikler, yuvalar, seçimler). |
| `spellcasting.ts` | Yuva tabloları (tam/yarım/anlaşma), harcama/yenileme, büyü zarı ölçekleme. |

Testler `src/engine/__tests__` altında; `sequenceRng` ile zar sonuçları sabitlenir.

## Sunucu ve güvenlik

- **Kimlik:** bcrypt parola özeti; veritabanı oturumu; çerezde rastgele jeton, DB'de yalnızca SHA-256 özeti (`httpOnly`, `sameSite=lax`).
- **Sahiplik:** her karakter erişimi `getOwnedCharacter(userId, id)` üzerinden; başkasının kaydı 404 döner (varlığı sızdırılmaz).
- **Mekanik eylemler:** `POST /api/characters/:id/actions` — zod ile ayrımlı birleşim; her eylem motor fonksiyonundan geçer, transaction içinde yazılır ve `AuditLog`'a kaydedilir.
- **Zarlar:** tüm atışlar sunucuda `crypto.randomInt` ile yapılır ve `DiceRoll` tablosuna yazılır. Yetenek puanı atışları HMAC ile imzalanır; istemci sahte havuz gönderemez.
- **AI anahtarları:** `.env` veya kullanıcı başına AES-256-GCM şifreli `AiCredential`. Anahtar hiçbir zaman istemciye dönmez; arayüz yalnızca "kayıtlı" bilgisini görür.
- **DM gizliliği (Phase 3–4 için hazır şema):** gizli alanlar (`dmNotes`, `isHidden`, `secret`) ayrı sütunlarda tutulur; oyuncuya giden sorgular bunları seçmez.

## Veri modeli

Prisma şeması Postgres'e taşınabilir şekilde yazıldı (enum ve skaler liste yok; esnek alanlar `Json`).
Karakter dev bir JSON değil: yetenekler, sınıflar, özellikler, yeterlilikler, eşyalar, büyüler,
yuvalar ve durumlar ayrı tablolardadır. Dünya, sahne, NPC, görev, karşılaşma, oyun oturumu,
savaş, hafıza ve günlük tabloları sonraki fazlar için hazırdır.

## Arayüz

- Tasarım belirteçleri `src/app/globals.css` içinde (Tailwind v4 `@theme`): eski altın, bordo, parşömen.
- Yazı tipleri: Cinzel (başlık), Cormorant Garamond (anlatı), Inter (arayüz) — `latin-ext` alt kümesiyle Türkçe karakterler.
- Kullanıcı tercihleri (`İngilizce terimler`, `Animasyonları azalt`) `(app)/layout.tsx` içinde `data-*` niteliklerine dönüşür ve CSS ile uygulanır.
- Karakter kâğıdı yazdırma/PDF için `@media print` kurallarıyla siyah-beyaz, tüm sekmeler açık basılır.
