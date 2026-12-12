# Start Pulse for a phone test on the same Wi-Fi.
# Run this in your own PowerShell window:
#   cd "C:\Users\ranaa\.config\freebuff-desktop\local-projects\ffa51d2c-79e3-4e2b-ba4b-80f565bd4bb3"
#   powershell -ExecutionPolicy Bypass -File scripts/start-lan.ps1
#
# It opens three windows: test database, socket server (chat + calls), web app.

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$ip = (Get-NetIPAddress -AddressFamily IPv4 |
  Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } |
  Select-Object -First 1).IPAddress

Write-Host "Starting Pulse from $root"
Write-Host "Laptop IP: $ip"
Write-Host ""

Start-Process powershell -WorkingDirectory $root -ArgumentList '-NoExit', '-Command', 'npm run db'
Start-Sleep -Seconds 8
Start-Process powershell -WorkingDirectory $root -ArgumentList '-NoExit', '-Command', 'npm run socket'
Start-Sleep -Seconds 1
Start-Process powershell -WorkingDirectory $root -ArgumentList '-NoExit', '-Command', 'npm run dev'
Start-Sleep -Seconds 15

Write-Host "Listening sockets:"
Get-NetTCPConnection -State Listen |
  Where-Object { $_.LocalPort -in 3000, 3001 } |
  Select-Object LocalAddress, LocalPort |
  Format-Table -AutoSize

Write-Host ""
Write-Host "This laptop:  http://localhost:3000"
Write-Host "Phone:        http://${ip}:3000"
Write-Host "Test login:   demo1@pulse.test / Passw0rd!"
Write-Host "              demo2@pulse.test / Passw0rd!"
Write-Host ""
Write-Host "Close the three windows to stop everything."
