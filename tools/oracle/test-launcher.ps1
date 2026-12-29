$ErrorActionPreference = 'Stop'
$path = Join-Path $PSScriptRoot 'Release-Web.ps1'
$errorsFound = $null; $tokensFound = $null
$script = [Management.Automation.Language.Parser]::ParseFile($path,[ref]$tokensFound,[ref]$errorsFound)
if ($errorsFound.Count) { throw ($errorsFound.Message -join "`n") }
$sha = 'a' * 40
$missing = Join-Path ([IO.Path]::GetTempPath()) ([guid]::NewGuid().ToString())
try { & $path -Commit $sha -Release 'breathing-widget' -KeyFile $missing; throw 'Missing-key check never ran' }
catch { if ($_.Exception.Message -notlike 'FAIL Oracle SSH key not found:*') { throw } }
try { & $path -Commit 'main' -Release 'test' -KeyFile $missing; throw 'Floating revision accepted' }
catch { if ($_.FullyQualifiedErrorId -notlike '*Validation*') { throw } }
Write-Host 'PASS launcher syntax, immutable commit and separate SSH key validation'

# Execute the same provenance guard with mocked, typed Compare API responses.
$definition = $script.Find({ param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Confirm-WorkerPatch' }, $true)
. ([ScriptBlock]::Create($definition.Extent.Text))
$feature = 'a' * 40; $worker = 'b' * 40
$script:checked = $false
$script:comparison = @{
    status='ahead'; base_commit=@{sha=$feature}; merge_base_commit=@{sha=$feature}
    ahead_by=1; behind_by=0; commits=@(@{sha=$worker})
    files=@(@{filename='tools/oracle/editorial_pair.py';status='modified'})
}
function Invoke-GitHubRuns { param($Url, $Headers) return $script:comparison }
function Confirm-MainCI { param($Sha,$RequiredWorkflows) if ($Sha -ne $worker -or @($RequiredWorkflows).Count -ne 1 -or $RequiredWorkflows[0] -ne 438418287) { throw 'Wrong worker CI gate' }; $script:checked=$true }
Confirm-WorkerPatch $feature $worker 'ed2-editorial'
if (-not $script:checked) { throw 'Worker CI gate not exercised' }
function Expect-WorkerFailure([string]$Profile) {
    $script:checked=$false
    try { Confirm-WorkerPatch $feature $worker $Profile; throw 'Guard unexpectedly accepted patch' }
    catch { if ($_.Exception.Message -notlike 'FAIL *') { throw } }
    if ($script:checked) { throw 'Unreviewed patch reached CI gate' }
}
Expect-WorkerFailure 'breathing-widget'
$script:comparison.files[0].filename='apps/api/src/editorial.ts'
Expect-WorkerFailure 'ed2-editorial'
$script:comparison.files[0].filename='tools/oracle/editorial_pair.py'
$script:comparison.files[0].status='renamed'
Expect-WorkerFailure 'ed2-editorial'
$script:comparison.files[0].status='modified'
$script:comparison.merge_base_commit.sha='c'*40
Expect-WorkerFailure 'ed2-editorial'
Write-Host 'PASS worker-only descendant allowlist and separate exact CI gate'

# A spent hourly GitHub limit must wait for its reset, and other refusals must still stop.
foreach ($name in @('Invoke-GitHubRuns','Wait-GitHubLimit')) {
    $definition = $script.Find({ param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq $name }.GetNewClosure(), $true)
    . ([ScriptBlock]::Create($definition.Extent.Text))
}
class FakeHttpError : Exception { [object]$Response; FakeHttpError([int]$code) : base("HTTP $code") { $this.Response = @{ StatusCode = $code } } }
$script:sleeps = @(); $script:calls = 0; $script:remaining = 0
function Start-Sleep { param([int]$Seconds) $script:sleeps += $Seconds }
function Invoke-RestMethod {
    param($Uri, $Headers, $TimeoutSec)
    if ($Uri -like '*/rate_limit') { return @{ resources=@{ core=@{ remaining=$script:remaining; reset=[DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 600 } } } }
    $script:calls++
    if ($script:calls -eq 1) { throw [FakeHttpError]::new(403) }
    return @{ workflow_runs=@() }
}
$null = Invoke-GitHubRuns 'https://api.github.com/runs' @{}
if ($script:calls -ne 2 -or $script:sleeps.Count -ne 1 -or $script:sleeps[0] -lt 590 -or $script:sleeps[0] -gt 610) { throw "Spent limit was not waited out: $($script:calls) calls, sleeps $($script:sleeps -join ',')" }
$script:calls = 0; $script:remaining = 10; $refused = $false
try { $null = Invoke-GitHubRuns 'https://api.github.com/runs' @{} } catch { $refused = $true }
if (-not $refused -or $script:calls -ne 1) { throw 'A 403 that is not a spent limit must stop at once' }
if ($script.Extent.Text -notmatch 'Waiting for " \+[^\n]+Start-Sleep -Seconds 60') { throw 'CI polling must stay under 60 requests per hour' }
if ($script.Extent.Text -notmatch "ServerAliveInterval=15") { throw 'A silent SSH channel must be kept alive' }
foreach ($step in 1..4) { if ($script.Extent.Text -notmatch "Step $step of 4") { throw "Silent release step $step" } }
$definition = $script.Find({ param($node) $node -is [Management.Automation.Language.FunctionDefinitionAst] -and $node.Name -eq 'Disable-ConsoleSelection' }, $true)
. ([ScriptBlock]::Create($definition.Extent.Text)); Disable-ConsoleSelection
if (-not ('Galaxiora.ConsoleMode' -as [type])) { throw 'Console selection guard does not compile' }
Write-Host 'PASS GitHub hourly limit is waited out and other refusals stop'

$null = [Management.Automation.Language.Parser]::ParseFile((Join-Path $PSScriptRoot 'Business-Mode.ps1'),[ref]$tokensFound,[ref]$errorsFound)
if ($errorsFound.Count) { throw ($errorsFound.Message -join "`n") }
try { & (Join-Path $PSScriptRoot 'Business-Mode.ps1') -Commit $sha -Consultations live -KeyFile $missing; throw 'Paid mode accepted' }
catch { if ($_.FullyQualifiedErrorId -notlike '*Validation*') { throw } }
Write-Host 'PASS business settings launcher refuses paid mode'

# Private Academy recovery has a separate archive and transfer gate.
& (Join-Path $PSScriptRoot "test-academy-launcher.ps1")
