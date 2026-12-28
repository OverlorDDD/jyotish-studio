# GA9 recovery launcher. Use the original private I-V file strictly as data.
# The teaching materials and exam banks must stay out of source control.
# Source hashes identify the exact already tested worker and approved owner package.
[CmdletBinding()]
param(
 [ValidateSet('Deploy','Verify','Rollback')][string]$Mode='Deploy',
 [ValidateSet('Students','Preview')][string]$Access='Preview',
 [string]$Bundle=(Join-Path $PSScriptRoot 'Galaxiora_Academy_I-V_Oracle.ps1'),
 [string]$KeyFile='',
 [switch]$SelfTest
)
$ErrorActionPreference='Stop'
$ProgressPreference='SilentlyContinue'
$Commit='c934591ee2f68a3bf45211932c933c7d68a99ad0'
$Sha='18cbfc7df589a062e40727a095866fc36b8491ed716129faa1542ead91cf2618'
$SourceSha='a18b0c38599efcdc9396028ff9ce749206eb97037728e9d010d7d64f78d8c5d0'
$Bytes=91212587
# The packaged worker did not expect systemd to restart the web together with the API. Only that script is replaced.
$WorkerOldSha='7d9acb2f04bb093e4c1e14f1b6c306127af23dc72d55fdb45358f36f4ba83b81'
$WorkerSha='718e137e3560bfda16067c15bb08b479d3a03f282548f99a27bdd29cefb15b92'
$Worker=Join-Path $PSScriptRoot 'academy-launch.sh'
$OracleHost=''
$Stamp=Get-Date -Format 'yyyyMMdd_HHmmss_fff'
$Report=Join-Path $PSScriptRoot "Galaxiora_GA9_R2_$($Mode)_$Stamp.txt"
$Tag=[Guid]::NewGuid().ToString('N')
$Work=Join-Path ([IO.Path]::GetTempPath()) ('gx-academy-'+$Tag)
$Remote='/home/ubuntu/.ga9-upload-'+$Tag
$Blob=Join-Path $Work 'owner.zip'
$Made=$false
$Running=$false
$ProcessExit=1
function Write-AcademyEvent([string]$Message) {
 Write-Host $Message
 [IO.File]::AppendAllText($Report,($Message+[Environment]::NewLine),[Text.Encoding]::UTF8)
}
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
function Confirm-AcademyTransferExit($Code) {
 if($null -eq $Code -or $Code -isnot [int]){throw 'SCP did not report a numeric exit code. Remote release blocked.'}
 if($Code -ne 0){throw "SCP transfer failed, exit code $Code"}
}
function Invoke-AcademyTransfer([string]$Executable,[string[]]$Arguments) {
 # Start the process directly and retain its handle through the final exit-code read.
 # No shell. Each argument here is an option, a host, or a file path.
 $quoted=foreach($arg in $Arguments) {
   if($arg.Contains('"') -or $arg.EndsWith('\') -or $arg -match '[\x00\r\n]'){throw 'Invalid transfer argument'}
   '"'+$arg+'"'
 }
 $p=New-Object System.Diagnostics.Process
 $p.StartInfo.FileName=$Executable
 $p.StartInfo.Arguments=($quoted -join ' ')
 $p.StartInfo.UseShellExecute=$false
 $p.StartInfo.CreateNoWindow=$true
 $p.StartInfo.RedirectStandardError=$true
 $p.StartInfo.RedirectStandardOutput=$true
 $started=$false
 try {
   if(!$p.Start()){throw 'SCP process could not start'}
   $started=$true
   $null=$p.Handle
   $err=$p.StandardError.ReadToEndAsync()
   $out=$p.StandardOutput.ReadToEndAsync()
   $timer=[Diagnostics.Stopwatch]::StartNew()
   while(!$p.WaitForExit(15000)){
     $elapsed=[int]$timer.Elapsed.TotalSeconds
     Write-AcademyEvent "Uploading private archive, elapsed $elapsed s"
     if($elapsed -ge 1800){throw 'SCP upload exceeded 30 minutes'}
   }
   $p.WaitForExit()
   $rc=$p.ExitCode
   $null=$out.GetAwaiter().GetResult()
   $diag=$err.GetAwaiter().GetResult()
   if($rc -ne 0 -and $diag){
     foreach($line in @($diag.Trim() -split '\r?\n' | Select-Object -Last 4)){
       Write-AcademyEvent ('SCP '+$line.Substring(0,[Math]::Min($line.Length,400)))
     }
   }
   Confirm-AcademyTransferExit $rc
   Write-AcademyEvent "PASS GA9_SCP_EXIT $rc"
 } finally {
   if($started -and !$p.HasExited){try{$p.Kill();$null=$p.WaitForExit(5000)}catch{}}
   $p.Dispose()
 }
}
function Confirm-AcademyUpload($Exit,[string[]]$Lines,[int64]$ExpectedSize,[string]$ExpectedSha) {
 if($null -eq $Exit -or $Exit -ne 0){throw "Remote file verification failed (SSH $Exit)"}
 if($Lines.Count -ne 2 -or $Lines[0] -cne [string]$ExpectedSize){throw 'Remote file size mismatch or incomplete transfer receipt'}
 if($Lines[1] -cne ($ExpectedSha+'  owner.zip')){throw 'Remote archive SHA256 mismatch'}
}
function Get-AcademyBaselineCommand {
 # File identities from each profile's deployed tree. Run before creating a transfer directory.
 $probe=@'
import hashlib,pathlib,subprocess,sys
P=pathlib.Path
pins={
 "apps/api/src/reader-n6-timing.ts": "4cac14c871141b9f16b4f0f17e59461f43e56f71120acb87d3c60c78c22aade6",
 "apps/api/src/reader10-areas.ts": "7e087eeea1545387a23b735568e1a3de613fc8e2657738b9dd03038040e3ddbb",
 "apps/api/src/reader10-plain.ts": "33795dce85c2ec0f877be241a31b784d3e62d6d5a0d3ad1a40ed584c91e504fc",
 "apps/api/src/reader10-texts.ts": "1c0cde4a4f04a5f349eaba23125cab8366efe6fabdcbfb86580b28f9c193adaa",
 "apps/api/src/reader10.ts": "d6065465a405d58868b6a9e2288ca37e07b787d8b098f97330e6690f0321a6c0",
 "apps/web/app/[locale]/panchanga/[city]/page.tsx": "e16a464c48a75b62ecd5cfc1530a587dad462386e6412579b74982f1e93dde20",
 "apps/web/app/[locale]/panchanga/page.tsx": "882defed9d50ba8c87b85c718841b23a2ce0b8dd8e46d5ee48f3b627af1e671c",
 "apps/web/app/components/PanchangaCityIndex.module.css": "949f5066ca34e3832159126a2ca477a5e583ad32a4616d15f28de8337ba6523a",
 "apps/web/app/components/PanchangaCityIndex.tsx": "d946a351ac92314a58cfb0624f6e5db132832e9f991467fdb2b47551c52f46c2",
 "apps/web/app/components/PanchangaHub.tsx": "222884566195fa74744da23010b5a30a6a7058ddd96b813783ab6d6772d3d1aa",
 "apps/web/app/components/PanchangaSkyToday.tsx": "9519f41a6a98e39c1cae72dfa3c1043ce0f64e0cf9e4dd6cb6a25e641ddec7f5",
 "apps/web/app/components/PanchangaToday.module.css": "ac0c6f34e5c9c4d1ffaf00ab6fd97a81efa81ed92b98660e8e64ad4297fe5f3e",
 "apps/web/app/components/PanchangaTodayParts.tsx": "11ad00da2e9121bd592d960e629faa889fd74e15aa4c8d7a1f1d4f7a196b60d5",
 "apps/web/app/components/SearchGuides.tsx": "2a071a579555cc2532b03952d6a65e5f70dbeb31e84b081f4bc0bee05974ebf1",
 "apps/web/lib/panchanga-city-day.ts": "d81a2fd906744efe9a9498db763c927ff83f64c304813f30b09c677369f8e6b0",
 "apps/web/lib/panchanga-default-day.ts": "d7acf68cf6ec23f5027093f122a76373fe8414ca95c6fde10ec4e2f1d3cd41f2"
}
roots={}
def stop(reason):
 print('STOP GA9_BASES '+reason)
 sys.exit(1)
for role in ('web','api'):
 unit='galaxiora-'+role+'.service'
 wd=subprocess.check_output(['systemctl','show',unit,'-p','WorkingDirectory','--value'],text=True).strip()
 if not wd.startswith('/opt/galaxiora/releases/'):stop('UNKNOWN_WORKSPACE '+role)
 root=P(wd).resolve(strict=True)
 if root.parts[-2:]==('apps',role):root=root.parent.parent
 if root.parent!=P('/opt/galaxiora/releases'):stop('WORKSPACE_SCOPE '+role)
 roots[role]=root
for rel,h in pins.items():
 f=roots[rel.split('/')[1]]/rel
 if not f.is_file() or f.resolve()!=f or hashlib.sha256(f.read_bytes()).hexdigest()!=h:stop('SOURCE_DRIFT '+rel)
print('PASS GA9_BASES web=panchanga-day@1d68c526 api=reading-texts@f514853c')
'@
 $encoded=[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes($probe))
 return 'printf %s '+$encoded+' | base64 -d | python3 -I -'
}

function Get-AcademyBytesSha([byte[]]$Data) {
 $algorithm=[Security.Cryptography.SHA256]::Create()
 try{return ([BitConverter]::ToString($algorithm.ComputeHash($Data)) -replace '-','').ToLowerInvariant()}finally{$algorithm.Dispose()}
}
function Update-AcademyWorker([string]$Archive,[string]$Source,[string]$OldSha,[string]$NewSha) {
 $fresh=[Text.Encoding]::UTF8.GetBytes([IO.File]::ReadAllText($Source).Replace("`r",''))
 if((Get-AcademyBytesSha $fresh) -cne $NewSha){throw 'The corrected release script changed after review.'}
 Add-Type -AssemblyName System.IO.Compression
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::Open($Archive,[IO.Compression.ZipArchiveMode]::Update)
 try {
   $entry=$zip.GetEntry('launch.sh')
   if(!$entry){throw 'Release script missing from the package.'}
   $memory=New-Object IO.MemoryStream
   $stream=$entry.Open()
   try{$stream.CopyTo($memory)}finally{$stream.Dispose()}
   if((Get-AcademyBytesSha $memory.ToArray()) -cne $OldSha){throw 'Unexpected release script in the package.'}
   $entry.Delete()
   $stream=$zip.CreateEntry('launch.sh').Open()
   try{$stream.Write($fresh,0,$fresh.Length)}finally{$stream.Dispose()}
 } finally { $zip.Dispose() }
}
function Expand-AcademyPayload {
 $data=[IO.File]::Open($Blob,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write)
 try {
   $reader=[IO.StreamReader]::new($Bundle)
   try {
     $found=$false
     while($null -ne ($line=$reader.ReadLine())) {
       if($line -cmatch '^\$OracleHost=''([a-z]+@[0-9.]+)''$'){$script:OracleHost=$Matches[1]}
       if($line -eq '<#GA9_PAYLOAD') { $found=$true; break }
     }
     if(!$found -or !$script:OracleHost){ throw 'The embedded package or pinned destination is missing.' }
     while($null -ne ($line=$reader.ReadLine())) {
       if($line -eq '#>'){break}
       $chunk=[Convert]::FromBase64String($line)
       $data.Write($chunk,0,$chunk.Length)
     }
     if($line -ne '#>'){throw 'Incomplete download.'}
   } finally { $reader.Dispose() }
 } finally { $data.Dispose() }
 if((Get-Item -LiteralPath $Blob).Length -ne $Bytes){throw 'Incorrect archive length.'}
 if((Get-FileHash -LiteralPath $Blob -Algorithm SHA256).Hash -ne $Sha){throw 'Payload checksum failed.'}
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $zip=[IO.Compression.ZipFile]::OpenRead($Blob)
 try {
   $n=@($zip.Entries | Where-Object {$_.FullName -like 'private/*'}).Count
   if($n -ne 35 -or !$zip.GetEntry('launch.sh') -or !$zip.GetEntry('ci.json')){throw 'Payload file inventory failed.'}
   $h=[IO.StreamReader]::new($zip.GetEntry('ci.json').Open())
   try { $gate=$h.ReadToEnd() | ConvertFrom-Json } finally { $h.Dispose() }
   $runs=@($gate.main)+@($gate.pr)
   if($gate.commit -ne $Commit -or @($gate.main).Count -ne 4 -or @($gate.pr).Count -ne 8 -or @($runs | Where-Object {$_.conclusion -ne 'success'}).Count -ne 0){throw 'Release CI receipt failed.'}
 } finally { $zip.Dispose() }
 Write-AcademyEvent "PASS GA9_PRIVATE_PACKAGE 35 assets, PR 331 and main $Commit"
 Update-AcademyWorker $Blob $Worker $WorkerOldSha $WorkerSha
 # The upload is checked against the archive that is actually sent.
 $script:Bytes=(Get-Item -LiteralPath $Blob).Length
 $script:Sha=(Get-FileHash -LiteralPath $Blob -Algorithm SHA256).Hash.ToLowerInvariant()
 Write-AcademyEvent "PASS GA9_WORKER_UPDATED $WorkerSha"
}
try {
 Write-AcademyEvent ("GA9 R2 MODE="+$Mode+" ACCESS="+$Access+" COMMIT="+$Commit)
 Write-AcademyEvent 'STAGE CHECK_EMBEDDED_PACKAGE'
 if(!(Test-Path -LiteralPath $Bundle -PathType Leaf)){ throw "Missing original GA9 bundle: $Bundle" }
 $Bundle=(Resolve-Path -LiteralPath $Bundle).ProviderPath
 if((Get-FileHash -LiteralPath $Bundle -Algorithm SHA256).Hash -ne $SourceSha){throw 'Original GA9 download changed. Keep the unmodified private package.'}
 $null=New-Item -ItemType Directory -Path $Work -ErrorAction Stop
 Expand-AcademyPayload
 if($SelfTest){
   $null=Get-AcademyBaselineCommand
   Write-AcademyEvent 'PASS GA9_WINDOWS_SELFTEST_NO_NETWORK'
 } else {
   if($env:OS -eq "Windows_NT"){Disable-ConsoleSelection}
   if(!$KeyFile){$KeyFile=Join-Path $env:USERPROFILE '.ssh\galaxiora-oracle.key'}
   if(!(Test-Path -LiteralPath $KeyFile -PathType Leaf)){throw "Missing Oracle SSH key: $KeyFile"}
   $KeyFile=(Resolve-Path -LiteralPath $KeyFile).Path
   $ssh=(Get-Command 'ssh.exe' -CommandType Application -ErrorAction Stop|Select-Object -First 1).Source
   $scp=(Get-Command 'scp.exe' -CommandType Application -ErrorAction Stop|Select-Object -First 1).Source
   $opts=@('-o','BatchMode=yes','-o','StrictHostKeyChecking=yes','-o','IdentitiesOnly=yes','-o','ConnectTimeout=20','-o','ServerAliveInterval=15','-o','ServerAliveCountMax=6','-i',$KeyFile)
   if($Access -eq 'Students' -and $Mode -eq 'Deploy'){ Write-AcademyEvent 'ACCESS Students: enable II-V for all signed-in users without payment.' }
   Write-AcademyEvent 'STAGE ORACLE_IDENTITY'
   $cmd='test $(id -un) = ubuntu && test $(hostname -s) = galaxiora-primary-vnic && test $(uname -m) = aarch64 && sudo -n true'
   if($Mode -eq 'Deploy'){
     $preflight=Get-AcademyBaselineCommand
     $cmd+=' && ( '+$preflight+' )'
   }
   $cmd+=' && umask 077 && mkdir -m 700 '+$Remote+' && echo GA9_READY'
   $resp=@(& $ssh @opts -T -n $OracleHost $cmd)
   $probeRC=$LASTEXITCODE
   foreach($line in $resp){ Write-AcademyEvent ([string]$line) }
   if($null -eq $probeRC -or $probeRC -ne 0 -or $resp -cnotcontains 'GA9_READY'){throw "Oracle identity, service baseline or private directory check failed (SSH $probeRC)"}
   $Made=$true
   if($Mode -eq 'Deploy' -and $resp -cnotcontains 'PASS GA9_BASES web=panchanga-day@1d68c526 api=reading-texts@f514853c'){throw 'Missing baseline proof'}
   Write-AcademyEvent "STAGE PRIVATE_UPLOAD bytes=$Bytes"
   $transferArgs=@($opts)+@('-B',$Blob,($OracleHost+':'+$Remote+'/owner.zip'))
   Invoke-AcademyTransfer $scp $transferArgs
   Write-AcademyEvent 'STAGE REMOTE_FILE_INTEGRITY'
   $check='cd '+$Remote+' && test -f owner.zip && test ! -L owner.zip && stat -c %s owner.zip && sha256sum owner.zip'
   $proof=@(& $ssh @opts -n -T $OracleHost $check)
   $proofRC=$LASTEXITCODE
   Confirm-AcademyUpload $proofRC $proof $Bytes $Sha
   Write-AcademyEvent "PASS GA9_REMOTE_UPLOAD_VERIFIED bytes=$Bytes sha256=$Sha"
   Write-AcademyEvent 'STAGE ORACLE_RELEASE'
   $task=$Access.ToLowerInvariant()
   $remoteJob='cd '+$Remote+' && umask 077 && test $(sha256sum owner.zip | cut -c1-64) = '+$Sha+' && python3 -I -u owner.zip '+$Mode+' '+$task+' '+$Commit
   $expect=if($Mode -eq 'Rollback'){"PASS GA9_ROLLBACK_VERIFIED $Commit"}else{"PASS GA9_PRODUCTION_VERIFIED $Commit"}
   $Running=$true
   $foundPass=$false
   $exited=$false
   & $ssh @opts -n -T $OracleHost $remoteJob | ForEach-Object {
     $v=[string]$_
     if($v -eq $expect){$foundPass=$true}
     if($v -eq 'GA9_REMOTE_EXIT_ZERO'){$exited=$true}
     Write-AcademyEvent $v
   }
   $rc=$LASTEXITCODE
   if($null -ne $rc -and $rc -ne 255){$Running=$false}
   if($null -eq $rc -or $rc -ne 0 -or !$exited -or !$foundPass){throw "Unverified release. SSH exit $rc. Inspect the last STAGE and STOP in the report."}
 }
 $ProcessExit=0
} catch {
 Write-AcademyEvent ('STOP '+$_.Exception.Message)
} finally {
 if($Made -and !$Running){
   try {
    & $ssh @opts -T -n $OracleHost "cd $Remote && rm -f -- owner.zip && cd /home/ubuntu && rmdir -- $Remote" | Out-Null
    if($LASTEXITCODE -ne 0){Write-AcademyEvent "WARN check private transfer directory $Remote"}
   }catch{Write-AcademyEvent 'WARN transport cleanup unavailable'}
 }
 if($Running){Write-AcademyEvent "WARN transport interrupted, verify before retry. Transfer path $Remote"}
 if(Test-Path -LiteralPath $Blob){Remove-Item -Force -LiteralPath $Blob -ErrorAction SilentlyContinue}
 if(Test-Path -LiteralPath $Work){Remove-Item -LiteralPath $Work -Force -ErrorAction SilentlyContinue}
 Write-Host ('REPORT: '+$Report)
 Write-AcademyEvent ('GA9_LOCAL_EXIT='+$ProcessExit)
}
if($ProcessExit -ne 0){throw 'GA9 did not finish. Refer to the report.'}
if(!$SelfTest){Write-Host $expect}
