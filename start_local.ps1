$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

if (-not (Test-Path ".env")) {
    Copy-Item ".env.example" ".env"
    Write-Host "[ZFilm] Created .env from .env.example. Please fill in your API keys before production use." -ForegroundColor Yellow
}

python "scripts\bootstrap_dev.py" @args
