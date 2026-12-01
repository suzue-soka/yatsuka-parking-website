# One-time setup on the office PC (run in PowerShell as the Windows user that will run the task).
#   powershell -ExecutionPolicy Bypass -File setup.ps1 -EveryHours <n>
# Asks for the Parking Web login and the ingest secret, stores the secrets encrypted with Windows
# DPAPI for this Windows user, installs the browser, and registers the scheduled task
# "Yatsuka ParkingWeb download" (runs whether the user is logged on or not).
param(
  [Parameter(Mandatory = $true)][int]$EveryHours,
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
npm install --no-audit --no-fund
npx playwright install chromium
Pop-Location

$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$here\download.mjs`"" -WorkingDirectory $here
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Hours $EveryHours)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
$cred = Get-Credential -UserName "$env:USERDOMAIN\$env:USERNAME" -Message 'Windows password of this account (needed to run the task while nobody is logged on)'
Register-ScheduledTask -TaskName 'Yatsuka ParkingWeb download' -Action $action -Trigger $trigger -Settings $settings `
  -User $cred.UserName -Password $cred.GetNetworkCredential().Password -RunLevel Limited -Force | Out-Null
Write-Host "Done. Log: $home2\download.log"
