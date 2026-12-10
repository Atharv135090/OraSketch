<#
.SYNOPSIS
Allows the installed browser to receive WebRTC media from phones on the same
Wi-Fi network.

.DESCRIPTION
Windows marks most phone hotspots as a Public network and blocks unsolicited
inbound traffic by default. Whiteboard sharing still works because Node/Python
have firewall allowances, but WebRTC sends video over UDP to the browser
process, which is blocked unless the browser is allowed through the firewall.

This script adds an inbound UDP allow rule for Edge and Chrome, limited to the
local subnet only. Run it from an elevated PowerShell window (the script asks
for elevation automatically).

Use -Remove to delete the rules again.

.EXAMPLE
powershell -ExecutionPolicy Bypass -File scripts\orasketch-allow-lan-media.ps1

.EXAMPLE
powershell -ExecutionPolicy Bypass -File scripts\orasketch-allow-lan-media.ps1 -Remove
#>
[CmdletBinding()]
param(
  [switch]$Remove
)

$ErrorActionPreference = 'Stop'

function Test-IsAdmin {
  $identity = [Security.Principal.WindowsIdentity]::GetCurrent()
  $principal = [Security.Principal.WindowsPrincipal]::new($identity)
  return $principal.IsInRole(
    [Security.Principal.WindowsBuiltInRole]::Administrator
  )
}

if (-not (Test-IsAdmin)) {
  $arguments = @(
    '-NoProfile',
    '-ExecutionPolicy', 'Bypass',
    '-File', "`"$PSCommandPath`""
  )
  if ($Remove) { $arguments += '-Remove' }
  Write-Host 'Requesting administrator access...'
  Start-Process -FilePath 'powershell.exe' -Verb RunAs -ArgumentList $arguments
  return
}

$rulePrefix = 'OraSketch LAN media'
$candidates = @(
  'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
  'C:\Program Files\Google\Chrome\Application\chrome.exe',
  'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
)

if ($Remove) {
  $existing = Get-NetFirewallRule -DisplayName "$rulePrefix*" -ErrorAction SilentlyContinue
  if ($existing) {
    $existing | Remove-NetFirewallRule
    Write-Host "Removed $($existing.Count) OraSketch firewall rule(s)."
  } else {
    Write-Host 'No OraSketch firewall rules were present.'
  }
  return
}

$browsers = $candidates | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -Unique
if (-not $browsers) {
  throw 'Could not find Microsoft Edge or Google Chrome in the standard install locations.'
}

foreach ($browser in $browsers) {
  $name = "$rulePrefix ($([IO.Path]::GetFileNameWithoutExtension($browser)))"
  Get-NetFirewallRule -DisplayName $name -ErrorAction SilentlyContinue |
    Remove-NetFirewallRule
  New-NetFirewallRule `
    -DisplayName $name `
    -Direction Inbound `
    -Action Allow `
    -Program $browser `
    -Protocol UDP `
    -Profile Private, Public `
    -RemoteAddress LocalSubnet `
    -Description 'Allows same-Wi-Fi phones to send WebRTC media to the browser.' |
    Out-Null
  Write-Host "Allowed inbound WebRTC UDP from the local subnet for $browser"
}

Write-Host ''
Write-Host 'Done. Reload the teacher page, start the camera, and rescan the QR code.'
Write-Host 'Remove these rules later with: -Remove'
