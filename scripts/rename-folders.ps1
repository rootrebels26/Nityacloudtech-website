# Renames the application folders to the canonical layout.
# Run from the repository root AFTER closing VS Code / any dev server,
# because those processes hold a lock on the directories.
#
#   powershell -ExecutionPolicy Bypass -File scripts/rename-folders.ps1
#
# Git history, node_modules and virtualenvs all move with their folder.

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

$map = @(
    @{ From = "nitya-cloud-tech"; To = "frontend" },
    @{ From = "ai resume builder"; To = "ai-resume-builder" },
    @{ From = "AI-Interview-Coach-1.O"; To = "ai-interview-coach" }
)

foreach ($item in $map) {
    if (Test-Path -LiteralPath $item.From) {
        try {
            Rename-Item -LiteralPath $item.From -NewName $item.To -ErrorAction Stop
            Write-Host "renamed: $($item.From) -> $($item.To)" -ForegroundColor Green
        }
        catch {
            Write-Host "FAILED: $($item.From) (close VS Code / dev servers and retry)" -ForegroundColor Yellow
            Write-Host "        $($_.Exception.Message)"
        }
    }
    elseif (Test-Path -LiteralPath $item.To) {
        Write-Host "already renamed: $($item.To)" -ForegroundColor DarkGray
    }
    else {
        Write-Host "missing: $($item.From)" -ForegroundColor DarkGray
    }
}

Get-ChildItem -Directory | Select-Object Name | Format-Table -AutoSize
