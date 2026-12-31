# What the window looks like from the first moment on: when it can be seen, and in which colour.
param([string]$build = 'debug', [string]$folder = 'data-first')
. (Join-Path $PSScriptRoot 'windowCapture.ps1')
Add-Type -ReferencedAssemblies System.Drawing -Namespace Longtake -Name Look -MemberDefinition @'
[DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr window);
[DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr window, int name, out int value, int size);
[DllImport("user32.dll")] static extern bool PrintWindow(IntPtr window, IntPtr target, uint flags);
[DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr window, System.Text.StringBuilder text, int length);
[DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
delegate bool Visit(IntPtr window, IntPtr more);
[DllImport("user32.dll")] static extern bool EnumWindows(Visit visit, IntPtr more);
public static IntPtr Find(uint wanted) {
    IntPtr found = IntPtr.Zero;
    EnumWindows((window, more) => {
        uint process; GetWindowThreadProcessId(window, out process);
        var text = new System.Text.StringBuilder(64); GetWindowTextW(window, text, 64);
        if (process == wanted && text.ToString() == "Longtake") { found = window; return false; }
        return true;
    }, IntPtr.Zero);
    return found;
}
public static bool IsSeen(IntPtr window) {
    int cloaked = 0; DwmGetWindowAttribute(window, 14, out cloaked, 4);
    return IsWindowVisible(window) && cloaked == 0;
}
public static string Colour(IntPtr window) {
    using (var picture = new System.Drawing.Bitmap(300, 200))
    using (var canvas = System.Drawing.Graphics.FromImage(picture)) {
        var target = canvas.GetHdc(); PrintWindow(window, target, 2); canvas.ReleaseHdc(target);
        return System.Drawing.ColorTranslator.ToHtml(picture.GetPixel(150, 150));
    }
}
'@
$work = Join-Path $PSScriptRoot 'work'
$env:LONGTAKE_DATA_FOLDER = Join-Path $work $folder
$env:LONGTAKE_STARTS_QUIETLY = '1'
$env:WEBVIEW2_USER_DATA_FOLDER = Join-Path $work 'web-view'
$program = Start-Process (Join-Path (Split-Path $PSScriptRoot) "src-tauri\target\$build\longtake.exe") -PassThru
$clock = [Diagnostics.Stopwatch]::StartNew()
$window = [IntPtr]::Zero; $seenAt = $null; $last = ''; $wasWhite = $false
while ($clock.ElapsedMilliseconds -lt 3500) {
    if ($window -eq [IntPtr]::Zero) { $window = [Longtake.Look]::Find($program.Id) }
    elseif ([Longtake.Look]::IsSeen($window)) {
        if (-not $seenAt) { $seenAt = $clock.ElapsedMilliseconds; "seen after $seenAt ms" }
        $colour = [Longtake.Look]::Colour($window)
        if ($colour -ne $last) { "$($clock.ElapsedMilliseconds) ms: $colour"; $last = $colour }
        if ($colour -eq '#FFFFFF') { $wasWhite = $true }
    }
    Start-Sleep -Milliseconds 8
}
Close-AppWindow $program
if ($wasWhite) { throw 'the window was white before the page was there' }
if (-not $seenAt) { throw 'the window was never seen' }
'passed: the window begins in the colour of the theme'
