$ErrorActionPreference = 'Stop'
$target = Join-Path (Split-Path $PSScriptRoot -Parent) '.env.local'
if (Test-Path -LiteralPath $target) { throw '.env.local already exists. Edit it directly to rotate credentials.' }
$secureKey = Read-Host 'Paste the Anythink key (input is hidden)' -AsSecureString
$key = [System.Net.NetworkCredential]::new('', $secureKey).Password
if ($key.Length -lt 16 -or $key -match '[\r\n"\s]') { throw 'Invalid key format' }
$operator = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(24)).ToLowerInvariant()
$session = [Convert]::ToHexString([System.Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLowerInvariant()
$content = @"
ANYTHINK_PROJECT_ID=27533053
ANYTHINK_API_ORIGIN=https://api.uk01-lon.anythink.cloud
ANYTHINK_API_KEY=$key
APP_ORIGIN=http://localhost:3000
APP_READ_ONLY=false
OPERATOR_PASSWORD=$operator
SESSION_SECRET=$session
"@
[System.IO.File]::WriteAllText($target, $content)
$key = $null
$content = $null
Write-Host 'Saved .env.local. No secrets were printed. Open it locally to read your generated operator password. Never paste it into chat.'
