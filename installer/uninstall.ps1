# Removes the Flight Planner shortcuts and icon from this computer.
$places = @([Environment]::GetFolderPath('Desktop'), (Join-Path ([Environment]::GetFolderPath('StartMenu')) 'Programs'))
foreach ($p in $places) { Remove-Item (Join-Path $p 'Flight Planner.lnk') -ErrorAction SilentlyContinue }
Remove-Item (Join-Path $env:LOCALAPPDATA 'FlightPlanner') -Recurse -ErrorAction SilentlyContinue
Write-Host 'Flight Planner was removed from this computer.'
