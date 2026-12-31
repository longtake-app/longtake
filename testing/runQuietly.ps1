# Opens the built program behind every other window with a folder of its own, takes pictures of it and closes it.
# The page is asked through the debugging port of its web view, so the pointer and the keyboard stay free.
param([string[]]$films = @(), [string]$steps = '', [string]$folder = 'data', [string]$build = 'debug')
. (Join-Path $PSScriptRoot "windowCapture.ps1")
$project = Split-Path $PSScriptRoot
$work = Join-Path $PSScriptRoot 'work'
$env:REELIGHT_DATA_FOLDER = Join-Path $work $folder
$env:REELIGHT_STARTS_QUIETLY = '1'
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=18211'
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $work 'web-view'
# Whose window is in front: a test that shows up here as reelight or mpv has taken the focus.
Add-Type -Namespace Reelight -Name Front -MemberDefinition @'
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
'@
function Get-FrontProgram {
    $identifier = 0
    [void][Reelight.Front]::GetWindowThreadProcessId([WindowShot]::GetForegroundWindow(), [ref]$identifier)
    (Get-Process -Id $identifier -ErrorAction SilentlyContinue).ProcessName
}
$before = Get-FrontProgram
$arguments = @('--ao=null') + ($films | ForEach-Object { "`"$_`"" })
$program = Start-AppWindow (Join-Path $project "src-tauri\target\$build\reelight.exe") $arguments 1280 760
try {
    $opened = Get-FrontProgram
    if ($steps) { node (Join-Path $PSScriptRoot $steps) $program.MainWindowHandle }
    "in front: $before before, $opened once open, $(Get-FrontProgram) at the end"
} finally {
    Close-AppWindow $program
    Start-Sleep 3
    "left behind: $(@(Get-Process reelight -ErrorAction SilentlyContinue).Count) reelight, $(@(Get-CimInstance Win32_Process -Filter "Name='mpv.exe'" | Where-Object CommandLine -match 'reelight|--vf=lavfi').Count) mpv"
}
