# Frees disk space on Oracle. Shows the plan first and removes nothing until the owner types yes.
param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
    [string]$OracleHost = 'ubuntu@92.5.123.21',
    [string]$KeyFile = (Join-Path $env:USERPROFILE '.ssh\galaxiora-oracle.key')
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $KeyFile -PathType Leaf)) { throw "FAIL Oracle SSH key not found: $KeyFile" }
$url = "https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/$Commit/tools/oracle/clean-releases.sh"
$text = (Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 60).Content
$code = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($text.Replace("`r",'')))
$opts = @('-n','-T','-i',$KeyFile,'-o','IdentitiesOnly=yes','-o','BatchMode=yes','-o','ConnectTimeout=20','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=8',$OracleHost)
function Invoke-Cleanup([string]$Mode) {
    & ssh.exe @opts "f=`$(mktemp) && echo $code | base64 -d > `$f && bash `$f $Mode 2>&1; r=`$?; rm -f `$f; exit `$r"
    if ($LASTEXITCODE -ne 0) { throw "FAIL cleanup $Mode ($LASTEXITCODE). See the STOP line above." }
}
Write-Host 'Connecting to Oracle'
Invoke-Cleanup 'plan'
if ((Read-Host 'Remove the OLD libraries and builds listed above? Type yes') -eq 'yes') { Invoke-Cleanup 'apply' }
else { Write-Host 'Nothing was removed' }
