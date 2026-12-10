# CHRONICLES'ın arka plandaki yerel sunucusunu kapatır.
param([switch]$Quiet)
$data = Join-Path $env:LOCALAPPDATA "CHRONICLES\data"
$runtime = Join-Path $PSScriptRoot "runtime\node.exe"
$stopped = $false

$pidFile = Join-Path $data "server.pid"
if (Test-Path $pidFile) {
  $id = [int](Get-Content $pidFile -Raw).Trim()
  $p = Get-Process -Id $id -ErrorAction SilentlyContinue
  # Yalnızca bizim node.exe'mizi kapat (PID başka bir programa geçmiş olabilir)
  if ($p -and $p.Path -eq $runtime) { Stop-Process -Id $id -Force; $stopped = $true }
  Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
}
Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $runtime } | ForEach-Object { Stop-Process -Id $_.Id -Force; $stopped = $true }

if (-not $Quiet) {
  Add-Type -AssemblyName System.Windows.Forms
  $msg = if ($stopped) { "CHRONICLES kapatıldı." } else { "CHRONICLES zaten kapalı." }
  [System.Windows.Forms.MessageBox]::Show($msg, "CHRONICLES", "OK", "Information") | Out-Null
}
