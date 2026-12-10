$ErrorActionPreference='Stop'
$envFile='C:\Users\ASUS\Downloads\htet-kabar-current\.env'
if(!(Test-Path $envFile)){Write-Error '.env မရှိပါ';exit 1}
$line=Get-Content $envFile | Where-Object {$_ -match '^ADMIN_PASSWORD='} | Select-Object -First 1
if(!$line){Write-Error 'ADMIN_PASSWORD မတွေ့ပါ';exit 1}
$pw=$line.Substring('ADMIN_PASSWORD='.Length)
Write-Output 'HTET KABAR Admin Password:'
Write-Output $pw
Set-Clipboard -Value $pw
Write-Output 'Password copied to clipboard.'
