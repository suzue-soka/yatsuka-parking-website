# Guarda la clave AMS_INGEST_SECRET (copiada al portapapeles) cifrada con DPAPI en
# %LOCALAPPDATA%\yatsuka-ams\config.json, solo si el sitio la acepta.
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'yatsuka-ams'
$file = Join-Path $dir 'config.json'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$cfg = if (Test-Path $file) { (Get-Content -Raw -Encoding UTF8 $file).TrimStart([char]0xFEFF) | ConvertFrom-Json } else { [pscustomobject]@{ siteUrl = 'https://www.yatsuka-parking.jp' } }
$show = { param($t) if ($t.Length -ge 8) { "$($t.Length) caracteres, empieza por $($t.Substring(0,4)), termina en $($t.Substring($t.Length-4))" } else { "$($t.Length) caracteres" } }
$new = ((Get-Clipboard -Raw) -as [string])
if ($null -eq $new) { $new = '' }
$new = $new.Trim()
Write-Host "Texto en el portapapeles: $(& $show $new)"
if ($new.Length -lt 16 -or $new -match '[\s\\/:]') {
  Write-Host 'Eso no es la clave (parece una ruta de archivo u otro texto). No se ha guardado nada.'
  Write-Host 'Copia el valor de AMS_INGEST_SECRET y vuelve a ejecutar.'
  Read-Host 'Pulsa Enter para cerrar'; exit 1
}
Write-Host 'Probando la clave con el sitio...'
$code = 0
try {
  Invoke-WebRequest -UseBasicParsing -Method Post -Uri "$($cfg.siteUrl)/api/ams/ingest" -Headers @{ Authorization = "Bearer $new" } -ContentType 'application/json' -Body '{}' | Out-Null
} catch {
  if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode } else { Write-Host "Error al probar: $($_.Exception.Message)" }
}
if ($code -ne 400) {
  if ($code -eq 401) { Write-Host 'El sitio NO acepta la clave (401): no coincide con Vercel, o Vercel aun no se ha vuelto a desplegar. No se ha guardado nada.' }
  else { Write-Host "Respuesta inesperada del sitio ($code). No se ha guardado nada." }
  Read-Host 'Pulsa Enter para cerrar'; exit 1
}
$enc = ConvertFrom-SecureString (ConvertTo-SecureString $new -AsPlainText -Force)
$cfg | Add-Member -NotePropertyName ingestSecretEncrypted -NotePropertyValue $enc -Force
$cfg | ConvertTo-Json -Depth 4 | Set-Content -Encoding UTF8 $file
Set-Clipboard -Value ' '
Write-Host "OK: el sitio acepta la clave. Guardada en $file (y borrada del portapapeles)."
Read-Host 'Pulsa Enter para cerrar'
