# CHRONICLES kurulumu: programı kullanıcının kendi klasörüne kopyalar (yönetici izni gerekmez),
# masaüstüne ve Başlat menüsüne kısayollar ekler. Var olan kayıtlara dokunmaz.
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Windows.Forms

$src = $PSScriptRoot
$dest = Join-Path $env:LOCALAPPDATA "Programs\CHRONICLES"
$startMenu = Join-Path ([Environment]::GetFolderPath("Programs")) "CHRONICLES"
$desktop = [Environment]::GetFolderPath("Desktop")
$ps = Join-Path $env:SystemRoot "System32\WindowsPowerShell\v1.0\powershell.exe"

try {
  # Açık bir sürüm varsa önce kapat (dosyalar kilitli olmasın)
  $oldStop = Join-Path $dest "Kapat.ps1"
  if (Test-Path $oldStop) { & $ps -NoProfile -ExecutionPolicy Bypass -File $oldStop -Quiet }

  if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
  New-Item -ItemType Directory -Force $dest | Out-Null
  Copy-Item (Join-Path $src "*") $dest -Recurse -Force

  $shell = New-Object -ComObject WScript.Shell
  function New-Shortcut([string]$path, [string]$script, [string]$desc) {
    $lnk = $shell.CreateShortcut($path)
    $lnk.TargetPath = $ps
    $lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $dest $script)`""
    $lnk.WorkingDirectory = $dest
    $lnk.IconLocation = (Join-Path $dest "chronicles.ico")
    $lnk.Description = $desc
    $lnk.WindowStyle = 7
    $lnk.Save()
  }

  New-Item -ItemType Directory -Force $startMenu | Out-Null
  New-Shortcut (Join-Path $desktop "CHRONICLES.lnk") "CHRONICLES.ps1" "CHRONICLES'ı başlat"
  New-Shortcut (Join-Path $startMenu "CHRONICLES.lnk") "CHRONICLES.ps1" "CHRONICLES'ı başlat"
  New-Shortcut (Join-Path $startMenu "CHRONICLES'ı Kapat.lnk") "Kapat.ps1" "Arka plandaki CHRONICLES sunucusunu kapat"
  New-Shortcut (Join-Path $startMenu "CHRONICLES'ı Kaldır.lnk") "Kaldir.ps1" "CHRONICLES'ı bilgisayardan kaldır"

  $answer = [System.Windows.Forms.MessageBox]::Show(
    "CHRONICLES kuruldu.`n`nMasaüstündeki CHRONICLES simgesiyle açabilirsin. Oyun tarayıcında açılır; internet gerekmez.`n`nŞimdi açılsın mı?",
    "CHRONICLES kurulumu", "YesNo", "Information")
  if ($answer -eq "Yes") { Start-Process $ps -ArgumentList "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$(Join-Path $dest 'CHRONICLES.ps1')`"" -WindowStyle Hidden }
} catch {
  [System.Windows.Forms.MessageBox]::Show("Kurulum tamamlanamadı:`n$($_.Exception.Message)", "CHRONICLES kurulumu", "OK", "Error") | Out-Null
  exit 1
}
