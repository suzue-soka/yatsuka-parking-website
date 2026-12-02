# Re-enter only the Parking Web login (user ID, staff ID, password). Keeps the URL and the ingest secret.
$ErrorActionPreference = 'Stop'
$file = Join-Path (Join-Path $env:LOCALAPPDATA 'yatsuka-parkingweb') 'config.json'
$cfg = (Get-Content -Raw -Encoding UTF8 $file).TrimStart([char]0xFEFF) | ConvertFrom-Json
Write-Host "URL actual: $($cfg.parkingWeb.url)"
Write-Host "ID de usuario actual: [$($cfg.parkingWeb.userId)]   ID de empleado actual: [$($cfg.parkingWeb.staffId)]"
$userId = (Read-Host 'ユーザーID (user ID)').Trim()
$staffId = (Read-Host '係員ID (staff ID)').Trim()
$pw = Read-Host 'Parking Web password' -AsSecureString
$cfg.parkingWeb.userId = $userId
$cfg.parkingWeb.staffId = $staffId
$cfg.parkingWeb.passwordEncrypted = (ConvertFrom-SecureString $pw)
$cfg | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $file
Write-Host 'Guardado. Ahora ejecuta .\probar-descarga.bat'
