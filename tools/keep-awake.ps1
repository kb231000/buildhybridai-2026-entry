param([double]$Minutes = 720)
Add-Type -Namespace Win32 -Name Power -MemberDefinition '[DllImport("kernel32.dll")] public static extern uint SetThreadExecutionState(uint esFlags);'
$ES_CONTINUOUS = [uint32]2147483648
$ES_SYSTEM_REQUIRED = [uint32]1
$flags = $ES_CONTINUOUS -bor $ES_SYSTEM_REQUIRED
[void][Win32.Power]::SetThreadExecutionState($flags)
$state = [Win32.Power]::SetThreadExecutionState($flags)
$deadline = (Get-Date).AddMinutes($Minutes)
Write-Output ("keep-awake: state=0x{0:X} (expect 80000001) until {1}" -f $state, $deadline.ToString('s'))
while ((Get-Date) -lt $deadline) {
    [void][Win32.Power]::SetThreadExecutionState($flags)
    Start-Sleep -Seconds 30
}
[void][Win32.Power]::SetThreadExecutionState($ES_CONTINUOUS)
Write-Output 'keep-awake: released'
