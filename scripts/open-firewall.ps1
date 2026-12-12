# Open the Windows Firewall for the Pulse dev server (port 3000) and the
# socket server (port 3001) so a phone on the same Wi-Fi can open the app.
# Run this in an admin PowerShell:  powershell -ExecutionPolicy Bypass -File scripts/open-firewall.ps1

$ports = @(3000, 3001)

foreach ($port in $ports) {
  $name = "Pulse Dev TCP $port"
  netsh advfirewall firewall delete rule name="$name" | Out-Null
  netsh advfirewall firewall add rule name="$name" dir=in action=allow protocol=TCP localport=$port profile=any
  Write-Host "Rule added for TCP $port"
}
