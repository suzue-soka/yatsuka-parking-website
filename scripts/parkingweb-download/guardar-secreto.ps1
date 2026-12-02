# Saves the ingest secret from the clipboard (copied from Vercel) into config.json, encrypted (DPAPI).
# Shows only its length and first/last 4 characters, to compare with Vercel.
$ErrorActionPreference = 'Stop'
$file = Join-Path (Join-Path $env:LOCALAPPDATA 'yatsuka-parkingweb') 'config.json'
$cfg = (Get-Content -Raw -Encoding UTF8 $file).TrimStart([char]0xFEFF) | ConvertFrom-Json
$old = ConvertTo-SecureString $cfg.ingestSecretEncrypted
$oldText = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($old))
$show = { param($t) if ($t.Length -ge 8) { "$($t.Length) caracteres, empieza por $($t.Substring(0,4)), termina en $($t.Substring($t.Length-4))" } else { "$($t.Length) caracteres" } }
Write-Host "Clave guardada hasta ahora: $(& $show $oldText)"
$new = ((Get-Clipboard -Raw) -as [string])
if ($null -eq $new) { $new = '' }
$new = $new.Trim()
Write-Host "Clave en el portapapeles:   $(& $show $new)"
if ($new.Length -lt 16) { Write-Host 'El portapapeles no contiene la clave. Copia el valor de PARKINGWEB_INGEST_SECRET en Vercel y vuelve a ejecutar.'; exit 1 }
$cfg.ingestSecretEncrypted = (ConvertFrom-SecureString (ConvertTo-SecureString $new -AsPlainText -Force))
$cfg | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $file
Set-Clipboard -Value ' '
Write-Host 'Guardada (y borrada del portapapeles). Ahora ejecuta .\probar-descarga.bat'
