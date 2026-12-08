$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

$pyCmd = if (Test-Path ".venv\Scripts\python.exe") { ".\.venv\Scripts\python.exe" } else { "python" }
& $pyCmd "start_workbench.py" @args
