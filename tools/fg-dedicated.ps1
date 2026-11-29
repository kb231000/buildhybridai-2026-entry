param([string]$Match = ".chrome-profile")
Add-Type @'
using System;
using System.Runtime.InteropServices;
public class Wn {
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int cmd);
}
'@
$procs = Get-CimInstance Win32_Process -Filter "Name='chrome.exe'" |
  Where-Object { $_.CommandLine -like "*$Match*" -and $_.CommandLine -notlike "--type=*" } |
  Select-Object -ExpandProperty ProcessId
if (-not $procs) { Write-Output "no dedicated chrome browser process"; exit 1 }
$found = $false
foreach ($pid_ in $procs) {
  $p = Get-Process -Id $pid_ -ErrorAction SilentlyContinue
  if ($p -and $p.MainWindowHandle -ne 0) {
    [Wn]::ShowWindow($p.MainWindowHandle, 9) | Out-Null
    [Wn]::SetForegroundWindow($p.MainWindowHandle) | Out-Null
    Write-Output "foregrounded dedicated chrome pid=$pid_ title='$($p.MainWindowTitle)'"
    $found = $true
    break
  }
}
if (-not $found) {
  Write-Output ("dedicated browser procs: " + ($procs -join ",")) 
  foreach ($pid_ in $procs) {
    $p = Get-Process -Id $pid_ -ErrorAction SilentlyContinue
    if ($p) { Write-Output "pid=$pid_ hwnd=$($p.MainWindowHandle) title='$($p.MainWindowTitle)'" }
  }
}
