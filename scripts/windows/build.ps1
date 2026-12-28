# Run from a normal PowerShell session with Flutter, Node, npm and Rust on PATH.
param([Parameter(Mandatory)][string]$ElectronDirectory)
$ErrorActionPreference = 'Stop'
$ElectronDirectory = (Resolve-Path -LiteralPath $ElectronDirectory).Path
Set-Location "$PSScriptRoot/../../apps/windows"
function Invoke-BuildStep {
    param([string]$Command, [string[]]$Arguments)
    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Command failed with exit code $LASTEXITCODE" }
}
if (!(Test-Path -LiteralPath (Join-Path $ElectronDirectory 'electron.exe'))) {
    throw 'Pass an extracted Electron Windows x64 release folder.'
}
if (Test-Path -LiteralPath 'dist') { throw 'Use a fresh checkout or move windows/dist out of the way.' }
Invoke-BuildStep python @("$PSScriptRoot/prepare.py")
foreach ($project in @('gpui','slint')) {
    Invoke-BuildStep cargo @('build','--locked','--release','--manifest-path',"$project/Cargo.toml")
}
$runner = 'build/benchflutter'
Invoke-BuildStep flutter.bat @('create','--platforms=windows','--no-pub',$runner)
$main = "$runner/windows/runner/main.cpp"
$position = @'
  wchar_t x[32] = {};
  if (GetEnvironmentVariableW(L"BENCH_X", x, 32)) {
    origin.x = static_cast<unsigned int>(_wtoi(x));
    origin.y = 166;
  }
'@
$source = Get-Content -Raw -LiteralPath $main
if (!$source.Contains('Win32Window::Point origin(10, 10);')) { throw 'Unexpected Flutter runner' }
Set-Content -LiteralPath $main -Value $source.Replace('Win32Window::Point origin(10, 10);', "Win32Window::Point origin(10, 10);`n$position") -Encoding ascii
Copy-Item -LiteralPath 'flutter/pubspec.yaml', 'flutter/pubspec.lock' -Destination $runner -Force
Copy-Item -Path 'flutter/lib/*.dart' -Destination "$runner/lib" -Force
Copy-Item -LiteralPath 'flutter/photos' -Destination $runner -Recurse -Force
Push-Location $runner
try { Invoke-BuildStep flutter.bat @('build','windows','--release') }
finally { Pop-Location }
Invoke-BuildStep python @("$PSScriptRoot/stage.py",$ElectronDirectory,$runner)
