param([long]$handle, [string]$file)
. (Join-Path $PSScriptRoot "windowCapture.ps1")
Save-Window ([IntPtr]$handle) $file
