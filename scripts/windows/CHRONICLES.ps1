# CHRONICLES başlatıcısı — yerel sunucuyu (yalnızca bu bilgisayar: 127.0.0.1) arka planda açar ve tarayıcıda gösterir.
# Kayıtlar program klasöründen ayrı tutulur: %LOCALAPPDATA%\CHRONICLES\data (güncelleme/yeniden kurulum kayıtları silmez).
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms

$root = $PSScriptRoot
$node = Join-Path $root "runtime\node.exe"
$app = Join-Path $root "app"
$data = Join-Path $env:LOCALAPPDATA "CHRONICLES\data"
$port = 3737
$url = "http://127.0.0.1:$port"
# Otomatik testler için: CHRONICLES_NO_BROWSER=1 tarayıcı açmaz
function Open-Game { if ($env:CHRONICLES_NO_BROWSER -ne "1") { Start-Process $url } }

function Show-Error([string]$text) {
  [System.Windows.Forms.MessageBox]::Show($text, "CHRONICLES", "OK", "Error") | Out-Null
}

function Test-Ready {
  try { (Invoke-WebRequest -UseBasicParsing -TimeoutSec 2 "$url/login").StatusCode -eq 200 } catch { $false }
}

# Zaten açıksa yalnızca tarayıcıyı aç
if (Test-Ready) { Open-Game; exit 0 }

if (-not (Test-Path $node) -or -not (Test-Path (Join-Path $app "server.js"))) {
  Show-Error "Program dosyaları eksik. Lütfen CHRONICLES'ı yeniden kur."
  exit 1
}

New-Item -ItemType Directory -Force $data | Out-Null

# İlk açılış: boş, SRD içeriği yüklü veritabanını kopyala
$db = Join-Path $data "chronicles.db"
if (-not (Test-Path $db)) { Copy-Item (Join-Path $app "template.db") $db }

# Kuruluma özel gizli anahtar (oturum ve şifreleme için); yalnızca bu bilgisayarda saklanır
$secretFile = Join-Path $data "secret.key"
if (-not (Test-Path $secretFile)) {
  $bytes = New-Object byte[] 48
  [System.Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
  [IO.File]::WriteAllText($secretFile, [Convert]::ToBase64String($bytes))
}

$env:NODE_ENV = "production"
$env:PORT = "$port"
$env:HOSTNAME = "127.0.0.1"
$env:DATABASE_URL = "file:" + ($db -replace "\\", "/")
$env:APP_SECRET = (Get-Content $secretFile -Raw).Trim()
$env:COOKIE_SECURE = "0"
$env:NEXT_TELEMETRY_DISABLED = "1"

$proc = Start-Process -FilePath $node -ArgumentList "server.js" -WorkingDirectory $app -WindowStyle Hidden -PassThru `
  -RedirectStandardOutput (Join-Path $data "server.log") -RedirectStandardError (Join-Path $data "server-error.log")
Set-Content -Path (Join-Path $data "server.pid") -Value $proc.Id

for ($i = 0; $i -lt 60; $i++) {
  Start-Sleep -Milliseconds 500
  if ($proc.HasExited) { break }
  if (Test-Ready) { Open-Game; exit 0 }
}

Show-Error "CHRONICLES başlatılamadı. Ayrıntılar: $(Join-Path $data 'server-error.log')"
exit 1
