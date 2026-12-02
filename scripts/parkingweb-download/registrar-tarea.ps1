# Registers (or re-registers) the scheduled task only. setup.ps1 does this as its last step.
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$home2 = Join-Path $env:LOCALAPPDATA 'yatsuka-parkingweb'
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$here\download.mjs`"" -WorkingDirectory $here
# Four downloads a day (owner, 2026-12-02): 01:00, 07:00, 13:00, 19:00 (PC clock, JST).
$trigger = @('01:00', '07:00', '13:00', '19:00') | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ }
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
$cred = Get-Credential -UserName "$env:USERDOMAIN\$env:USERNAME" -Message 'Windows password of this account (needed to run the task while nobody is logged on)'
Register-ScheduledTask -TaskName 'Yatsuka ParkingWeb download' -Action $action -Trigger $trigger -Settings $settings `
  -User $cred.UserName -Password $cred.GetNetworkCredential().Password -RunLevel Limited -Force | Out-Null
Write-Host "Done. Log: $home2\download.log"
