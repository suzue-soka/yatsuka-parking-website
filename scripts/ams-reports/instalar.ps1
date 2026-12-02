# Installs Playwright here (same version as parkingweb-download, so the browser is already on this PC)
# and registers the scheduled task 'Yatsuka AMS reports' (every 5 minutes, also when nobody is logged on).
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $here
npm install --no-audit --no-fund
if ($LASTEXITCODE -ne 0) { throw 'npm install failed' }
$node = (Get-Command node).Source
$action = New-ScheduledTaskAction -Execute $node -Argument "`"$here\fetch.mjs`"" -WorkingDirectory $here
$trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5) -RepetitionDuration (New-TimeSpan -Days 3650)
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 20) -MultipleInstances IgnoreNew
$cred = Get-Credential -UserName "$env:USERDOMAIN\$env:USERNAME" -Message 'Contrasena de Windows de esta cuenta (para ejecutar la tarea sin sesion abierta)'
Register-ScheduledTask -TaskName 'Yatsuka AMS reports' -Action $action -Trigger $trigger -Settings $settings `
  -User $cred.UserName -Password $cred.GetNetworkCredential().Password -RunLevel Limited -Force | Out-Null
Write-Host "Listo. Registro: $env:LOCALAPPDATA\yatsuka-ams\fetch.log"
Read-Host 'Pulsa Enter para cerrar'
