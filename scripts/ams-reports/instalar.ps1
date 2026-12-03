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
# Asked in the console: the Get-Credential pop-up did not appear on this PC (Park Direct setup, 2026-12-03).
$user = "$env:USERDOMAIN\$env:USERNAME"
$secure = Read-Host "Contrasena de Windows de $user (para ejecutar la tarea sin sesion abierta)" -AsSecureString
$plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
Register-ScheduledTask -TaskName 'Yatsuka AMS reports' -Action $action -Trigger $trigger -Settings $settings `
  -User $user -Password $plain -RunLevel Limited -Force | Out-Null
$plain = $null
Write-Host "Listo. Registro: $env:LOCALAPPDATA\yatsuka-ams\fetch.log"
Read-Host 'Pulsa Enter para cerrar'
