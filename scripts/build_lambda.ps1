# Build a Lambda-compatible zip for Python 3.12 on manylinux.
# Run from the repo root: .\scripts\build_lambda.ps1
$ErrorActionPreference = "Stop"

$BackendDir = Resolve-Path "$PSScriptRoot\..\backend"
$BuildDir   = Resolve-Path "$PSScriptRoot\.." | Join-Path -ChildPath "build"

Write-Host "==> Cleaning build dir"
if (Test-Path $BuildDir) { Remove-Item $BuildDir -Recurse -Force }
New-Item -ItemType Directory -Path $BuildDir | Out-Null

Write-Host "==> Installing dependencies (manylinux wheels)"
pip install `
  --target $BuildDir `
  --platform manylinux2014_x86_64 `
  --only-binary ":all:" `
  --python-version 3.12 `
  --implementation cp `
  -r "$BackendDir\requirements.txt"

Write-Host "==> Copying source"
Copy-Item "$BackendDir\*.py" $BuildDir
foreach ($pkg in @("allocation","auth","db","deliveries","donations","geo","ngos","weather")) {
    Copy-Item "$BackendDir\$pkg" $BuildDir -Recurse
}

Write-Host "==> Zipping"
$ZipPath = Join-Path (Split-Path $BuildDir) "build\warm-share-backend.zip"
Compress-Archive -Path "$BuildDir\*" -DestinationPath $ZipPath -Force

Write-Host "==> Done: build\warm-share-backend.zip"
