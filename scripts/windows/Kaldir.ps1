# CHRONICLES'ı kaldırır. Kayıtlar (karakterler, maceralar, kampanyalar) ancak kullanıcı onaylarsa silinir.
Add-Type -AssemblyName System.Windows.Forms
# Program klasöründen çık: çalışma dizini klasörü kilitlemesin
Set-Location $env:TEMP
$dest = Join-Path $env:LOCALAPPDATA "Programs\CHRONICLES"
$dataRoot = Join-Path $env:LOCALAPPDATA "CHRONICLES"
$startMenu = Join-Path ([Environment]::GetFolderPath("Programs")) "CHRONICLES"
$desktopLink = Join-Path ([Environment]::GetFolderPath("Desktop")) "CHRONICLES.lnk"

$sure = [System.Windows.Forms.MessageBox]::Show("CHRONICLES bu bilgisayardan kaldırılsın mı?", "CHRONICLES'ı kaldır", "YesNo", "Question")
if ($sure -ne "Yes") { exit 0 }

$stop = Join-Path $dest "Kapat.ps1"
if (Test-Path $stop) { & $stop -Quiet }

$wipe = [System.Windows.Forms.MessageBox]::Show(
  "Kayıtların (hesaplar, karakterler, maceralar, kampanyalar) da silinsin mi?`n`nHayır dersen kayıtlar kalır; yeniden kurduğunda kaldığın yerden devam edersin.`nKonum: $dataRoot",
  "CHRONICLES'ı kaldır", "YesNo", "Warning")

Remove-Item $desktopLink -Force -ErrorAction SilentlyContinue
Remove-Item $startMenu -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item $dest -Recurse -Force -ErrorAction SilentlyContinue
if ($wipe -eq "Yes") { Remove-Item $dataRoot -Recurse -Force -ErrorAction SilentlyContinue }

[System.Windows.Forms.MessageBox]::Show("CHRONICLES kaldırıldı.", "CHRONICLES", "OK", "Information") | Out-Null
