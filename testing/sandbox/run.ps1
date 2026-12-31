# Tries the installer in Windows Sandbox, which forgets everything when it is closed:
# `powershell -NoProfile -File testing/sandbox/run.ps1 -before 0.2.3`. This PC is not touched.
# `-only mended` runs the trials with that word in their name.
param([string]$before = '0.2.3', [string]$only = '', [int]$longestSeconds = 420)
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
Copy-Item "$PSScriptRoot\*.mjs", "$project\languages\setup\en.json" $given
$node = Split-Path (Get-Command node).Source
$words = "C:\Given C:\Results $version $before $only"
$trial = "C:\Node\node.exe C:\Given\insideSandbox.mjs $words > C:\Results\output.txt 2>&1"
# It shuts itself down: one that is ended from outside goes on in the background.
$command = "cmd /c $trial & shutdown /s /t 0"
function Get-SharedFolder([string]$from, [string]$to, [string]$isReadOnly) {
    "<MappedFolder><HostFolder>$from</HostFolder><SandboxFolder>$to</SandboxFolder>" +
    "<ReadOnly>$isReadOnly</ReadOnly></MappedFolder>"
}
$configuration = @"
<Configuration>
  <VGpu>Disable</VGpu>
  <Networking>Disable</Networking>
  <AudioInput>Disable</AudioInput>
  <MappedFolders>
    $(Get-SharedFolder $given 'C:\Given' 'true')
    $(Get-SharedFolder $node 'C:\Node' 'true')
    $(Get-SharedFolder $results 'C:\Results' 'false')
  </MappedFolders>
  <LogonCommand><Command>$([Security.SecurityElement]::Escape($command))</Command></LogonCommand>
</Configuration>
"@
$file = "$place\longtake.wsb"
[IO.File]::WriteAllText($file, $configuration)
$began = Get-Date
Start-Process "$([Environment]::SystemDirectory)\WindowsSandbox.exe" "`"$file`"" -WindowStyle Minimized
while (((Get-Date) - $began).TotalSeconds -lt $longestSeconds) {
    Start-Sleep 2
    $told = Get-Content "$results\result.txt" -ErrorAction SilentlyContinue
    if ($told -match '^end,') { break }
}
"after $([int]((Get-Date) - $began).TotalSeconds) seconds, in $results"
$told
Get-Content "$results\output.txt" -ErrorAction SilentlyContinue
