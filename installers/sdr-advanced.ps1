# sdr-advanced.ps1 - the command sdr-advanced on Windows 10 / 11, installed by install-windows.ps1. macOS and Linux have sdr-advanced.sh.
# It runs app\tools\sdr-server.py without a window, for this computer only, and opens a browser that has WebUSB.
# Written for Windows PowerShell 5.1, the version in every Windows.
$ErrorActionPreference = 'Stop'
$App = Join-Path $PSScriptRoot 'app'
$StateFile = Join-Path $App '.run\server.json'      # written by the server: port, id and pid
$Log = Join-Path $PSScriptRoot 'server.log'
$Repo = if ($env:SDR_ADVANCED_REPO) { $env:SDR_ADVANCED_REPO } else { 'https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard' }
$Branch = if ($env:SDR_ADVANCED_BRANCH) { $env:SDR_ADVANCED_BRANCH } else { 'main' }
$FirstPort = 8865      # sdr-console uses 8765 and up. The browser keeps settings per port, so stay on one
$Help = @'
sdr-advanced [command] [options]

  start        start SDR Advanced and open it in the browser (also without a command)
  stop         stop the server
  status       show whether it runs, and on which address
  update       download and install the latest version
  uninstall    remove SDR Advanced
  help         show this text

Options for start: --port N   --no-browser
'@

function Find-Python {   # the command that starts Python 3.7 or newer, as an array
  $ErrorActionPreference = 'Continue'      # text on stderr is not a failure
  foreach ($c in @('py', '-3'), @('python'), @('python3')) {
    if (-not (Get-Command $c[0] -CommandType Application -ErrorAction SilentlyContinue)) { continue }
    $pre = @($c | Select-Object -Skip 1)
    & $c[0] @pre -c 'import sys; sys.exit(sys.version_info < (3,7))' 2>&1 | Out-Null
    if ($LASTEXITCODE -eq 0) { return , $c }
  }
  throw 'Python 3.7 or newer was not found. Run the installer again, or get it from https://www.python.org/downloads/'
}

function Send-Request($method, $port, $path) {   # -> the id of the server, '' for another program, $null for no answer
  $q = [Net.WebRequest]::Create("http://127.0.0.1:$port$path")
  $q.Method = $method; $q.Proxy = $null; $q.Timeout = 3000; $q.KeepAlive = $false
  if ($method -eq 'POST') { $q.ContentLength = 0; $q.Headers.Add('X-SDR-Stop', '1') }
  try { $r = $q.GetResponse() } catch { return $null }
  $id = [string]$r.Headers['X-SDR-Console']
  $r.Close()
  return $id
}
function Get-Server {   # the port of our running server, or $null
  try { $s = Get-Content -Raw -LiteralPath $StateFile | ConvertFrom-Json } catch { return $null }
  if ($s.port -and $s.id -and (Send-Request 'HEAD' $s.port '/index.html') -eq $s.id) { return $s.port }
  return $null
}
function Test-PortFree($port) {
  $l = New-Object Net.Sockets.TcpListener ([Net.IPAddress]::Loopback), $port
  $l.ExclusiveAddressUse = $true
  try { $l.Start(); return $true } catch { return $false } finally { $l.Stop() }
}

function Open-Browser($port) {
  if ($NoBrowser) { return }
  $url = "http://localhost:$port/"
  foreach ($b in @('chrome', 'Google Chrome'), @('msedge', 'Microsoft Edge'), @('brave', 'Brave')) {
    try { Start-Process $b[0] $url; Write-Host "Opened in $($b[1])."; return } catch { }
  }
  Write-Host 'Chrome, Edge or Brave not found. Other browsers cannot use the dongle: simulator only.'
  try { Start-Process $url } catch { Write-Host "Open $url yourself." }
}

function Start-Server {
  $running = Get-Server
  if ($running) {
    Write-Host "Already running: http://localhost:$running/"
    if ($Port -and $Port -ne $running) { Write-Host 'To change the port, run: sdr-advanced stop' }
    Open-Browser $running; return
  }
  $free = @(if ($Port) { $Port } else { $FirstPort..($FirstPort + 9) }) | Where-Object { Test-PortFree $_ } | Select-Object -First 1
  if (-not $free) { throw $(if ($Port) { "port $Port is in use" } else { "ports $FirstPort to $($FirstPort + 9) are all in use; choose another with --port" }) }
  $py = Find-Python
  Remove-Item -LiteralPath $StateFile -Force -ErrorAction SilentlyContinue
  $list = @($py | Select-Object -Skip 1) + "`"$App\tools\sdr-server.py`"", '--port', $free, '--quiet', '--log-file', "`"$Log`""
  $p = Start-Process $py[0] ($list -join ' ') -WindowStyle Hidden -PassThru
  $until = (Get-Date).AddSeconds(30)
  while (-not (Get-Server) -and -not $p.HasExited -and (Get-Date) -lt $until) { Start-Sleep -Milliseconds 200 }
  if (-not (Get-Server)) {
    if (Test-Path -LiteralPath $Log) { Get-Content -LiteralPath $Log -Tail 5 | Out-Host }
    throw 'the server did not start'
  }
  Write-Host "SDR Advanced is running: http://localhost:$free/"
  Open-Browser $free
  Write-Host 'Stop it with: sdr-advanced stop'
}

function Stop-Server {
  $running = Get-Server
  if (-not $running) { Write-Host 'Not running.'; return }
  $null = Send-Request 'POST' $running '/stop'
  for ($i = 0; $i -lt 25 -and (Get-Server); $i++) { Start-Sleep -Milliseconds 200 }
  if (Get-Server) { throw 'the server does not stop. End Python in Task Manager.' }
  Write-Host 'Stopped.'
}

function Update-App {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $url = "$($Repo -replace 'github\.com', 'raw.githubusercontent.com')/$Branch/installers/install-windows.ps1"
  try { $text = (New-Object Net.WebClient).DownloadString($url) } catch { throw "download failed, nothing changed. $($_.Exception.Message)" }
  & ([scriptblock]::Create($text)) -NoStart
}

$Port = 0; $NoBrowser = $false; $code = 0
try {
  $words = @($args)
  $cmd = 'start'
  if ($words.Count -and $words[0] -notmatch '^--(port|no-browser)') { $cmd = $words[0]; $words = @($words | Select-Object -Skip 1) }
  $yes = $false
  for ($i = 0; $i -lt $words.Count; $i++) {
    if ($words[$i] -eq '--no-browser') { $NoBrowser = $true }
    elseif ($words[$i] -eq '--yes' -and $cmd -eq 'uninstall') { $yes = $true }
    elseif ("$($words[$i]) $($words[$i + 1])" -match '^--port[ =](\d{1,5})\b') { $Port = [int]$Matches[1]; if ($words[$i] -eq '--port') { $i++ } }
    else { throw "unknown option: $($words[$i]) (see: sdr-advanced help)" }
  }
  switch ($cmd) {
    'start' { Start-Server }
    'stop' { Stop-Server }
    'status' { $s = Get-Server; if ($s) { Write-Host "Running: http://localhost:$s/" } else { Write-Host 'Not running.'; $code = 3 } }
    'update' { Update-App }
    'uninstall' { & (Join-Path $PSScriptRoot 'install-windows.ps1') -Uninstall -Yes:$yes -KeepCommand }      # sdr-advanced.cmd is running: it deletes itself
    { $_ -in 'help', '-h', '--help', '/?' } { Write-Host $Help }
    default { throw "unknown command: $cmd (see: sdr-advanced help)" }
  }
} catch { Write-Host "Error: $($_.Exception.Message)"; $code = 1 }
exit $code
