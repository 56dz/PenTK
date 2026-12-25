# One-command build, push, install, and launch for PenDouyin on Youdao X6 Pro
param(
  [switch]$SkipBuild
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$adb = $env:DY_ADB
if (-not $adb) { $c = Get-Command adb -ErrorAction SilentlyContinue; if ($c) { $adb = $c.Source } }
if (-not $adb) { $cand = Join-Path $root '..\..\env\adb\adb.exe'; if (Test-Path $cand) { $adb = (Resolve-Path $cand).Path } }
if (-not $adb) { throw 'ADB not found: set DY_ADB or add adb to PATH' }

$node18 = $env:NODE18_EXE
if (-not $node18) { $cand = Join-Path $root '..\..\env\node18\node-v18.20.8-win-x64\node.exe'; if (Test-Path $cand) { $node18 = (Resolve-Path $cand).Path } }
if (-not $node18) { $node18 = 'node' }

$cli = $env:AIOT_VUE_CLI
if (-not $cli) { $cand = Join-Path $root '..\..\env\node_modules\aiot-vue-cli\src\cli.js'; if (Test-Path $cand) { $cli = (Resolve-Path $cand).Path } }
if (-not $cli) { throw 'aiot-vue-cli not found: set AIOT_VUE_CLI to cli.js path' }
$appid = '8002026122400001'
$desktop = '8080222437664451'

if (-not $SkipBuild) {
  Set-Location $root
  if (Test-Path '.falcon_') { Remove-Item -Recurse -Force '.falcon_' }
  & $node18 $cli -q -p
  if ($LASTEXITCODE -ne 0) { throw 'aiot-vue-cli build failed' }
  $pkg = Get-Content (Join-Path $root 'package.json') -Raw | ConvertFrom-Json
  $verTag = ($pkg.version -replace '\.', '_')
  Copy-Item -Force "$root\$appid.$verTag.amr" "$root\PenDouyin.amr"
}

$amr = Join-Path $root 'PenDouyin.amr'
& $adb push $amr /tmp/PenDouyin.amr
$ins = & $adb shell "miniapp_cli install /tmp/PenDouyin.amr"
Write-Host $ins
if ("$ins" -notmatch '"ret":\s*0') { throw "install failed: $ins" }

& $adb shell "hal-screen on >/dev/null 2>&1; hal-screen on >/dev/null 2>&1; hal-screen set 150 >/dev/null 2>&1"
& $adb shell "miniapp_cli start $desktop" | Out-Null
Start-Sleep -Seconds 2
& $adb shell "miniapp_cli start $appid index"
