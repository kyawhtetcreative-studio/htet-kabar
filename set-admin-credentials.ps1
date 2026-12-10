$ErrorActionPreference='Stop'
$root='C:\Users\ASUS\Downloads\htet-kabar-current'
$envFile=Join-Path $root '.env'
if(Test-Path $envFile){throw 'Existing .env found. Script stopped to avoid overwriting secrets.'}
function New-RandomSecret([int]$bytes){$b=New-Object byte[] $bytes;$rng=[Security.Cryptography.RandomNumberGenerator]::Create();$rng.GetBytes($b);$rng.Dispose();[Convert]::ToBase64String($b).TrimEnd('=').Replace('+','-').Replace('/','_')}
$adminEmail='kyawhtetcreative@gmail.com'
$adminPassword='HK-'+(New-RandomSecret 24)
$jwtSecret=New-RandomSecret 48
$content=@("ADMIN_EMAIL=$adminEmail","ADMIN_PASSWORD=$adminPassword","JWT_SECRET=$jwtSecret","NODE_ENV=development") -join [Environment]::NewLine
[IO.File]::WriteAllText($envFile,$content,(New-Object System.Text.UTF8Encoding($false)))
Write-Output 'Created local .env (Git ignored). Admin password saved locally.'
