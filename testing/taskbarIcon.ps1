# Gives the window of a test its icon in the taskbar, or draws the taskbar around that icon and counts
# the colours in which Windows shows how far something is. Nothing is pressed and no focus is taken.
param([long]$window, [ValidateSet('add', 'draw')][string]$wish, [string]$file = '')
Add-Type -AssemblyName System.Drawing, UIAutomationClient, UIAutomationTypes
Add-Type @'
using System;
using System.Runtime.InteropServices;
[ComImport, Guid("56FDF342-FD6D-11d0-958A-006097C9A090"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface ITaskbarList { void HrInit(); void AddTab(IntPtr window); void DeleteTab(IntPtr window); }
[ComImport, Guid("56FDF344-FD6D-11d0-958A-006097C9A090")] public class TaskbarList { }
public static class TestedWindow {
    [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
    public static void GiveIcon(IntPtr window) {
        var list = (ITaskbarList)new TaskbarList();
        list.HrInit();
        list.AddTab(window);
    }
}
'@
[void][TestedWindow]::SetProcessDPIAware()
if ($wish -eq 'add') {
    [TestedWindow]::GiveIcon([IntPtr]$window)
    return
}
$root = [Windows.Automation.AutomationElement]::RootElement
$named = { param($name, $value) New-Object Windows.Automation.PropertyCondition($name, $value) }
$element = [Windows.Automation.AutomationElement]
$bar = $root.FindFirst('Children', (& $named $element::ClassNameProperty 'Shell_TrayWnd'))
$buttons = $bar.FindAll('Descendants', (& $named $element::ControlTypeProperty ([Windows.Automation.ControlType]::Button)))
$ours = $buttons | Where-Object { $_.Current.Name -match '^Longtake' } | Select-Object -Last 1
if (-not $ours) { 'no icon in the taskbar'; return }
$place = $ours.Current.BoundingRectangle
$picture = New-Object Drawing.Bitmap ([int]$place.Width), ([int]$place.Height)
$graphics = [Drawing.Graphics]::FromImage($picture)
$graphics.CopyFromScreen([int]$place.X, [int]$place.Y, 0, 0, $picture.Size)
if ($file) { $picture.Save($file) }
$colours = @{}
foreach ($x in 0..($picture.Width - 1)) {
    foreach ($y in ([int]($picture.Height * 0.8))..($picture.Height - 1)) {
        $name = $picture.GetPixel($x, $y).Name
        $colours[$name] = 1 + $colours[$name]
    }
}
$most = $colours.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 5
"$($ours.Current.Name) $($picture.Width)x$($picture.Height) " + (($most | ForEach-Object { "$($_.Name):$($_.Value)" }) -join ' ')
