# What Windows knows of the films that play, and a press on the media keys of one of them. The press
# goes to the named title only, never to whatever else plays on this PC.
param([string]$title = '', [string]$press = '')
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$wait = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Await($operation, $type) { $task = $wait.MakeGenericMethod($type).Invoke($null, @($operation)); [void]$task.Wait(4000); $task.Result }
[void][Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager, Windows.Media.Control, ContentType = WindowsRuntime]
$manager = Await ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager]::RequestAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager])
$found = foreach ($session in $manager.GetSessions()) {
    $facts = Await ($session.TryGetMediaPropertiesAsync()) ([Windows.Media.Control.GlobalSystemMediaTransportControlsSessionMediaProperties])
    if ($title -and $facts.Title -ne $title) { continue }
    if ($press -eq 'pause') { [void](Await ($session.TryPauseAsync()) ([bool])) }
    if ($press -eq 'play') { [void](Await ($session.TryPlayAsync()) ([bool])) }
    if ($press -eq 'next') { [void](Await ($session.TrySkipNextAsync()) ([bool])) }
    @{ program = $session.SourceAppUserModelId; title = $facts.Title; state = "$($session.GetPlaybackInfo().PlaybackStatus)"; hasPicture = [bool]$facts.Thumbnail; end = $session.GetTimelineProperties().EndTime.TotalSeconds }
}
ConvertTo-Json @($found) -Compress
