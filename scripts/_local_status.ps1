$root = 'C:\Users\sagni\OneDrive\Desktop\project\nityacloud tech final web with 2 features'
$out  = 'C:\Users\sagni\OneDrive\Desktop\project\nityacloud tech final web with 2 features\logs\_local_status.txt'

$lines = New-Object System.Collections.Generic.List[string]
$lines.Add("ROOT=$root")
$lines.Add("BACKEND_VENV_PY=" + (Test-Path (Join-Path $root 'backend\venv\Scripts\python.exe')))
$lines.Add("BACKEND_VENV_UVICORN=" + (Test-Path (Join-Path $root 'backend\venv\Scripts\uvicorn.exe')))
$lines.Add("BACKEND_DOTENV=" + (Test-Path (Join-Path $root 'backend\.env')))
$lines.Add("BACKEND_DOTENV_EXAMPLE=" + (Test-Path (Join-Path $root 'backend\.env.example')))
$lines.Add("FRONTEND_NODE_MODULES=" + (Test-Path (Join-Path $root 'nitya-cloud-tech\node_modules')))
$lines.Add("FRONTEND_ENVLOCAL=" + (Test-Path (Join-Path $root 'nitya-cloud-tech\.env.local')))
$lines.Add("FRONTEND_ENV_EXAMPLE=" + (Test-Path (Join-Path $root 'nitya-cloud-tech\.env.example')))
$lines.Add("BACKEND_LOCAL_DB=" + (Test-Path (Join-Path $root 'backend\nitya_dev.db')))

try { $lines.Add("PYTHON_VERSION=" + (& (Join-Path $root 'backend\venv\Scripts\python.exe') --version 2>&1)) } catch { $lines.Add("PYTHON_VERSION=ERR " + $_.Exception.Message) }
try { $lines.Add("NODE_VERSION=" + (& node --version 2>&1)) } catch { $lines.Add("NODE_VERSION=ERR " + $_.Exception.Message) }
try { $lines.Add("NPM_VERSION=" + (& npm --version 2>&1)) } catch { $lines.Add("NPM_VERSION=ERR " + $_.Exception.Message) }

$lines.Add("--- db files ---")
Get-ChildItem -LiteralPath (Join-Path $root 'backend') -Filter '*.db' -ErrorAction SilentlyContinue | ForEach-Object { $lines.Add($_.Name + ' ' + $_.Length) }

$lines.Add("--- listening ports ---")
$ports = @(3000, 8000)
foreach ($p in $ports) {
  $conn = Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue
  $lines.Add("PORT_$p=" + [bool]$conn)
}

$lines -join "`n" | Out-File -FilePath $out -Encoding utf8
