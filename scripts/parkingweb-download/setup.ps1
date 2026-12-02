# One-time setup on the office PC (run in PowerShell as the Windows user that will run the task).
#   powershell -ExecutionPolicy Bypass -File setup.ps1
# Asks for the Parking Web login and the ingest secret, stores the secrets encrypted with Windows
# DPAPI for this Windows user, installs the browser, and registers the scheduled task
# "Yatsuka ParkingWeb download" (runs whether the user is logged on or not).
param(
  [string]$SiteUrl = 'https://www.yatsuka-parking.jp'
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$home2 = Join-Path $env:LOCALAPPDATA 'yatsuka-parkingweb'
New-Item -ItemType Directory -Force -Path $home2 | Out-Null

$url = Read-Host 'Parking Web login URL'
$userId = Read-Host 'ユーザーID (user ID)'
$staffId = Read-Host '係員ID (staff ID)'
$pw = Read-Host 'Parking Web password' -AsSecureString
$ingest = Read-Host 'PARKINGWEB_INGEST_SECRET (same value as in Vercel)' -AsSecureString

$config = [ordered]@{
  siteUrl = $SiteUrl
  parkingWeb = [ordered]@{
    url = $url
    userId = $userId
    staffId = $staffId
    passwordEncrypted = (ConvertFrom-SecureString $pw)
  }
  ingestSecretEncrypted = (ConvertFrom-SecureString $ingest)
}
$config | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 (Join-Path $home2 'config.json')

Push-Location $here
npm.cmd install --no-audit --no-fund
npx.cmd playwright install chromium
Pop-Location

$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$here\download.mjs`"" -WorkingDirectory $here
# Four downloads a day (owner, 2026-12-02): 01:00, 07:00, 13:00, 19:00 (PC clock, JST).
$trigger = @('01:00', '07:00', '13:00', '19:00') | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ }
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
$cred = Get-Credential -UserName "$env:USERDOMAIN\$env:USERNAME" -Message 'Windows password of this account (needed to run the task while nobody is logged on)'
Register-ScheduledTask -TaskName 'Yatsuka ParkingWeb download' -Action $action -Trigger $trigger -Settings $settings `
  -User $cred.UserName -Password $cred.GetNetworkCredential().Password -RunLevel Limited -Force | Out-Null
Write-Host "Done. Log: $home2\download.log"
