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
