# Guarda la clave AMS_INGEST_SECRET (copiada de Vercel al portapapeles) cifrada con DPAPI en
# %LOCALAPPDATA%\yatsuka-ams\config.json, y prueba que el sitio la acepta.
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'yatsuka-ams'
$file = Join-Path $dir 'config.json'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$cfg = if (Test-Path $file) { (Get-Content -Raw -Encoding UTF8 $file).TrimStart([char]0xFEFF) | ConvertFrom-Json } else { [pscustomobject]@{ siteUrl = 'https://www.yatsuka-parking.jp' } }
$show = { param($t) if ($t.Length -ge 8) { "$($t.Length) caracteres, empieza por $($t.Substring(0,4)), termina en $($t.Substring($t.Length-4))" } else { "$($t.Length) caracteres" } }
$new = ((Get-Clipboard -Raw) -as [string])
if ($null -eq $new) { $new = '' }
$new = $new.Trim()
Write-Host "Clave en el portapapeles: $(& $show $new)"
if ($new.Length -lt 16) { Write-Host 'El portapapeles no contiene la clave. Copia el valor de AMS_INGEST_SECRET y vuelve a ejecutar.'; Read-Host 'Pulsa Enter para cerrar'; exit 1 }
$enc = ConvertFrom-SecureString (ConvertTo-SecureString $new -AsPlainText -Force)
$cfg | Add-Member -NotePropertyName ingestSecretEncrypted -NotePropertyValue $enc -Force
$cfg | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $file
Set-Clipboard -Value ' '
Write-Host "Guardada en $file (y borrada del portapapeles)."
Write-Host 'Probando la clave con el sitio...'
try {
  Invoke-WebRequest -UseBasicParsing -Method Post -Uri "$($cfg.siteUrl)/api/ams/ingest" -Headers @{ Authorization = "Bearer $new" } -ContentType 'application/json' -Body '{}' | Out-Null
  Write-Host 'Respuesta inesperada del sitio.'
} catch {
  $code = $_.Exception.Response.StatusCode.value__
  if ($code -eq 400) { Write-Host 'OK: el sitio acepta la clave.' }
  elseif ($code -eq 401) { Write-Host 'El sitio NO acepta la clave (401). La clave no coincide con Vercel, o Vercel aun no se ha vuelto a desplegar con la variable nueva.' }
  else { Write-Host "Error al probar: $($_.Exception.Message)" }
}
Read-Host 'Pulsa Enter para cerrar'
