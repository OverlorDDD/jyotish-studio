# Shows or changes who sees the shop, experts, consultation requests and the partner programme.
# Without switches it only prints the current state. Payments cannot be opened from here.
param(
    [Parameter(Mandatory=$true)][ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
    [ValidateSet('off','preview','live')][string]$Experts,
    [ValidateSet('off','requests')][string]$Consultations,
    [ValidateSet('off','preview','live')][string]$Referrals,
    [ValidateSet('off','preview')][string]$Billing,
    [string]$OracleHost = 'ubuntu@92.5.123.21',
    [string]$KeyFile = (Join-Path $env:USERPROFILE '.ssh\galaxiora-oracle.key')
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $KeyFile -PathType Leaf)) { throw "FAIL Oracle SSH key not found: $KeyFile" }
$pairs = @()
if ($Experts) { $pairs += "EXPERTS_MODE=$Experts" }
if ($Consultations) { $pairs += "CONSULTATIONS_MODE=$Consultations" }
if ($Referrals) { $pairs += "REFERRALS_MODE=$Referrals" }
if ($Billing) { $pairs += "BILLING_MODE=$Billing" }
$url = "https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/$Commit/tools/oracle/business-mode.sh"
$text = (Invoke-WebRequest -UseBasicParsing -Uri $url -TimeoutSec 60).Content
$code = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($text.Replace("`r",'')))
$opts = @('-n','-T','-i',$KeyFile,'-o','IdentitiesOnly=yes','-o','BatchMode=yes','-o','ConnectTimeout=20','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=8',$OracleHost)
if ($pairs.Count) { Write-Host 'Applying settings. The site restarts for up to a minute.' } else { Write-Host 'Reading settings' }
& ssh.exe @opts "f=`$(mktemp) && echo $code | base64 -d > `$f && bash `$f $($pairs -join ' ') 2>&1; r=`$?; rm -f `$f; exit `$r"
if ($LASTEXITCODE -ne 0) { throw "FAIL settings ($LASTEXITCODE). See the STOP line above." }
