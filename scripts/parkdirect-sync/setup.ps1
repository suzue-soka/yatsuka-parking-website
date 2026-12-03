# One-time setup on the office PC (run in PowerShell as the Windows user that will run the task).
#   powershell -ExecutionPolicy Bypass -File setup.ps1
# Asks for the Park Direct login and the sync secret, stores the secrets encrypted with Windows DPAPI
# for this Windows user, installs the browser, and registers the scheduled task
# "Yatsuka Park Direct sync" (every 15 minutes, whether the user is logged on or not).
param(
  [string]$SiteUrl = 'https://www.yatsuka-parking.jp'
)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$home2 = Join-Path $env:LOCALAPPDATA 'yatsuka-parkdirect'
New-Item -ItemType Directory -Force -Path $home2 | Out-Null

$loginUrl = Read-Host 'Park Direct login page address (https://mgt.park-direct.jp/<code>/login, shown after logging out)'
if ($loginUrl -notmatch '^https://mgt\.park-direct\.jp/[A-Za-z0-9_-]+/login$') { throw 'That is not a Park Direct company login address.' }
$loginId = Read-Host 'Park Direct ID'
$pw = Read-Host 'Park Direct password' -AsSecureString
$sync = Read-Host 'PARKDIRECT_SYNC_SECRET (same value as in Vercel)' -AsSecureString

$config = [ordered]@{
  siteUrl = $SiteUrl
  parkDirect = [ordered]@{
    loginId = $loginId
    loginUrl = $loginUrl
    passwordEncrypted = (ConvertFrom-SecureString $pw)
  }
  syncSecretEncrypted = (ConvertFrom-SecureString $sync)
}
# Written without a BOM (Set-Content -Encoding UTF8 adds one in Windows PowerShell 5.1).
[IO.File]::WriteAllText((Join-Path $home2 'config.json'), ($config | ConvertTo-Json -Depth 4))

Push-Location $here
npm install --no-audit --no-fund
npx.cmd playwright install chromium   # npx.ps1 is blocked by the execution policy on the office PC
Pop-Location

$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$here\sync.mjs`"" -WorkingDirectory $here
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 15)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -MultipleInstances IgnoreNew
# Asked in this window: the Get-Credential dialog does not appear on the office PC (2026-12-02, 2026-12-03).
$user = "$env:USERDOMAIN\$env:USERNAME"
$sec = Read-Host "Windows password of $user (not the PIN; needed to run the task while nobody is logged on)" -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec))
Register-ScheduledTask -TaskName 'Yatsuka Park Direct sync' -Action $action -Trigger $trigger -Settings $settings `
  -User $user -Password $plain -RunLevel Limited -Force | Out-Null
$plain = $null
Write-Host "Done. Log: $home2\sync.log"
