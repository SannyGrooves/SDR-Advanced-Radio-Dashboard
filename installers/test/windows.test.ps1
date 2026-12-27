# Test of install-windows.ps1 and sdr-advanced: installs for real and removes it again; meant for CI.
#   powershell -NoProfile -ExecutionPolicy Bypass -File installers\test\windows.test.ps1
# The second part does it the way 'irm | iex' does, from SDR_ADVANCED_REPO and SDR_ADVANCED_BRANCH.
$ErrorActionPreference = 'Stop'
$dir = Split-Path -Parent $PSScriptRoot
$base = Join-Path $env:LOCALAPPDATA 'Programs\SDR-Advanced'
$binDir = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps'
$links = 'Programs', 'Desktop' | ForEach-Object { Join-Path ([Environment]::GetFolderPath($_)) 'SDR Advanced.lnk' }
$files = $links + (Join-Path $base 'app\index.html') + (Join-Path $binDir 'sdr-advanced.cmd')
$out = Join-Path $env:TEMP 'sdr-advanced-test.txt'

function Fail($text) { Write-Host "FAIL: $text"; exit 1 }
function Test-Up($port = 8865) { try { return (Invoke-WebRequest "http://127.0.0.1:$port/index.html" -UseBasicParsing -TimeoutSec 3).Content -match 'main\.js' } catch { return $false } }
function Run($file, $arguments, $want = 0, $text = '') {      # output to a file: a pipe stays open as long as the server runs
  $p = Start-Process $file $arguments -NoNewWindow -PassThru -RedirectStandardOutput $out -RedirectStandardError "$out.err"
  $null = $p.Handle
  if (-not $p.WaitForExit(480000)) { Get-Content $out; Fail "$arguments does not end" }
  Write-Host "> $file $arguments [$($p.ExitCode)]"; Get-Content $out, "$out.err" | Write-Host
  if ($p.ExitCode -ne $want) { Fail "exit code $($p.ExitCode), not $want" }
  if ($text -and (Get-Content -Raw $out) -notmatch $text) { Fail "no '$text' in the output" }
}
function Sdr($words, $want = 0, $text = '') { Run cmd "/d /c sdr-advanced $words" $want $text }
function Assert-Installed { if (-not (Test-Up)) { Fail 'the server does not answer' }; foreach ($f in $files) { if (-not (Test-Path $f)) { Fail "missing: $f" } } }
function Assert-Removed { if (Test-Up) { Fail 'the server still runs' }; foreach ($f in $files + $base) { if (Test-Path $f) { Fail "still there: $f" } } }

if (Test-Path $base) { Fail "$base already exists; not touching it" }
if (($env:Path -split ';') -notcontains $binDir) { $env:Path += ";$binDir" }
$bat = "/d /c `"`"$dir\install-windows.bat`""

Write-Host '== install'
Run cmd "$bat -Yes -NoBrowser`""
Assert-Installed
if (Test-Path (Join-Path $base 'app\test')) { Fail 'the tests were installed' }

Write-Host '== commands'
Sdr 'status' 0 ':8865/'
Sdr '--no-browser' 0 'Already running'
Sdr 'stop'
if (Test-Up) { Fail 'still runs after stop' }
Sdr 'status' 3
Sdr 'start --no-browser --port 8899'
if (-not (Test-Up 8899)) { Fail 'no answer on the other port' }
Sdr 'stop'
Sdr 'start --no-browser --port=8899' 0 ':8899/'
Sdr 'stop'
$other = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), 8865; $other.Start()
Sdr '--no-browser' 0 ':8866/'
Sdr 'stop'
Sdr 'start --no-browser --port 8865' 1 'in use'
$other.Stop()
Sdr 'nonsense' 1
Sdr 'help' 0 'uninstall'

Write-Host '== shortcut'
Start-Process $links[0]
for ($i = 0; $i -lt 60 -and -not (Test-Up); $i++) { Start-Sleep -Milliseconds 500 }
if (-not (Test-Up)) { Fail 'the shortcut did not start the server' }

Write-Host '== update and uninstall'
Set-Content (Join-Path $base 'app\old-file') ''
Run cmd "$bat -Yes -NoBrowser`""
Assert-Installed
if (Test-Path (Join-Path $base 'app\old-file')) { Fail 'old files kept' }
Sdr 'uninstall --yes'
Assert-Removed

Write-Host '== without Python on the PATH, and downloaded like irm | iex'
$path = $env:Path
$env:Path = "$env:SystemRoot\System32;$env:SystemRoot\System32\WindowsPowerShell\v1.0;$binDir"
$env:SDR_TEST_FILE = Join-Path $dir 'install-windows.ps1'
Run powershell '-NoProfile -Command "& ([scriptblock]::Create((Get-Content -Raw $env:SDR_TEST_FILE))) -Yes -NoBrowser"' 0 'Installing Python[\s\S]*Downloading http'
$env:Path = $path
Assert-Installed
Sdr 'update' 0 'Downloading http'
Sdr '--no-browser'
Assert-Installed
Sdr 'uninstall --yes'
Assert-Removed
Run cmd "$bat -Uninstall -Yes`"" 1      # nothing to remove
Write-Host 'ok: all done'
exit 0
