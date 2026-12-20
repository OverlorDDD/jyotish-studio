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
