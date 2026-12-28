# Test of SDR-Advanced.exe on Windows, for CI:  installers\test\windows-exe.test.ps1 PATH-OF-EXE
param([Parameter(Mandatory = $true)][string]$Exe)
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
$started = @()
function Fail($text) { throw "FAIL: $text" }
function Get-Page($url) { try { return Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 3 } catch { return $null } }
function Wait-For($what, [scriptblock]$test) { foreach ($i in 1..60) { if (& $test) { return }; Start-Sleep -Milliseconds 500 }; Fail $what }

try {
  Write-Host '== file'
  $info = (Get-Item $Exe).VersionInfo
  if ($info.ProductName -ne 'SDR Advanced' -or $info.FileVersion -notmatch '^20\d\d\.') { Fail "file information: $($info.ProductName) $($info.FileVersion)" }

  Write-Host '== start, as with a double-click'
  Get-Process chrome, msedge -ErrorAction SilentlyContinue | Stop-Process -Force
  $p = Start-Process $Exe -PassThru; $started += $p
  Wait-For 'the server does not answer' { Get-Page http://localhost:8865/ }
  Wait-For 'no browser was opened' { Get-CimInstance Win32_Process | Where-Object { $_.Name -in 'chrome.exe', 'msedge.exe' -and $_.CommandLine -like '*localhost:8865*' } }
  $js = Get-Page http://localhost:8865/js/audio-worklet.js
  if ($js.Headers['Content-Type'] -notlike 'text/javascript*') { Fail 'wrong type for JavaScript' }
  if (@(Get-NetTCPConnection -LocalPort 8865 -State Listen | Where-Object { $_.LocalAddress -ne '127.0.0.1' }).Count) { Fail 'reachable from other computers' }

  Write-Host '== the app runs in Edge'
  $edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
  $out = "$env:TEMP\edge-dom.txt"      # not with '&': PowerShell 5 takes a message of Edge for an error
  $e = Start-Process $edge "--headless --disable-gpu --user-data-dir=`"$env:TEMP\edge-test`" --virtual-time-budget=8000 --dump-dom http://localhost:8865/" -PassThru -RedirectStandardOutput $out -RedirectStandardError "$out.err"
  if (-not $e.WaitForExit(60000)) { Fail 'Edge does not finish' }
  $dom = Get-Content -Raw $out
  if ($dom -notmatch 'SIMULATIE' -or $dom -notmatch 'Verbind') { Fail "the page is empty: $dom" }

  Write-Host '== second start, and a port in use'
  $again = Start-Process $Exe '--no-browser' -PassThru -Wait
  if ($again.ExitCode -ne 0) { Fail "second start: $($again.ExitCode)" }
  Stop-Process $p; Wait-For 'still answers after stopping' { -not (Get-Page http://localhost:8865/) }
  $l = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 8865); $l.Start()
  $started += Start-Process $Exe '--no-browser' -PassThru
  Wait-For 'did not go around a port in use' { Get-Page http://localhost:8866/ }
  $l.Stop()
  Write-Host 'ok: all done'
} finally { $started | Where-Object { -not $_.HasExited } | Stop-Process -Force }
