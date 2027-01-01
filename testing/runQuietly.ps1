# Opens the built program behind every other window with a folder of its own, takes pictures of it and closes it.
# The page is asked through the debugging port of its web view, so the pointer and the keyboard stay free.
param([string[]]$films = @(), [string]$steps = '', [string]$folder = 'data', [string]$build = 'debug', [string]$installed = '',
    [int]$width = 1280, [int]$height = 760, [double]$sharpness = 1)
. (Join-Path $PSScriptRoot "windowCapture.ps1")
# A second start is handed to the one that runs, and that one is the person's own.
if (Get-Process longtake -ErrorAction SilentlyContinue) { throw 'Longtake is open already: somebody uses it.' }
$project = Split-Path $PSScriptRoot
$work = Join-Path $PSScriptRoot 'work'
$env:LONGTAKE_DATA_FOLDER = Join-Path $work $folder
$env:LONGTAKE_STARTS_QUIETLY = '1'
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=18211 --disable-features=CalculateNativeWinOcclusion'
if ($sharpness -ne 1) { $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS += " --force-device-scale-factor=$sharpness" }
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $work 'web-view'
# Whose window is in front: a test that shows up here as longtake or mpv has taken the focus.
Add-Type -Namespace Longtake -Name Front -MemberDefinition @'
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
'@
function Get-FrontProgram {
    $identifier = 0
    [void][Longtake.Front]::GetWindowThreadProcessId([WindowShot]::GetForegroundWindow(), [ref]$identifier)
    $front = Get-Process -Id $identifier -ErrorAction SilentlyContinue
    # Another player of the same name may be the person's own: only a younger one is of this test.
    $isOurs = $front.ProcessName -in 'longtake', 'mpv' -and $front.StartTime -gt $began
    if ($isOurs) { "$($front.ProcessName) OF THIS TEST" } else { $front.ProcessName }
}
$began = Get-Date
$before = Get-FrontProgram
$arguments = @('--ao=null') + ($films | ForEach-Object { "`"$_`"" })
# `-installed` names the folder of a copy that was put in, instead of one that was built here.
$executable = if ($installed) { Join-Path $installed 'longtake.exe' } else { Join-Path $project "src-tauri\target\$build\longtake.exe" }
$program = Start-AppWindow $executable $arguments $width $height
try {
    $opened = Get-FrontProgram
    if ($steps) { node (Join-Path $PSScriptRoot $steps) $script:handle }
    "in front: $before before, $opened once open, $(Get-FrontProgram) at the end"
} finally {
    Close-AppWindow $program
    Start-Sleep 3
    "left behind: $(@(Get-Process longtake -ErrorAction SilentlyContinue).Count) longtake, $(@(Get-CimInstance Win32_Process -Filter "Name='mpv.exe'" | Where-Object CommandLine -match 'longtake|--vf=lavfi').Count) mpv"
}
