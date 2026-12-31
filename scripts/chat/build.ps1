# Builds the capture and the input part of the driver: build.ps1 <output folder>. Needs the MSVC build tools.
param([Parameter(Mandatory)][string]$Output)
$ErrorActionPreference = 'Stop'
$finder = "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe"
$tools = & $finder -latest -products * -property installationPath
New-Item -ItemType Directory -Force $Output | Out-Null
$sources = (Resolve-Path "$PSScriptRoot/../windows").Path
Push-Location $Output
try {
    foreach ($name in 'duplication', 'input') {
        cmd /c "`"$tools\VC\Auxiliary\Build\vcvars64.bat`" >nul && cl /nologo /std:c++20 /EHsc /O2 /LD `"$sources\$name.cpp`" d3d11.lib user32.lib "
        if ($LASTEXITCODE -ne 0) { throw "$name failed" }
    }
}
finally { Pop-Location }
