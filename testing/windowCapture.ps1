# Drive and capture a Windows desktop app (WinUI 3, WPF, WinForms, Win32) without touching the
# user's mouse, keyboard or focus. Windows are placed at the bottom of the z-order without
# activation, controls are worked through UI Automation patterns, and captures come from
# PrintWindow(PW_RENDERFULLCONTENT), which draws a window even when others cover it.
#
# Dot-source it, then use the functions:
#   . (Join-Path $PSScriptRoot "windowCapture.ps1")
#   $process = Start-AppWindow 'C:\path\App.exe' @('--demo') 1360 860
#   $handle  = $script:handle
#   $window  = Get-WindowElement $handle
#   Show-ElementTree $window 4                    # read-only: what can be found and invoked
#   [void](Click-Element $handle $window 'id' 'AddButton')
#   Save-Window $handle 'C:\temp\shots\01.png'
#   Close-AppWindow $process                      # always close what you opened
#
# Never add SendInput, mouse_event, keybd_event, SetCursorPos or SetForegroundWindow here.
# Never invoke controls that open pop-up menus, flyouts or combo box drop-downs: those
# activate the window and take focus from the user.

Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes, System.Drawing
if (-not ('WindowShot' -as [type])) {
    Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class WindowShot {
    [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] public static extern bool SetWindowPos(
        IntPtr window, IntPtr after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out Rect rect);
    [DllImport("user32.dll")] public static extern bool PrintWindow(
        IntPtr window, IntPtr deviceContext, uint flags);
    [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
    [DllImport("dwmapi.dll")] public static extern int DwmGetWindowAttribute(
        IntPtr window, int attribute, out Rect rect, int size);
}
'@
}
# Physical pixels everywhere, so window rectangles, UIA rectangles and bitmaps agree.
[void][WindowShot]::SetProcessDPIAware()

$script:BottomOfZOrder = [IntPtr]1          # HWND_BOTTOM
$script:PlaceQuietly = 0x0050               # SWP_NOACTIVATE | SWP_SHOWWINDOW
$script:RenderFullContent = 2               # PW_RENDERFULLCONTENT (DirectComposition, WinUI)
$script:ExtendedFrameBounds = 9             # DWMWA_EXTENDED_FRAME_BOUNDS

# The visible window, without the invisible resize border.
function Get-WindowBounds([IntPtr]$handle) {
    $rect = New-Object WindowShot+Rect
    [void][WindowShot]::DwmGetWindowAttribute($handle, $script:ExtendedFrameBounds, [ref]$rect, 16)
    return $rect
}

# Starts the app and puts its main window at a fixed place and size, behind every other
# window, without activating it. Starting a process can still hand the new window the
# foreground for a moment (Windows lets the foreground process pass it on); give the app a
# test flag that skips Activate()/SetForegroundWindow, or warn the user once.
function Start-AppWindow(
    [string]$executable, [string[]]$arguments = @(), [int]$width = 1360, [int]$height = 860,
    [int]$left = 200, [int]$top = 100, [int]$timeoutSeconds = 15) {
    $start = @{ FilePath = $executable; PassThru = $true }
    if ($arguments.Count -gt 0) { $start.ArgumentList = $arguments }
    $process = Start-Process @start
    $script:handle = $null
    $deadline = (Get-Date).AddSeconds($timeoutSeconds)
    # By its title: Windows may call a helper window without one the main window.
    while (-not $script:handle -and (Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 100
        $script:handle = Find-AppWindow $process.Id
    }
    if (-not $script:handle) {
        Stop-Process -Id $process.Id -ErrorAction SilentlyContinue
        throw "No main window from $executable within $timeoutSeconds s."
    }
    Move-WindowBehind $script:handle $left $top $width $height
    Start-Sleep -Seconds 2
    return $process
}

function Find-AppWindow([int]$process) {
    $condition = New-Object System.Windows.Automation.AndCondition(
        (New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ProcessIdProperty, $process)),
        (New-Object System.Windows.Automation.PropertyCondition(
            [System.Windows.Automation.AutomationElement]::ClassNameProperty, 'Tauri Window')))
    $window = [System.Windows.Automation.AutomationElement]::RootElement.FindFirst(
        [System.Windows.Automation.TreeScope]::Children, $condition)
    if ($window) { [IntPtr]$window.Current.NativeWindowHandle }
}

# Places an existing window (for example one the app opened later) behind the others.
function Move-WindowBehind([IntPtr]$handle, [int]$left, [int]$top, [int]$width, [int]$height) {
    [void][WindowShot]::SetWindowPos($handle, $script:BottomOfZOrder, $left, $top, $width,
        $height, $script:PlaceQuietly)
    Start-Sleep -Milliseconds 500
}

function Get-WindowElement([IntPtr]$handle) {
    return [System.Windows.Automation.AutomationElement]::FromHandle($handle)
}

# Read-only dump of the UIA tree: control type, name, automation id and supported patterns.
# Use it to pick selectors before writing a capture script.
function Show-ElementTree($element, [int]$depth = 3, [int]$level = 0) {
    $walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
    $current = $element.Current
    $patterns = ($element.GetSupportedPatterns() | ForEach-Object {
        $_.ProgrammaticName -replace 'PatternIdentifiers.Pattern', '' }) -join ','
    Write-Host ("{0}{1} name='{2}' id='{3}' [{4}]" -f ('  ' * $level),
        $current.ControlType.ProgrammaticName.Replace('ControlType.', ''), $current.Name,
        $current.AutomationId, $patterns)
    if ($level -ge $depth) { return }
    $child = $walker.GetFirstChild($element)
    while ($null -ne $child) {
        Show-ElementTree $child $depth ($level + 1)
        $child = $walker.GetNextSibling($child)
    }
}

# Finds a descendant by automation id ('id') or name ('name'), retrying while the UI loads.
function Find-Element($window, [string]$by, [string]$value, [int]$attempts = 30) {
    $property = if ($by -eq 'id') {
        [System.Windows.Automation.AutomationElement]::AutomationIdProperty
    } else {
        [System.Windows.Automation.AutomationElement]::NameProperty
    }
    $condition = New-Object System.Windows.Automation.PropertyCondition($property, $value)
    for ($attempt = 0; $attempt -lt $attempts; $attempt++) {
        $found = $window.FindFirst([System.Windows.Automation.TreeScope]::Descendants, $condition)
        if ($null -ne $found) { return $found }
        Start-Sleep -Milliseconds 200
    }
    throw "Could not find $by '$value'"
}

# Acts on a control the way a click would, through the first pattern it has: Invoke for
# buttons and cards, SelectionItem for tabs, segments and list items, Toggle for switches and
# check boxes. ExpandCollapse is left out on purpose: expanding a combo box, menu or flyout
# opens a pop-up window that activates and takes focus.
function Invoke-Element($element) {
    $patterns = [System.Windows.Automation.InvokePattern]::Pattern,
        [System.Windows.Automation.SelectionItemPattern]::Pattern,
        [System.Windows.Automation.TogglePattern]::Pattern
    foreach ($pattern in $patterns) {
        $found = $null
        if (-not $element.TryGetCurrentPattern($pattern, [ref]$found)) { continue }
        switch ($pattern.ProgrammaticName) {
            'InvokePatternIdentifiers.Pattern' { $found.Invoke() }
            'SelectionItemPatternIdentifiers.Pattern' { $found.Select() }
            'TogglePatternIdentifiers.Pattern' { $found.Toggle() }
        }
        return
    }
    throw "No safe way to activate '$($element.Current.Name)'"
}

# Types into a text box without the keyboard (ValuePattern.SetValue).
function Set-ElementValue($element, [string]$text) {
    $found = $null
    if (-not $element.TryGetCurrentPattern(
            [System.Windows.Automation.ValuePattern]::Pattern, [ref]$found)) {
        throw "'$($element.Current.Name)' has no ValuePattern"
    }
    $found.SetValue($text)
}

# Scrolls a list item into view inside its list (no mouse wheel).
function Show-ElementInView($element) {
    $found = $null
    if ($element.TryGetCurrentPattern(
            [System.Windows.Automation.ScrollItemPattern]::Pattern, [ref]$found)) {
        $found.ScrollIntoView()
        Start-Sleep -Milliseconds 300
    }
}

# Finds and activates a control, then returns where its middle is as a share of the window's
# width and height, so a composed image can draw a pointer at that spot.
function Click-Element([IntPtr]$handle, $window, [string]$by, [string]$value,
    [int]$settleMilliseconds = 900) {
    $bounds = Get-WindowBounds $handle
    $element = Find-Element $window $by $value
    $area = $element.Current.BoundingRectangle
    Invoke-Element $element
    Start-Sleep -Milliseconds $settleMilliseconds
    return [pscustomobject]@{
        x = [Math]::Round(($area.X + $area.Width / 2 - $bounds.Left) /
            ($bounds.Right - $bounds.Left), 4)
        y = [Math]::Round(($area.Y + $area.Height / 2 - $bounds.Top) /
            ($bounds.Bottom - $bounds.Top), 4)
    }
}

# Saves the window as PNG from wherever it is in the z-order. Composition animations do not
# advance for a covered window, so capture settled states (or run the app with animations
# off); the wait below lets layout and images finish.
function Save-Window([IntPtr]$handle, [string]$path, [int]$settleMilliseconds = 800,
    [switch]$KeepBorder) {
    Start-Sleep -Milliseconds $settleMilliseconds
    $folder = Split-Path $path -Parent
    if ($folder) { New-Item -ItemType Directory -Force $folder | Out-Null }
    $windowRect = New-Object WindowShot+Rect
    [void][WindowShot]::GetWindowRect($handle, [ref]$windowRect)
    $visible = Get-WindowBounds $handle
    $whole = New-Object System.Drawing.Bitmap `
        ($windowRect.Right - $windowRect.Left), ($windowRect.Bottom - $windowRect.Top)
    $graphics = [System.Drawing.Graphics]::FromImage($whole)
    $deviceContext = $graphics.GetHdc()
    $drawn = [WindowShot]::PrintWindow($handle, $deviceContext, $script:RenderFullContent)
    $graphics.ReleaseHdc($deviceContext)
    $graphics.Dispose()
    if (-not $drawn) { $whole.Dispose(); throw "PrintWindow failed for $path" }

    # Keep the visible window only: drop the invisible resize border and, unless asked, the
    # 1 px window border, which shows as a light line on a dark page.
    $inset = if ($KeepBorder) { 0 } else { 1 }
    $crop = New-Object System.Drawing.Rectangle `
        ($visible.Left - $windowRect.Left + $inset), ($visible.Top - $windowRect.Top + $inset),
        ($visible.Right - $visible.Left - 2 * $inset), ($visible.Bottom - $visible.Top - 2 * $inset)
    $capture = $whole.Clone($crop, $whole.PixelFormat)
    $capture.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $capture.Dispose(); $whole.Dispose()
    Write-Host "Saved $path"
}

# Closes a window the script opened: WindowPattern.Close (no activation), then the process.
function Close-AppWindow($process, [int]$graceSeconds = 3) {
    try {
        $window = Get-WindowElement $script:handle
        $found = $null
        if ($window.TryGetCurrentPattern(
                [System.Windows.Automation.WindowPattern]::Pattern, [ref]$found)) {
            $found.Close()
        }
    }
    catch { }
    if (-not $process.WaitForExit($graceSeconds * 1000)) {
        Stop-Process -Id $process.Id -Force -ErrorAction SilentlyContinue
    }
}

# The user's foreground window. Compare before and after a step to prove the script did not
# take focus (read-only; never set it back with SetForegroundWindow).
function Get-ForegroundHandle { return [WindowShot]::GetForegroundWindow() }
