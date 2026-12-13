# Creates .env.local for local operator mode. Works in Windows PowerShell 5.1 and PowerShell 7+.
# No secret is ever printed or passed on the command line.
# Use -ReplaceKey to swap the API key in an existing .env.local and keep everything else.
param([switch] $ReplaceKey)

$ErrorActionPreference = 'Stop'

$target = Join-Path (Split-Path $PSScriptRoot -Parent) '.env.local'
$exists = Test-Path -LiteralPath $target
if ($exists -and -not $ReplaceKey) { throw '.env.local already exists. Run again with -ReplaceKey to change the API key.' }
if ($ReplaceKey -and -not $exists) { throw 'There is no .env.local yet. Run without -ReplaceKey first.' }

# RandomNumberGenerator.GetBytes(int) and Convert.ToHexString need .NET 5+, so use the APIs both runtimes share.
function New-HexSecret([int] $ByteCount) {
    $bytes = New-Object byte[] $ByteCount
    $generator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $generator.GetBytes($bytes) } finally { $generator.Dispose() }
    return -join ($bytes | ForEach-Object { $_.ToString('x2') })
}

$operator = New-HexSecret 24
$session = New-HexSecret 32

$secureKey = Read-Host 'Paste the Anythink API key (input is hidden)' -AsSecureString
$key = [System.Net.NetworkCredential]::new('', $secureKey).Password.Trim()
if ($key -notmatch '^ak_\S{13,}$') { throw 'That does not look like an Anythink API key (expected ak_...).' }

if ($ReplaceKey) {
    $current = [System.IO.File]::ReadAllText($target)
    $updated = [regex]::Replace($current, '(?m)^ANYTHINK_API_KEY=[^\r\n]*', "ANYTHINK_API_KEY=$key")
    [System.IO.File]::WriteAllText($target, $updated)
    Write-Host 'Replaced the API key in .env.local. Restart the server to use it.'
    exit 0
}

$lines = @(
    'ANYTHINK_PROJECT_ID=27533053'
    'ANYTHINK_API_ORIGIN=https://api.uk01-lon.anythink.cloud'
    "ANYTHINK_API_KEY=$key"
    'APP_ORIGIN=http://localhost:3000'
    'APP_READ_ONLY=false'
    "OPERATOR_PASSWORD=$operator"
    "SESSION_SECRET=$session"
)
[System.IO.File]::WriteAllText($target, ($lines -join "`n") + "`n")
$key = $null
$lines = $null

Write-Host 'Saved .env.local. No secrets were printed.'
Write-Host 'Open the file to read OPERATOR_PASSWORD when you need to sign in. Never paste it into a chat.'
