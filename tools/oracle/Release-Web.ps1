[CmdletBinding()]
param(
    [Parameter(Mandatory)][ValidatePattern('^[a-f0-9]{40}$')][string]$Commit,
    [Parameter(Mandatory)][ValidatePattern('^[a-z0-9][a-z0-9-]{0,60}$')][string]$Release,
    [ValidateSet('Deploy','Verify','Rollback')][string]$Mode = 'Deploy',
    [string]$OracleHost = $env:GALAXIORA_ORACLE_SSH_HOST,
    [string]$KeyFile = (Join-Path $env:USERPROFILE '.ssh\galaxiora-oracle.key'),
    [ValidatePattern('^[a-f0-9]{40}$')][string]$WorkerCommit
)
$ErrorActionPreference = 'Stop'
# Anonymous GitHub API use is limited to 60 requests per hour and IP address.
# The rate_limit endpoint is free, so it can be read after the limit is spent.
function Wait-GitHubLimit {
    $core = (Invoke-RestMethod -Uri 'https://api.github.com/rate_limit' -Headers @{ 'User-Agent'='Galaxiora-Oracle-Web-Release' } -TimeoutSec 30).resources.core
    if ([int]$core.remaining -gt 0) { return $false }
    $seconds = [int64]$core.reset - [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() + 5
    $seconds = [int][Math]::Min(3700,[Math]::Max(5,$seconds))
    Write-Host ("GitHub hourly limit is spent. Waiting " + [Math]::Ceiling($seconds / 60) + " min, keep this window open. Oracle was not changed.")
    Start-Sleep -Seconds $seconds
    return $true
}
# GitHub read-only checks can transiently fail while CI is running.
function Invoke-GitHubRuns([string]$Url, [hashtable]$Headers) {
    for ($attempt = 1; $attempt -le 5; $attempt++) {
        try { return Invoke-RestMethod -Uri $Url -Headers $Headers -TimeoutSec 30 }
        catch {
            $status = 0
            if ($_.Exception.Response -and $_.Exception.Response.StatusCode) { $status = [int]$_.Exception.Response.StatusCode }
            if ($attempt -lt 5 -and $status -in @(403,429) -and (Wait-GitHubLimit)) { continue }
            if ($attempt -eq 5 -or $status -notin @(429,502,503,504)) { throw }
            Write-Host "GitHub HTTP $status; retrying read-only CI check"
            Start-Sleep -Seconds ([Math]::Min(16,[Math]::Pow(2,$attempt)))
        }
    }
}
function Confirm-MainCI([string]$Sha, [int[]]$RequiredWorkflows) {
    if (-not $RequiredWorkflows) {
        $RequiredWorkflows = @(382255305,406765012)
        if ($Release -in @('ed2-editorial','gsr1-recovery','iq1-index-quality','horoscope-v4','start-passport','account-birth','horoscopes-full','horoscopes-next','own-news','auto-news','news-full','news-front','visitor-stats','first-screen','result-first','your-day','reading-texts','business-flow','page-bottom','index-focus','panchanga-day','varga-guide','my-universe','share-cards','horoscope-cards','brand-home')) { $RequiredWorkflows += 438418287 }
    }
    $headers = @{ Accept='application/vnd.github+json'; 'User-Agent'='Galaxiora-Oracle-Web-Release' }
    $url = "https://api.github.com/repos/OverlorDDD/jyotish-studio/actions/runs?event=push&head_sha=$Sha&per_page=100"
    $deadline = [DateTime]::UtcNow.AddMinutes(30)
    do {
        $runs = (Invoke-GitHubRuns $url $headers).workflow_runs
        $pending = @()
        foreach ($workflowId in $RequiredWorkflows) {
            $run = $runs | Where-Object { $_.head_sha -eq $Sha -and $_.head_branch -eq 'main' -and $_.workflow_id -eq $workflowId } | Sort-Object id -Descending | Select-Object -First 1
            if (-not $run -or $run.status -ne 'completed') { $pending += "$workflowId" }
            elseif ($run.conclusion -ne 'success') { throw "FAIL workflow $workflowId ($($run.conclusion)) $($run.html_url)" }
        }
        if ($pending.Count -eq 0) { Write-Host "PASS main CI $Sha"; return }
        if ([DateTime]::UtcNow -ge $deadline) { throw "STOP main CI pending for $Sha. Oracle was not changed." }
        Write-Host ("Waiting for " + ($pending -join ', ')); Start-Sleep -Seconds 60
    } while ($true)
}
# Recovery only: retain the exact already-green application commit and manifest.
# A separate immutable operational worker must be a descendant containing only
# these narrowly reviewed deployment/docs changes, plus its own green main contract.
function Confirm-WorkerPatch([string]$Feature, [string]$Worker, [string]$Profile) {
    if ($Worker -eq $Feature) { return }
    if ($Profile -ne 'ed2-editorial') { throw 'FAIL separate worker revision is allowed only for Editorial 2.0 recovery' }
    $headers = @{ Accept='application/vnd.github+json'; 'User-Agent'='Galaxiora-Oracle-Web-Release' }
    $comparison = Invoke-GitHubRuns "https://api.github.com/repos/OverlorDDD/jyotish-studio/compare/$Feature...$Worker" $headers
    if ($comparison.status -ne 'ahead' -or $comparison.base_commit.sha -ne $Feature -or $comparison.merge_base_commit.sha -ne $Feature -or
        $comparison.ahead_by -lt 1 -or $comparison.ahead_by -gt 10 -or $comparison.behind_by -ne 0 -or
        @($comparison.commits).Count -ne $comparison.ahead_by -or $comparison.commits[-1].sha -ne $Worker) {
        throw 'FAIL worker revision is not a proven descendant of the approved feature commit'
    }
    $allowed = @(
        'tools/oracle/Release-Web.ps1','tools/oracle/test-launcher.ps1',
        'tools/oracle/editorial-pair.sh','tools/oracle/editorial_pair.py','tools/oracle/test_editorial_pair.py',
        'deploy/oracle/README.md','docs/operations/incident-journal.md'
    )
    $changed = @($comparison.files)
    if ($changed.Count -lt 1 -or $changed.Count -gt $allowed.Count) { throw 'FAIL incomplete or excessive operational patch' }
    foreach ($entry in $changed) {
        if ($entry.status -ne 'modified' -or $allowed -cnotcontains $entry.filename) { throw 'FAIL worker revision includes changes outside the reviewed operational recovery' }
    }
    Confirm-MainCI $Worker @(438418287)
    Write-Host "PASS operational-only worker $Worker; application remains $Feature"
}
if (-not $WorkerCommit) { $WorkerCommit = $Commit }
# A click in the classic Windows console starts text selection and freezes the program
# until Enter or Esc. Switch that off for this window; failure to do so is harmless.
function Disable-ConsoleSelection {
    try {
        if (-not ('Galaxiora.ConsoleMode' -as [type])) {
            Add-Type -Namespace Galaxiora -Name ConsoleMode -MemberDefinition '[DllImport("kernel32.dll")] public static extern IntPtr GetStdHandle(int id); [DllImport("kernel32.dll")] public static extern bool GetConsoleMode(IntPtr handle, out uint mode); [DllImport("kernel32.dll")] public static extern bool SetConsoleMode(IntPtr handle, uint mode);'
        }
        $handle = [Galaxiora.ConsoleMode]::GetStdHandle(-10); $mode = [uint32]0
        if ([Galaxiora.ConsoleMode]::GetConsoleMode($handle, [ref]$mode)) {
            # 0x40 is QuickEdit, 0x80 makes the change effective.
            $null = [Galaxiora.ConsoleMode]::SetConsoleMode($handle, [uint32]((($mode -bor 0x40) - 0x40) -bor 0x80))
        }
    } catch { Write-Host 'Do not click inside this window: a selection pauses the release. Enter resumes it.' }
}
function Write-Step([string]$Text) { Write-Host ((Get-Date -Format 'HH:mm:ss') + ' ' + $Text) }
$ProgressPreference = 'SilentlyContinue'
Disable-ConsoleSelection
# Only this launcher's input and SSH functions differ between Windows and the Oracle worker.
if (-not (Test-Path -LiteralPath $KeyFile -PathType Leaf)) { throw "FAIL Oracle SSH key not found: $KeyFile" }
if (-not $OracleHost) {
    $ips = @([Net.Dns]::GetHostAddresses('galaxiora.com') | Where-Object { $_.AddressFamily -eq [Net.Sockets.AddressFamily]::InterNetwork })
    if ($ips.Count -ne 1) { throw 'Set -OracleHost to the existing Oracle SSH target.' }
    $OracleHost = 'ubuntu@' + $ips[0].IPAddressToString
}
if ($OracleHost -cnotmatch '^[a-zA-Z0-9][a-zA-Z0-9._-]*(@[a-zA-Z0-9][a-zA-Z0-9.-]*)?$') { throw 'Invalid Oracle SSH host' }
$ssh = (Get-Command ssh.exe -ErrorAction Stop).Source
$sshArgs = @('-o','IdentitiesOnly=yes','-o','BatchMode=yes','-o','ConnectTimeout=20','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=8','-i',$KeyFile)
if ($Mode -eq 'Rollback') {
    # The exact reviewed worker was saved on the server; rollback also works during a GitHub outage.
    $cmd = 'set -eu; b="$HOME/.galaxiora-release-backups"; r=$(cat "$b/web-RELEASE-TARGET.last"); case "$r" in "$b"/web-*) ;; *) exit 2;; esac; exec bash "$r/runtime/release-web.sh" rollback TARGET RELEASE 2>&1'
    & $ssh @sshArgs $OracleHost ($cmd.Replace('TARGET',$Commit).Replace('RELEASE',$Release))
    if ($LASTEXITCODE -ne 0) { throw "FAIL Oracle rollback ($LASTEXITCODE). See the release receipt." }; return
}
if ($Mode -eq 'Deploy') { Confirm-MainCI $Commit }
Confirm-WorkerPatch $Commit $WorkerCommit $Release
$scp = (Get-Command scp.exe -ErrorAction Stop).Source
$tag = [Guid]::NewGuid().ToString('N')
$local = Join-Path ([IO.Path]::GetTempPath()) "galaxiora-web-$tag"
$remote = "/tmp/galaxiora-web-$tag"
$raw = "https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/$Commit"
$workerRaw = "https://raw.githubusercontent.com/OverlorDDD/jyotish-studio/$WorkerCommit"
$created = $false
try {
    $null = New-Item -Path $local -ItemType Directory
    $payload = @('release-web.sh','web_release.py','manifest.json')
    if ($Release -in @('gsr1-recovery','iq1-index-quality','horoscope-v4','start-passport','account-birth','horoscopes-full','horoscopes-next','own-news','auto-news','news-full','news-front','visitor-stats','first-screen','result-first','your-day','page-bottom','index-focus','panchanga-day','varga-guide','my-universe','share-cards','horoscope-cards','brand-home')) { $payload += 'editorial-pair.sh' }
    if ($Release -in @('ed2-editorial','reading-texts','business-flow','site-cleanup','natal-book','site-book','d60-chapter','article-reads','blog-authors','news-desk')) { $payload += @('editorial-pair.sh','editorial_pair.py') }
    if ($Release -in @('business-flow','news-desk')) { $payload += @('business-pair.sh','db_migrate.py') }
    Write-Step 'Step 1 of 4: downloading the release files from GitHub'
    foreach ($file in $payload) {
        $source = if ($file -eq 'manifest.json') { "deploy/oracle/releases/$Release.json" } else { "tools/oracle/$file" }
        $origin = if ($file -eq 'manifest.json') { $raw } else { $workerRaw }
        Invoke-WebRequest -UseBasicParsing -Uri "$origin/$source" -OutFile (Join-Path $local $file) -TimeoutSec 60
    }
    Write-Step 'Step 2 of 4: connecting to Oracle'
    & $ssh @sshArgs -n $OracleHost "umask 077 && mkdir '$remote'"
    if ($LASTEXITCODE -ne 0) { throw 'FAIL Oracle SSH or temporary directory' }; $created = $true
    $files = $payload | ForEach-Object { Join-Path $local $_ }
    Write-Step 'Step 3 of 4: sending the release files'
    & $scp @sshArgs -q @files ("${OracleHost}:" + $remote + '/')
    if ($LASTEXITCODE -ne 0) { throw 'FAIL Oracle transfer' }
    $operation = $Mode.ToLowerInvariant()
    Write-Step 'Step 4 of 4: Oracle checks, builds and switches. It reports at least once a minute.'
    & $ssh @sshArgs -n -T $OracleHost "bash -n '$remote/release-web.sh' && exec bash '$remote/release-web.sh' '$operation' '$Commit' '$Release' 2>&1"
    if ($LASTEXITCODE -ne 0) { throw "FAIL Oracle $Mode ($LASTEXITCODE). See the first FAIL, stage and rollback result above." }
} finally {
    if ($created) { & $ssh @sshArgs -n $OracleHost "rm -f '$remote/release-web.sh' '$remote/web_release.py' '$remote/manifest.json' '$remote/editorial-pair.sh' '$remote/editorial_pair.py' '$remote/business-pair.sh' '$remote/db_migrate.py'; rmdir '$remote'" }
    if (Test-Path -LiteralPath $local) { Remove-Item -LiteralPath $local -Force -Recurse }
}
