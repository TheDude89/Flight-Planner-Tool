# Flight Settings Planner - installs desktop and Start menu shortcuts that open the planner in its own app window.
# The planner loads from https://thedude89.github.io/Flight-Planner-Tool/ so it always has the latest version,
# and works offline after the first open.
$ErrorActionPreference = 'Stop'
$url = 'https://thedude89.github.io/Flight-Planner-Tool/'
$dir = Join-Path $env:LOCALAPPDATA 'FlightPlanner'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
Copy-Item (Join-Path $PSScriptRoot 'FlightPlanner.ico') (Join-Path $dir 'FlightPlanner.ico') -Force

$candidates = @(
  "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Microsoft\Edge\Application\msedge.exe",
  "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
  "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
  "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
)
$exe = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1
if (-not $exe) { Write-Host 'Could not find Microsoft Edge or Google Chrome on this computer.'; exit 1 }

$shell = New-Object -ComObject WScript.Shell
$places = @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs'))
foreach ($p in $places) {
  $lnk = $shell.CreateShortcut((Join-Path $p 'Flight Planner.lnk'))
  $lnk.TargetPath = $exe
  $lnk.Arguments = "--app=$url"
  $lnk.WorkingDirectory = Split-Path $exe
  $lnk.IconLocation = (Join-Path $dir 'FlightPlanner.ico')
  $lnk.Description = 'Flight Settings Planner (M400 + L3)'
  $lnk.Save()
}
Write-Host ''
Write-Host 'Flight Planner is installed.'
Write-Host 'Open it from the desktop icon or the Start menu. It updates itself automatically.'
