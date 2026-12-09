# Mimari

## Katmanlar

```
src/
  content/srd/     Statik SRD 5.2 verisi (TypeScript, tip güvenli). Tek doğruluk kaynağı.
  engine/          Saf, deterministik kural motoru. I/O yok, Prisma yok, React yok.
  server/          Sunucuya özel: Prisma, oturum/kimlik, kripto, sahiplik kontrolleri, denetim kaydı.
  ai/              AI DM: sabit araç seti (dm-tools), sağlayıcıdan bağımsız tur döngüsü (loop),
                   Anthropic bağdaştırıcısı ve sağlayıcı kayıt defteri.
  server/dm/       AI DM sunucu servisleri: araç yürütücüsü, sistem istemi, durum/oyuncu görünümü, oturum.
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
| `atmosphere.ts` | Sahne parametrelerinin normalleştirilmesi, görsel tema (palet, vinyet, parçacık, şimşek, titreşim) ve ses profili türetme. |
| `map.ts` | Keşif düzeyleri (geri gitmez), oyuncu harita görünümü (sis perdesi, sır/gizli bağlantı ayıklama), koordinat sınırlama. |
| `encounter.ts` | SRD canavar örnekleme, inisiyatif, sıra/tur ilerletme, canavar saldırısı, canavar hasarı (zafiyet/bağışıklık), sağlık kademesi, karşılaşma XP'si. |

Testler `src/engine/__tests__` ve `src/ai/__tests__` altında; `sequenceRng` ile zar sonuçları sabitlenir,
tur döngüsü sahte model ile test edilir.

## AI Dungeon Master (Phase 2)

```
Oyuncu eylemi ──► POST /api/adventures/:id/turn ──► prepareAction (sahiplik, AI sağlayıcısı, kilit, bekleyen zar)
                                                     │
            DmMessage (append-only geçmiş) ◄── runLoop ──► makeCaller: anthropicCaller | ollamaCaller (akış)
                                                     │            ▲
                    executeTool / validateRoll ◄─────┘            │ tool_result
                    (engine + Prisma, sahiplik kapsamlı) ─────────┘
                                                     │
            NDJSON akışı ──► istemci: text parçaları, motor olay kartları, son genel görünüm
```

- **Sabit araç seti** (`src/ai/dm-tools.ts`): 15 araç; JSON şeması `strict: true` + `eager_input_streaming`,
  girdi her zaman Zod ile yeniden doğrulanır. Sayısal sınırlar (KS 1–30, altın ±1000, XP üst sınırı seviyeye göre,
  SRD canavar/eşya anahtarları) motor tarafında uygulanır.
- **Tur döngüsü** (`src/ai/loop.ts`) sağlayıcı ve veritabanından bağımsızdır; `stop_reason` kuralları:
  `refusal` → araçlar çalışmaz; `max_tokens` + `tool_use` → tur iptal; `pause_turn` → yeniden gönder.
  Geçmiş her zaman bir asistan mesajıyla biter (hata durumunda yer tutucu not yazılır) ki rol sırası bozulmasın.
- **Zar duraklatması:** `request_roll` önce doğrulanır, `GameSession.pendingRoll`'a yazılır ve döngü durur.
  `POST /api/adventures/:id/roll` zarı sunucu RNG'siyle çözer, aynı asistan mesajındaki tüm araç sonuçlarını
  sırasıyla tek kullanıcı mesajında gönderir ve anlatımı sürdürür.
- **Önbellek ve düşünme bağlama:** sistem istemi ve araç dizisi oturum başında dondurulur (`GameSession.systemPrompt`,
  `aiModel`); modelin içerik blokları (düşünme dahil) `DmMessage.content`'te birebir saklanır ve aynen geri gönderilir.
  Değişen durum sistem istemine değil, her oyuncu mesajından sonra eklenen `role: "system"` mesajına yazılır.
- **Sıkıştırma:** dönem geçmişi ~240 bin karakteri aşınca model tüm dönemi özetler (`MemoryRecord kind=summary`),
  `epoch` artar ve yeni dönem yalnızca özet + yeni eylemle başlar (eski mesajlar silinmez, sadece gönderilmez).
- **Görünürlük:** oyuncu görünümü (`publicView`) yalnızca asistanın `text` bloklarını, oyuncu mesajlarını ve
  motorun ürettiği `PublicEvent` kartlarını içerir. Düşünme blokları, araç girdileri/sonuçları, sistem istemi,
  `secret` hafıza kayıtları ve canavarların sayısal CP'si istemciye gönderilmez (CP yerine sağlık kademesi).
  Oyuncuya zar isteğinde KS gösterilmez; sonuç kartında gösterilir.
- **Eşzamanlılık:** aynı oturumda tek tur çalışır (süreç içi kilit + bekleyen zar kontrolü). Çok örnekli
  dağıtımda kilit veritabanına taşınmalıdır (bkz. DECISIONS #13).
- **Sağlayıcılar** (`src/ai/provider.ts`): `makeCaller` oturumun sabitlendiği sağlayıcıya göre
  `anthropicCaller` ya da `ollamaCaller` döndürür; döngü, araçlar ve yürütücü sağlayıcıdan bağımsızdır.
  Ollama biçim dönüşümü saf fonksiyonlardadır (`src/ai/ollama-format.ts`, testli). Özetleme her çağırıcıyla
  çalışır; eşik sağlayıcıya göre değişir (DECISIONS #18).

## Hazır Macera / oyun kitabı (AI'sız)

```
Seçim ──► POST /api/adventures/:id/act ──► gamebookAct (sahiplik, kilit, seçim uygun mu?)
                                             │
     src/engine/gamebook.ts (saf: koşullar, doğrulama) ── src/content/adventures/* (özgün sahne grafikleri)
                                             │
     execute.ts (AI DM ile aynı yürütücü): beceri kontrolü, start_combat, saldırı, monster_attack, ödüller
                                             │
     StoryEvent (narration / player-action / engine) ──► gamebookView (genel görünüm + mevcut seçimler)
```

- Modül durumu (`moduleKey`, bayraklar, ziyaret edilen sahneler, kullanılmış seçimler, süren savaş) sunucuda
  `GameSession.flags` içinde tutulur ve istemciye gönderilmez; istemci yalnızca o an seçilebilir seçimlerin
  etiketlerini ve ipuçlarını (ör. "Gizlilik") görür. KS gizlidir, sonuç kartında gösterilir.
- Savaşta canavarlar sunucuda otomatik oynar (ilk SRD saldırı eylemi); oyuncuya silah, saldırı/kurtarma/
  iyileştirme büyüleri, iksir ve (sahne izin veriyorsa) kaçış sunulur. 0 CP kuralı: DECISIONS #17.
- Her modül `validateModule` ile testte doğrulanır: kırık bağlantı, ulaşılamayan sahne, koşulsuz çıkışı
  olmayan sahne, tekrarlanarak ödül toplanabilen seçim, geçersiz SRD canavar/eşya/beceri/durum anahtarı.

## Dünya, harita ve atmosfer (Phase 3)

- **Ayrık katmanlar:** harita görseli (`GameMap`, ileride `imageAssetId`), koordinatlar (`MapMarker`) ve oyun verisi
  (`Location`, `LocationLink`) ayrı tablolardır. Bir mekân haritada olmadan da var olabilir.
- **Harita kaynağı:** hazır maceralar kod içindeki dünya şablonlarını (`src/content/worlds`) kullanır; Serbest Macera
  kullanıcının dünyasını (`GameSession.worldId`). İkisi de `WorldMapData` biçimine dönüştürülür (`src/server/world/discovery.ts`).
- **Keşif:** `Discovery` tablosunda oturum başına (`entityType=location`) tutulur; `revealLocations` yalnızca yükseltir.
  Oyuncu görünümü `playerMapView` ile sunucuda üretilir ve `publicView.map` olarak gider; DM görünümü (`/api/worlds/:id`)
  yalnızca dünyanın sahibine döner.
- **Keşif tetikleyicileri:** hazır macerada sahnenin `place` alanı (girişte "Bilinen") ve `reveal` etkisi; AI DM'de
  `set_scene` konumunun dünya mekânıyla eşleşmesi ve `reveal_location` aracı. Eşleşmeyen ad reddedilir.
- **Atmosfer:** sahne JSON'u (`GameSession.scene`) zaman, hava, sıcaklık, görüş, mekân türü, ses profili ve `placeId`
  taşır. İstemci `visualTheme`/`soundProfileFor` ile görseli ve sesi türetir (`SceneAtmosphere`).
- **Ses motoru (`src/audio/ambience.ts`):** Web Audio ile gürültü tabanlı katmanlar, rastgele olay zamanlayıcıları,
  oluşturulmuş yankı ve ölçek tabanlı üretken müzik; katman değişimleri yumuşak geçişlidir. Dosya yok; ileride lisanslı
  dosyalar `Asset`/`AudioProfile` üzerinden aynı katman arayüzüne bağlanabilir.

## Sunucu ve güvenlik

- **Kimlik:** bcrypt parola özeti; veritabanı oturumu; çerezde rastgele jeton, DB'de yalnızca SHA-256 özeti (`httpOnly`, `sameSite=lax`).
- **Sahiplik:** her karakter erişimi `getOwnedCharacter(userId, id)` üzerinden; başkasının kaydı 404 döner (varlığı sızdırılmaz).
- **Mekanik eylemler:** `POST /api/characters/:id/actions` — zod ile ayrımlı birleşim; her eylem motor fonksiyonundan geçer, transaction içinde yazılır ve `AuditLog`'a kaydedilir.
- **Zarlar:** tüm atışlar sunucuda `crypto.randomInt` ile yapılır ve `DiceRoll` tablosuna yazılır. Yetenek puanı atışları HMAC ile imzalanır; istemci sahte havuz gönderemez.
- **AI anahtarları:** `.env` veya kullanıcı başına AES-256-GCM şifreli `AiCredential`. Anahtar hiçbir zaman istemciye dönmez; arayüz yalnızca "kayıtlı" bilgisini görür.
- **DM gizliliği:** gizli alanlar (`secrets`, `isHidden`, `secret`) ayrı sütunlarda tutulur. Oyuncu haritası sunucuda keşif filtresinden geçer; sırlar, gizli mekânlar (keşfedilmedikçe) ve gizli bağlantılar istemciye hiç gönderilmez.
- **Dünya sahipliği:** tüm dünya/mekân/bağlantı işlemleri `getOwnedWorld` üzerinden; bağlantının iki ucu da aynı dünyada olmalı. Dünya değişiklikleri `AuditLog`'a (`entityType=World`) yazılır.

## Veri modeli

Prisma şeması Postgres'e taşınabilir şekilde yazıldı (enum ve skaler liste yok; esnek alanlar `Json`).
Karakter dev bir JSON değil: yetenekler, sınıflar, özellikler, yeterlilikler, eşyalar, büyüler,
yuvalar ve durumlar ayrı tablolardadır. Oyun oturumu (`GameSession`), AI geçmişi (`DmMessage`),
savaş (`CombatSession`/`Combatant`), motor olayları (`StoryEvent type=engine`), AI hafızası (`MemoryRecord`)
ve oyuncu günlüğü (`JournalEntry`) Phase 2'de kullanılmaya başlandı. Dünya, sahne, NPC, görev ve karşılaşma
tabloları sonraki fazlar için hazırdır.

## Arayüz

- Tasarım belirteçleri `src/app/globals.css` içinde (Tailwind v4 `@theme`): eski altın, bordo, parşömen.
- Yazı tipleri: Cinzel (başlık), Cormorant Garamond (anlatı), Inter (arayüz) — `latin-ext` alt kümesiyle Türkçe karakterler.
- Kullanıcı tercihleri (`İngilizce terimler`, `Animasyonları azalt`) `(app)/layout.tsx` içinde `data-*` niteliklerine dönüşür ve CSS ile uygulanır.
- Karakter kâğıdı yazdırma/PDF için `@media print` kurallarıyla siyah-beyaz, tüm sekmeler açık basılır.
