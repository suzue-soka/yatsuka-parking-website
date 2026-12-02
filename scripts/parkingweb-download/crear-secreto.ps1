# Crea un secreto aleatorio de 64 caracteres y lo copia al portapapeles.
$b = New-Object byte[] 32
[Security.Cryptography.RNGCryptoServiceProvider]::Create().GetBytes($b)
$s = ($b | ForEach-Object { $_.ToString('x2') }) -join ''
Set-Clipboard -Value $s
Write-Host ''
Write-Host 'Secreto copiado al portapapeles (Ctrl+V para pegarlo):'
Write-Host $s
Write-Host ''
Read-Host 'Pulsa Enter para cerrar'
