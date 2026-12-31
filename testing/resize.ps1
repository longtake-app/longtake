# Makes the window wider and narrower in small steps, as a hand does, and tells how long the film
# takes to follow each time. It neither takes the focus nor moves the pointer.
param([long]$handle)
Add-Type -Namespace Longtake -Name Place -MemberDefinition @'
public struct Rect { public int Left, Top, Right, Bottom; }
[DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
[DllImport("user32.dll")] public static extern bool GetClientRect(IntPtr window, out Rect rect);
[DllImport("user32.dll", CharSet=CharSet.Unicode)] public static extern IntPtr FindWindowEx(IntPtr parent, IntPtr after, string kind, string title);
'@
$window = [IntPtr]$handle
$film = [Longtake.Place]::FindWindowEx($window, [IntPtr]::Zero, 'mpv', [NullString]::Value)
if ($film -eq [IntPtr]::Zero) { throw 'there is no film in the window' }
$quietly = 0x0010 -bor 0x0004 -bor 0x0002  # without focus, without coming forward, in its place
$delays = foreach ($step in 0..59) {
    $width = 1280 + 10 * [Math]::Min($step, 59 - $step)
    $height = 760 + 4 * [Math]::Min($step, 59 - $step)
    $clock = [Diagnostics.Stopwatch]::StartNew()
    [void][Longtake.Place]::SetWindowPos($window, [IntPtr]::Zero, 0, 0, $width, $height, $quietly)
    $outer = New-Object Longtake.Place+Rect; $inner = New-Object Longtake.Place+Rect
    do {
        [void][Longtake.Place]::GetClientRect($window, [ref]$outer)
        [void][Longtake.Place]::GetClientRect($film, [ref]$inner)
        $follows = $outer.Right -eq $inner.Right -and $outer.Bottom -eq $inner.Bottom
        if (-not $follows) { Start-Sleep -Milliseconds 1 }
    } until ($follows -or $clock.ElapsedMilliseconds -gt 500)
    $clock.Elapsed.TotalMilliseconds
    Start-Sleep -Milliseconds 16
}
$sorted = $delays | Sort-Object
@{ middle = [Math]::Round($sorted[30], 1); worst = [Math]::Round($sorted[-1], 1) } | ConvertTo-Json -Compress
