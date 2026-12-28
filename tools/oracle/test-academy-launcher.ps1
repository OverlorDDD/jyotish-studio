# Runs with Windows PowerShell 5.1 on Actions. No host, key, or private artifacts.
$ErrorActionPreference='Stop'
$file=Join-Path $PSScriptRoot 'Release-Academy.ps1'
$errorsFound=$null; $tokensFound=$null
$ast=[Management.Automation.Language.Parser]::ParseFile($file,[ref]$tokensFound,[ref]$errorsFound)
if($errorsFound.Count){throw ($errorsFound.Message -join "\n")}
foreach($functionName in 'Invoke-AcademyTransfer','Confirm-AcademyTransferExit','Confirm-AcademyUpload','Get-AcademyBaselineCommand','Get-AcademyBytesSha','Update-AcademyWorker'){
 $node=$ast.Find({param($item) $item -is [Management.Automation.Language.FunctionDefinitionAst] -and $item.Name -eq $functionName}.GetNewClosure(),$true)
 . ([scriptblock]::Create($node.Extent.Text))
}
function Write-AcademyEvent([string]$Message){$script:events+=$Message}
function Assert-Rejected([scriptblock]$Command,[string]$Pattern){
 try{& $Command}catch{if($_.Exception.Message -like $Pattern){return};throw}
 throw 'Accepted unverified transfer'
}
$events=@()
$exe=[Diagnostics.Process]::GetCurrentProcess().MainModule.FileName
$child=Join-Path ([IO.Path]::GetTempPath()) ("GA9 transfer "+[guid]::NewGuid().ToString('N')+'.ps1')
try {
 [IO.File]::WriteAllText($child,("if("+'$args[0]'+" -ne 'key with spaces'){exit 42}"+[Environment]::NewLine+'if($args[1] -eq 0){exit 0};[Console]::Error.WriteLine("test-only failure");exit 23'))
 $params=@('-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',$child,'key with spaces')
 Invoke-AcademyTransfer $exe ($params+@('0'))
 Assert-Rejected {Invoke-AcademyTransfer $exe ($params+@('23'))} '*exit code 23'
 if($events -notcontains 'PASS GA9_SCP_EXIT 0' -or $events -notcontains 'SCP test-only failure'){throw 'Missing exit or diagnostic'}
}finally{if(Test-Path -LiteralPath $child){Remove-Item -LiteralPath $child}}
Assert-Rejected {Confirm-AcademyTransferExit $null} '*numeric exit code*'
Assert-Rejected {Confirm-AcademyTransferExit ''} '*numeric exit code*'
$sha='a'*64
$valid=@('123',($sha+'  owner.zip'))
Confirm-AcademyUpload 0 $valid 123 $sha
Assert-Rejected {Confirm-AcademyUpload 1 $valid 123 $sha} '*verification failed*'
Assert-Rejected {Confirm-AcademyUpload $null $valid 123 $sha} '*verification failed*'
Assert-Rejected {Confirm-AcademyUpload 0 $valid 124 $sha} '*size mismatch*'
Assert-Rejected {Confirm-AcademyUpload 0 $valid 123 ('b'*64)} '*SHA256 mismatch*'
Assert-Rejected {Confirm-AcademyUpload 0 @('123') 123 $sha} '*incomplete*'
$text=$ast.Extent.Text
if($text.Contains('Start-Process') -or $text.IndexOf('Confirm-AcademyUpload $proofRC') -lt 0 -or $text.IndexOf('Confirm-AcademyUpload $proofRC') -gt $text.IndexOf('python3 -I -u owner.zip')){throw 'Release before verification'}
$encoded=((Get-AcademyBaselineCommand) -split ' ')[2]
$probe=[Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded))
if(($probe -split '"apps/web/').Count -ne 12 -or ($probe -split '"apps/api/').Count -ne 6){throw 'Wrong baseline inventory'}
# Only the release script inside the archive is replaced; every other byte stays.
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$box=Join-Path ([IO.Path]::GetTempPath()) ('ga9-zip-'+[guid]::NewGuid().ToString('N'))
$null=New-Item -ItemType Directory -Path (Join-Path $box 'src\private')
try {
 [IO.File]::WriteAllText((Join-Path $box 'src\launch.sh'),"old`n")
 [IO.File]::WriteAllText((Join-Path $box 'src\private\lesson.html'),'lesson')
 $archive=Join-Path $box 'owner.zip'
 [IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $box 'src'),$archive)
 $real=Join-Path $PSScriptRoot 'academy-launch.sh'
 $expected=[regex]::Match($text,'\$WorkerSha=''([0-9a-f]{64})''').Groups[1].Value
 $old=Get-AcademyBytesSha ([Text.Encoding]::UTF8.GetBytes("old`n"))
 Assert-Rejected {Update-AcademyWorker $archive $real $old ('0'*64)} '*changed after review*'
 Assert-Rejected {Update-AcademyWorker $archive $real ('0'*64) $expected} '*Unexpected release script*'
 Update-AcademyWorker $archive $real $old $expected
 $zip=[IO.Compression.ZipFile]::OpenRead($archive)
 try {
  if($zip.Entries.Count -ne 2){throw 'Archive inventory changed'}
  $reader=[IO.StreamReader]::new($zip.GetEntry('launch.sh').Open());$body=$reader.ReadToEnd();$reader.Dispose()
  if($body.Contains("`r") -or !$body.Contains('web_after_api')){throw 'Release script was not replaced'}
 } finally {$zip.Dispose()}
} finally {Remove-Item -LiteralPath $box -Recurse -Force}
Write-Host 'PASS GA9 native status, stderr, quoted path, missing exit, transfer proofs and independent web/API guards'
