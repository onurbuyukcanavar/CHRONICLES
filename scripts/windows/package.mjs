// Windows masaüstü paketi: `npm run package:win`
// Çıktı: release/CHRONICLES-Kurulum.zip — içinde Kur.cmd, BENIOKU.txt ve files/ (bağımsız sunucu, Node çalışma ortamı,
// SRD içeriği yüklü boş veritabanı şablonu, başlat/kapat/kur/kaldır betikleri ve simge).
// Güvenlik: geliştirme .env dosyası (API anahtarları) pakete girmez; her kurulum kendi gizli anahtarını üretir.
import { execSync } from "node:child_process";
import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.cwd();
if (!/provider\s*=\s*"sqlite"/.test(readFileSync(join(root, "prisma", "schema.prisma"), "utf8"))) {
  console.error("Masaüstü paketi SQLite sürümüne bağlıdır; proje artık Postgres kullanıyor.");
  console.error("Paketi üretmek için: git checkout masaustu-v0.1.0 && npm install && npm run package:win");
  process.exit(1);
}
const out = join(root, "release");
const stage = join(out, "CHRONICLES-Kurulum");
const files = join(stage, "files");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const run = (cmd, env = {}) => execSync(cmd, { stdio: "inherit", cwd: root, env: { ...process.env, ...env } });

/** Bağlantıları (Windows junction/symlink) gerçek kopyaya çevirerek kopyalar: paket her klasöre taşınabilir olsun. */
function copyResolved(src, dst) {
  const st = lstatSync(src);
  if (st.isSymbolicLink()) return copyResolved(realpathSync(src), dst);
  if (statSync(src).isDirectory()) {
    mkdirSync(dst, { recursive: true });
    for (const name of readdirSync(src)) copyResolved(join(src, name), join(dst, name));
    return;
  }
  mkdirSync(dirname(dst), { recursive: true });
  copyFileSync(src, dst);
}

/** PowerShell 5.1 Türkçe karakterleri doğru okusun diye .ps1 dosyaları BOM'lu UTF-8 yazılır. */
function writeBom(dst, text) {
  writeFileSync(dst, "﻿" + text.replace(/^﻿/, "").replace(/\r?\n/g, "\r\n"), "utf8");
}

console.log("» Eski çıktı temizleniyor");
rmSync(out, { recursive: true, force: true });
mkdirSync(files, { recursive: true });

console.log("» Bağımsız sunucu derleniyor");
run("npx next build", { CHRONICLES_STANDALONE: "1" });

console.log("» Sunucu dosyaları kopyalanıyor");
const app = join(files, "app");
copyResolved(join(root, ".next", "standalone"), app);
for (const f of [".env", ".env.production"]) rmSync(join(app, f), { force: true });
cpSync(join(root, ".next", "static"), join(app, ".next", "static"), { recursive: true });
if (existsSync(join(root, "public"))) cpSync(join(root, "public"), join(app, "public"), { recursive: true });

console.log("» Veritabanı şablonu (SRD 5.2 içeriği) hazırlanıyor");
const template = join(app, "template.db");
const dbUrl = "file:" + template.replace(/\\/g, "/");
run("npx prisma db push --skip-generate", { DATABASE_URL: dbUrl });
run("npx tsx prisma/seed.ts", { DATABASE_URL: dbUrl });
rmSync(template + "-journal", { force: true });

console.log("» Node.js çalışma ortamı ekleniyor");
mkdirSync(join(files, "runtime"), { recursive: true });
copyFileSync(process.execPath, join(files, "runtime", "node.exe"));
const nodeLicense = join(dirname(process.execPath), "LICENSE");
if (existsSync(nodeLicense)) copyFileSync(nodeLicense, join(files, "runtime", "LICENSE-nodejs.txt"));

console.log("» Betikler ve simge ekleniyor");
const win = join(root, "scripts", "windows");
for (const s of ["CHRONICLES.ps1", "Kapat.ps1", "Kur.ps1", "Kaldir.ps1"]) writeBom(join(files, s), readFileSync(join(win, s), "utf8"));
copyFileSync(join(win, "chronicles.ico"), join(files, "chronicles.ico"));
copyFileSync(join(root, "src", "content", "srd", "LICENSE.md"), join(files, "LICENSE-SRD.md"));
writeFileSync(join(files, "VERSION.txt"), `CHRONICLES ${pkg.version}\r\nNode.js ${process.version}\r\nDerleme: ${new Date().toISOString()}\r\n`);

// Kur.cmd: çift tıklanır; PowerShell betiğini bu oturum için izinli çalıştırır (sistem ayarı değişmez)
writeFileSync(join(stage, "Kur.cmd"), `@echo off\r\necho CHRONICLES kuruluyor, lutfen bekleyin...\r\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0files\\Kur.ps1"\r\n`);
writeFileSync(join(stage, "BENIOKU.txt"), "﻿" + `CHRONICLES ${pkg.version} — Kurulum
==========================================

KURMAK
  1. Bu klasördeki "Kur.cmd" dosyasına çift tıkla.
     (Windows "bilinmeyen yayıncı" uyarısı gösterirse: "Ek bilgi" → "Yine de çalıştır".)
  2. Kurulum bitince masaüstünde CHRONICLES simgesi oluşur.

OYNAMAK
  - Masaüstündeki CHRONICLES simgesine çift tıkla. Oyun varsayılan tarayıcında açılır
    (adres: http://127.0.0.1:3737). İnternet gerekmez; oyun yalnızca bu bilgisayarda çalışır.
  - İlk açılışta "Kayıt ol" ile kendi hesabını oluştur.
  - Tarayıcıyı kapatmak oyunu kapatmaz; arka plandaki sunucuyu tamamen kapatmak için
    Başlat menüsü → CHRONICLES → "CHRONICLES'ı Kapat".

KAYITLAR
  Hesapların, karakterlerin, maceraların ve kampanyaların şurada saklanır:
    %LOCALAPPDATA%\\CHRONICLES\\data
  Yeni sürümü kurmak kayıtları silmez. Yedek almak için bu klasörü kopyalaman yeterli.

KALDIRMAK
  Başlat menüsü → CHRONICLES → "CHRONICLES'ı Kaldır". Kayıtların silinip silinmeyeceği ayrıca sorulur.

YAPAY ZEKÂ (İSTEĞE BAĞLI)
  Hazır Maceralar, karakterler, zarlar, DM Stüdyosu ve kodeks yapay zekâ olmadan çalışır.
  Serbest Macera (AI DM) ve Atölye önerileri için Ayarlar'dan Claude, OpenAI ya da yerel model (Ollama) seçilebilir.

LİSANSLAR
  Oyun kuralı içeriği SRD 5.2'ye (CC-BY-4.0) dayanır — bkz. files\\LICENSE-SRD.md.
  Paket, Node.js çalışma ortamını (MIT lisansı) içerir — bkz. files\\runtime\\LICENSE-nodejs.txt.
`.replace(/\r?\n/g, "\r\n"));

console.log("» Zip oluşturuluyor");
const zip = join(out, "CHRONICLES-Kurulum.zip");
execSync(`powershell -NoProfile -Command "Compress-Archive -Path '${stage}' -DestinationPath '${zip}' -CompressionLevel Optimal"`, { stdio: "inherit" });
const mb = (statSync(zip).size / 1024 / 1024).toFixed(1);
console.log(`✓ Hazır: ${zip} (${mb} MB)`);
