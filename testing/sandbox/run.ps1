# Tries the installer in Windows Sandbox, which forgets everything when it is closed:
# `powershell -NoProfile -File testing/sandbox/run.ps1 -before 0.2.3`. This PC is not touched.
# `-only mended` runs the trials with that word in their name. `-withEngine` tries mpv instead: it
# needs the network and, in `testing/work/winget`, the newest release of microsoft/winget-cli with its
# dependencies unpacked into `dependencies`. `-withUpdate` lets the older version renew itself from
# the public releases, so the newest of them has to be the version of this project. `-withEdges` looks
# at the edges of the whole screen, with the program of `cargo build --features tauri/custom-protocol`.
# `-withWinget` lets winget put in what `development/writeWinget.mjs` wrote to `testing/work/winget-entry`.
# `-withPhone` tries a browser as the phone, with the program of that same build, the mpv of this PC,
# the page of `npm run website` and a python with cv2, which reads the code that the program draws.
# `-withStore` tries the package of `development/packStore.mjs` with the mpv of this PC.
param([string]$before = '0.2.3', [string]$only = '', [switch]$withEngine, [switch]$withUpdate,
    [switch]$withEdges, [switch]$withStore, [switch]$withWinget, [switch]$withPhone,
    [int]$longestSeconds = 420)
$project = Split-Path (Split-Path $PSScriptRoot)
$version = (Get-Content "$project\package.json" -Raw | ConvertFrom-Json).version
# A folder of its own for each run: a sandbox that hangs would keep the files of the last one.
$place = "$project\testing\work\sandbox\$(Get-Date -Format 'MMdd-HHmmss')"
$given, $results = "$place\given", "$place\results"
if (Get-Process WindowsSandboxRemoteSession -ErrorAction SilentlyContinue) {
    throw 'A sandbox is open already, and it may be somebody else''s.'
}
New-Item -ItemType Directory -Force $given, $results | Out-Null
$old = "release-$($before -replace '\.', '')"
Copy-Item "$project\src-tauri\target\release\bundle\nsis\Longtake_${version}_x64-setup.exe" $given
Copy-Item "$project\testing\work\$old\Longtake_${before}_x64-setup.exe" $given
Copy-Item "$PSScriptRoot\*.mjs", "$project\languages\setup\en.json", "$project\config\engine.json" $given
$node = Split-Path (Get-Command node).Source
$words = "C:\Given C:\Results $version $before $only"
$trial = "C:\Node\node.exe C:\Given\insideSandbox.mjs $words > C:\Results\output.txt 2>&1"
$command = "cmd /c $trial"
function Get-SharedFolder([string]$from, [string]$to, [string]$isReadOnly) {
    "<MappedFolder><HostFolder>$from</HostFolder><SandboxFolder>$to</SandboxFolder>" +
    "<ReadOnly>$isReadOnly</ReadOnly></MappedFolder>"
}
$network, $shared = 'Disable', ''
if ($withUpdate) {
    $network = 'Enable'
    Copy-Item "$project\languages\en.json" "$given\program.json"
}
if ($withEdges) {
    Copy-Item "$project\src-tauri\target\debug\longtake.exe" $given
    Copy-Item "$project\languages\en.json" "$given\program.words.json"
}
if ($withPhone) {
    # Its door opens in the network of the sandbox, which nobody else is in.
    $network = 'Enable'
    Copy-Item "$project\src-tauri\target\debug\longtake.exe", "$env:ProgramFiles\MPV Player\mpv.exe" $given
    Copy-Item "$project\languages\en.json" "$given\program.words.json"
    Copy-Item "$project\testing\work\films\Show - 01.mkv" "$given\film.mkv"
    Copy-Item "$project\website\output\remote" "$given\remote" -Recurse
    Copy-Item "$project\website\headers.txt" $given
}
if ($withStore) {
    Copy-Item "$project\src-tauri\target\store\content" "$given\store" -Recurse
    Copy-Item "$project\src-tauri\target\store\store.json", "$env:ProgramFiles\MPV Player\mpv.exe" $given
    Copy-Item "$project\testing\work\films\Show - 01.mkv" "$given\film.mkv"
}
if ($withWinget) {
    $withEngine = $true
    Copy-Item "$project\testing\work\winget-entry\$version" "$given\winget-entry" -Recurse
}
if ($withEngine) {
    $network, $shared = 'Enable', (Get-SharedFolder "$project\testing\work\winget" 'C:\Winget' 'true')
}
$configuration = @"
<Configuration>
  <VGpu>Disable</VGpu>
  <Networking>$network</Networking>
  <AudioInput>Disable</AudioInput>
  <MappedFolders>
    $(Get-SharedFolder $given 'C:\Given' 'true')
    $(Get-SharedFolder $node 'C:\Node' 'true')
    $(Get-SharedFolder $results 'C:\Results' 'false')
    $shared
  </MappedFolders>
  <LogonCommand><Command>$([Security.SecurityElement]::Escape($command))</Command></LogonCommand>
</Configuration>
"@
# Only somebody who looks at it signs in there, so its window has to be: small, and never in front.
Add-Type -Namespace Longtake -Name Viewer -MemberDefinition @'
[DllImport("user32.dll")] public static extern bool ShowWindowAsync(IntPtr window, int how);
'@
$minimizedInBackground = 7
function Get-Viewer { Get-Process WindowsSandboxRemoteSession -ErrorAction SilentlyContinue }
$began = Get-Date
$machine = ((wsb start --raw -c ($configuration -replace '\r?\n\s*', '')) -join '' | ConvertFrom-Json).Id
Start-Process wsb -ArgumentList 'connect', '--id', $machine -WindowStyle Hidden
while (((Get-Date) - $began).TotalSeconds -lt 30) {
    $window = (Get-Viewer).MainWindowHandle
    if ($window) { [void][Longtake.Viewer]::ShowWindowAsync($window, $minimizedInBackground); break }
    Start-Sleep -Milliseconds 50
}
while (((Get-Date) - $began).TotalSeconds -lt $longestSeconds) {
    Start-Sleep 2
    if ((Test-Path "$results\code.json") -and -not (Test-Path "$given\address.txt")) {
        python "$PSScriptRoot\readCode.py" "$results\code.json" "$given\address.txt"
    }
    $told = Get-Content "$results\result.txt" -ErrorAction SilentlyContinue
    if ($told -match '^end,') { break }
}
"after $([int]((Get-Date) - $began).TotalSeconds) seconds, in $results"
$told
Get-Content "$results\output.txt" -ErrorAction SilentlyContinue
# First the window and then the machine: the other way round Windows shows an error to everybody.
Get-Viewer | ForEach-Object { [void]$_.CloseMainWindow() }
Start-Sleep 2
Get-Viewer | Stop-Process -Force
wsb stop --id $machine
