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

$loginId = Read-Host 'Park Direct ID'
$pw = Read-Host 'Park Direct password' -AsSecureString
$sync = Read-Host 'PARKDIRECT_SYNC_SECRET (same value as in Vercel)' -AsSecureString

$config = [ordered]@{
  siteUrl = $SiteUrl
  parkDirect = [ordered]@{
    loginId = $loginId
    passwordEncrypted = (ConvertFrom-SecureString $pw)
  }
  syncSecretEncrypted = (ConvertFrom-SecureString $sync)
}
$config | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 (Join-Path $home2 'config.json')

Push-Location $here
npm install --no-audit --no-fund
npx playwright install chromium
Pop-Location

$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$here\sync.mjs`"" -WorkingDirectory $here
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).Date -RepetitionInterval (New-TimeSpan -Minutes 15)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -MultipleInstances IgnoreNew
$cred = Get-Credential -UserName "$env:USERDOMAIN\$env:USERNAME" -Message 'Windows password of this account (needed to run the task while nobody is logged on)'
Register-ScheduledTask -TaskName 'Yatsuka Park Direct sync' -Action $action -Trigger $trigger -Settings $settings `
  -User $cred.UserName -Password $cred.GetNetworkCredential().Password -RunLevel Limited -Force | Out-Null
Write-Host "Done. Log: $home2\sync.log"
