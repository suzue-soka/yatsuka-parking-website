# Installs Playwright here (same version as parkingweb-download, so the browser is already on this PC)
# and registers the scheduled task 'Yatsuka AMS reports' (07:00 and 19:00, also when nobody is logged on; owner 2026-12-02: once or twice a day).
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'npm install failed' }
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$here\fetch.mjs`"" -WorkingDirectory $here
$trigger = @('07:00', '19:00') | ForEach-Object { New-ScheduledTaskTrigger -Daily -At $_ }
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 3) -MultipleInstances IgnoreNew
$cred = Get-Credential -UserName "$env:USERDOMAIN\$env:USERNAME" -Message 'Contrasena de Windows de esta cuenta (para ejecutar la tarea sin sesion abierta)'
Register-ScheduledTask -TaskName 'Yatsuka AMS reports' -Action $action -Trigger $trigger -Settings $settings `
  -User $cred.UserName -Password $cred.GetNetworkCredential().Password -RunLevel Limited -Force | Out-Null
Write-Host "Listo. Registro: $env:LOCALAPPDATA\yatsuka-ams\fetch.log"
Read-Host 'Pulsa Enter para cerrar'
