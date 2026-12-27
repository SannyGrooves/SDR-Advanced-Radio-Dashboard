# install-windows.ps1 - installs SDR Advanced on Windows 10 / 11, and starts it.
#
# Paste in PowerShell:
#   irm https://raw.githubusercontent.com/SannyGrooves/SDR-Advanced-Radio-Dashboard/main/installers/install-windows.ps1 | iex
# or, from a downloaded copy of the repo: double-click install-windows.bat.
#
# It needs no administrator, except for the driver of the dongle. Run it again to update.
# Options: -Yes (ask no questions)  -NoStart  -NoBrowser  -NoDriver  -Uninstall
# Environment: SDR_ADVANCED_REPO and SDR_ADVANCED_BRANCH install from another copy or branch.
# No 'exit' in this file: with 'irm | iex' that would close the user's window.
param([switch]$Yes, [switch]$NoStart, [switch]$NoBrowser, [switch]$NoDriver, [switch]$Uninstall, [switch]$KeepCommand)

& {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue'      # the progress bar makes downloads very slow in PowerShell 5
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $repo = if ($env:SDR_ADVANCED_REPO) { $env:SDR_ADVANCED_REPO } else { 'https://github.com/SannyGrooves/SDR-Advanced-Radio-Dashboard' }
  $branch = if ($env:SDR_ADVANCED_BRANCH) { $env:SDR_ADVANCED_BRANCH } else { 'main' }
  $base = Join-Path $env:LOCALAPPDATA 'Programs\SDR-Advanced'
  $launcher = Join-Path $base 'sdr-advanced.ps1'
  $binDir = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps'      # on the PATH of every Windows 10 / 11 user
  $bin = Join-Path $binDir 'sdr-advanced.cmd'
  $mark = 'rem sdr-advanced command, written by install-windows.ps1'
  $links = foreach ($d in 'Programs', 'Desktop') {
    $dir = [Environment]::GetFolderPath($d)
    if ($dir) { Join-Path $dir 'SDR Advanced.lnk' }
  }
  $tmp = Join-Path ([IO.Path]::GetTempPath()) "sdr-advanced-$([guid]::NewGuid().ToString('N'))"

  function Step($text) { Write-Host "`n==> $text" }
  function Ask($question) {
    if ($Yes) { return $true }
    if ([Console]::IsInputRedirected) { return $false }
    return (Read-Host "$question [y/N]").Trim() -match '^(y|yes|j|ja)$'
  }
  function Invoke-Launcher($words) {   # -> exit code
    # not with '&': PowerShell could wait for the output of the server, which keeps running
    $p = Start-Process powershell "-NoProfile -ExecutionPolicy Bypass -File `"$launcher`" $words" -NoNewWindow -PassThru
    $null = $p.Handle      # without this there is no ExitCode
    $p.WaitForExit()
    return $p.ExitCode
  }
  function Assert-Signed($file, $name) {
    $s = Get-AuthenticodeSignature -LiteralPath $file
    if ($s.Status -ne 'Valid' -or $s.SignerCertificate.Subject -notmatch "CN=`"?$name") { throw "$file is not signed by $name; not running it." }
  }
  function Test-Python {   # the same search as in sdr-advanced.ps1
    $ErrorActionPreference = 'Continue'
    foreach ($c in @('py', '-3'), @('python'), @('python3')) {
      if (-not (Get-Command $c[0] -CommandType Application -ErrorAction SilentlyContinue)) { continue }
      $pre = @($c | Select-Object -Skip 1)
      & $c[0] @pre -c 'import sys; sys.exit(sys.version_info < (3,7))' 2>&1 | Out-Null
      if ($LASTEXITCODE -eq 0) { return $true }
    }
    return $false
  }
  function Update-Path {   # a program that was just installed is not on the PATH of this window yet
    $env:Path = @($env:Path, [Environment]::GetEnvironmentVariable('Path', 'User'), [Environment]::GetEnvironmentVariable('Path', 'Machine')) -join ';'
  }

  function Install-Python {
    if (Get-Command winget -ErrorAction SilentlyContinue) {
      Write-Host 'Installing Python with winget...'
      $ErrorActionPreference = 'Continue'
      winget install --id Python.Python.3.13 --exact --source winget --scope user --silent --accept-package-agreements --accept-source-agreements | Out-Host
      $ErrorActionPreference = 'Stop'
      Update-Path
      if (Test-Python) { return }
      Write-Host 'That did not work.'
    }
    $v = '3.13.18'
    $arch = switch ($env:PROCESSOR_ARCHITECTURE) { 'ARM64' { '-arm64' } 'AMD64' { '-amd64' } default { '' } }
    $exe = Join-Path $tmp "python-$v$arch.exe"
    Write-Host "Downloading Python $v from python.org..."
    (New-Object Net.WebClient).DownloadFile("https://www.python.org/ftp/python/$v/python-$v$arch.exe", $exe)
    Assert-Signed $exe 'Python Software Foundation'
    Write-Host 'Installing Python...'
    $p = Start-Process $exe '/quiet InstallAllUsers=0 PrependPath=1 Include_launcher=0 Include_test=0' -Wait -PassThru
    Update-Path
    if (-not (Test-Python)) { throw "Python could not be installed (code $($p.ExitCode)). Install it from https://www.python.org/downloads/ and run this again." }
  }

  function Get-Source {   # the folder of the repo: around this file, otherwise downloaded
    if ($PSScriptRoot) {
      $here = Split-Path -Parent $PSScriptRoot
      if ((Test-Path -LiteralPath (Join-Path $here 'app\index.html')) -and (Test-Path -LiteralPath (Join-Path $here 'installers\sdr-advanced.ps1'))) { return $here }
    }
    Write-Host "Downloading $repo ($branch)"
    $zip = Join-Path $tmp 'repo.zip'
    (New-Object Net.WebClient).DownloadFile("$repo/archive/refs/heads/$branch.zip", $zip)
    # only what is needed: long paths elsewhere in the repo could stop Expand-Archive
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $out = Join-Path $tmp 'repo'
    $z = [IO.Compression.ZipFile]::OpenRead($zip)
    try {
      foreach ($e in $z.Entries) {
        if ($e.FullName -notmatch '^[^/]+/((app|installers)/.*[^/])$' -or $Matches[1] -match '(^|/)\.\.(/|$)') { continue }
        $file = Join-Path $out $Matches[1]
        [IO.Directory]::CreateDirectory((Split-Path -Parent $file)) | Out-Null
        [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $file)
      }
    } finally { $z.Dispose() }
    return $out
  }

  function Install-Driver {
    try { $dev = @(Get-CimInstance Win32_PnPEntity | Where-Object { $_.DeviceID -match '^USB\\VID_0BDA&PID_283[28]' }) } catch { $dev = @() }
    if (-not $dev.Count) {
      Write-Host 'No RTL-SDR dongle found. When you plug one in, run this installer once more to set up its driver.'
      return
    }
    $if0 = @($dev | Where-Object { $_.DeviceID -match '&MI_00' }) + $dev | Select-Object -First 1      # the browser needs interface 0
    if ($if0.Service -eq 'WinUSB') { Write-Host 'The dongle has the WinUSB driver.'; return }
    Write-Host 'The dongle still has the television driver, or none. The browser needs WinUSB, which the program Zadig installs.'
    Write-Host '  In Zadig:  1. choose "Bulk-In, Interface (Interface 0)" in the list'
    Write-Host '             2. check that WinUSB is on the right of the green arrow'
    Write-Host '             3. click Replace Driver (or Install Driver), wait, and close Zadig'
    if ($Yes -or -not (Ask 'Download and open Zadig now? Windows asks for an administrator.')) {      # with -Yes nobody is there to click in Zadig
      Write-Host 'Skipped. Zadig is at https://zadig.akeo.ie/'
      return
    }
    try {
      $exe = Join-Path $tmp 'zadig.exe'
      (New-Object Net.WebClient).DownloadFile('https://github.com/pbatard/libwdi/releases/download/v1.5.1/zadig-2.9.exe', $exe)
      Assert-Signed $exe 'Akeo Consulting'
      Set-Content -LiteralPath (Join-Path $tmp 'zadig.ini') "[device]`r`nlist_all = true`r`n[driver]`r`ndefault_driver = 0" -Encoding ASCII
      Start-Process $exe -WorkingDirectory $tmp -Verb RunAs -Wait
      Write-Host 'Unplug the dongle and plug it in again.'
    } catch { Write-Host "Warning: Zadig did not run: $($_.Exception.Message) You can do this step later: https://zadig.akeo.ie/" }
  }

  function Test-OurCommand { return (Test-Path -LiteralPath $bin) -and (Get-Content -Raw -LiteralPath $bin).Contains($mark) }

  function Remove-App {
    if (-not (Test-Path -LiteralPath $launcher)) { throw "SDR Advanced is not installed in $base" }
    if (-not (Ask "Remove SDR Advanced from $base?")) { Write-Host 'Nothing removed.'; return }
    if ((Invoke-Launcher 'stop') -ne 0) { throw 'the server could not be stopped; nothing removed.' }
    $links | Where-Object { Test-Path -LiteralPath $_ } | Remove-Item -Force
    if (-not $KeepCommand -and (Test-OurCommand)) { Remove-Item -LiteralPath $bin -Force }
    Remove-Item -LiteralPath $base -Recurse -Force
    Write-Host 'Removed. Your settings, memories and stations are in the browser; they stay until you clear its site data.'
  }

  if ($Uninstall) { Remove-App; return }
  if ((Test-Path -LiteralPath $bin) -and -not (Test-OurCommand)) { throw "$bin already exists and is not from this installer." }
  if ((Test-Path -LiteralPath $base) -and -not (Test-Path -LiteralPath $launcher) -and @(Get-ChildItem -LiteralPath $base -Force).Count) {
    throw "$base already exists and is not from this installer."
  }
  New-Item -ItemType Directory $tmp | Out-Null
  try {
    Step 'Python'
    if (-not (Test-Python)) { Install-Python }
    Write-Host 'Python 3.7 or newer is present.'

    Step "Installing to $base"
    $src = Get-Source
    foreach ($f in 'app\index.html', 'app\tools\sdr-server.py', 'installers\sdr-advanced.ps1', 'installers\install-windows.ps1') {
      if (-not (Test-Path -LiteralPath (Join-Path $src $f))) { throw "$f is missing in the download, nothing changed." }
    }
    if ((Test-Path -LiteralPath $launcher) -and (Invoke-Launcher 'stop') -ne 0) { throw 'the running version could not be stopped.' }
    New-Item -ItemType Directory -Force $base, $binDir | Out-Null
    # the launcher first: it marks the folder as ours when something goes wrong halfway
    Copy-Item -LiteralPath (Join-Path $src 'installers\sdr-advanced.ps1'), (Join-Path $src 'installers\install-windows.ps1') -Destination $base -Force
    $app = Join-Path $base 'app'
    if (Test-Path -LiteralPath $app) { Remove-Item -LiteralPath $app -Recurse -Force }
    New-Item -ItemType Directory $app | Out-Null
    Get-ChildItem -LiteralPath (Join-Path $src 'app') -Force | Where-Object { $_.Name -notin '.run', 'test' } | Copy-Item -Destination $app -Recurse -Force
    Get-ChildItem -LiteralPath $base -Recurse -File -Force | Unblock-File
    # %LOCALAPPDATA% keeps accents in the folder name out of the batch file. An empty PSModulePath keeps PowerShell 7 modules out of
    # PowerShell 5. One line, because 'update' replaces this file while it runs. After 'uninstall' it deletes itself: '(goto)' ends the
    # batch file, but the rest of the line still runs. 'exit /b' without a number would return 0 to cmd /c
    [IO.File]::WriteAllText($bin, "@echo off`r`n$mark`r`nsetlocal`r`nset `"PSModulePath=`"`r`n" +
      "powershell -NoProfile -ExecutionPolicy Bypass -File `"%LOCALAPPDATA%\Programs\SDR-Advanced\sdr-advanced.ps1`" %* & " +
      "if not exist `"%LOCALAPPDATA%\Programs\SDR-Advanced\sdr-advanced.ps1`" ((goto) 2>nul & del `"%~f0`" & cmd /c exit 0) else " +
      "if errorlevel 3 (exit /b 3) else if errorlevel 1 (exit /b 1) else exit /b 0`r`n")
    $shell = New-Object -ComObject WScript.Shell
    foreach ($l in $links) {
      $s = $shell.CreateShortcut($l)
      $s.TargetPath = $env:ComSpec
      $s.Arguments = '/d /c ""%LOCALAPPDATA%\Microsoft\WindowsApps\sdr-advanced.cmd" start || pause"'      # the window stays open only after an error
      $s.WorkingDirectory = $base
      $s.Description = 'Radio receiver for RTL-SDR dongles'
      $s.IconLocation = "$env:SystemRoot\System32\mmsys.cpl,0"
      $s.Save()
    }
    Write-Host 'Added: the command sdr-advanced, and "SDR Advanced" in the Start menu and on the desktop.'

    if (-not $NoDriver) { Step 'RTL-SDR dongle'; Install-Driver }

    if (-not $NoStart) {
      Step 'Starting'
      if ((Invoke-Launcher "start $(if ($NoBrowser) { '--no-browser' })") -ne 0) { throw 'it did not start.' }
    }
    Step 'Finished'
    Write-Host 'Start it with the shortcut, or type: sdr-advanced'
  } finally { Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}
