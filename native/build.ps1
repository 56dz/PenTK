$ErrorActionPreference = 'Stop'
# Cross-compile native modules for Youdao X6 Pro (aarch64-linux-gnu.2.17) using uv + ziglang:
#   libjsapi_dyhttp.so  = dyhttp.c (libcurl async HTTP with response headers + binary body + QR PNG)
#   libjsapi_player2.so = player2 (in-process GStreamer/MPP/KMS video player, bumped URL limits)

$base = Split-Path -Parent $PSScriptRoot
$triple = 'aarch64-linux-gnu.2.17'
$stubDir = "$base\native\stubs-aarch64"
$gstStubDir = "$base\native\stubs-aarch64-gst"

$cache = Join-Path $env:TEMP 'pendouyin-zig-cache'
$env:ZIG_GLOBAL_CACHE_DIR = $cache
$env:ZIG_LOCAL_CACHE_DIR = $cache + '-local'

$common = @(
  'run', '--with', 'ziglang', 'python', '-m', 'ziglang',
  'cc', '-target', $triple, '-O2', '-g0', '-Wl,-s', '-fPIC', '-shared', '-fvisibility=hidden',
  '-I', "$base\native\iot-miniapp-sdk\include",
  '-DPENBILI_KMS_ONLY=1'
)

Write-Host "Building libjsapi_dyhttp.so..."
$hargs = $common + @(
  '-o', "$base\libs\libjsapi_dyhttp.so",
  "$base\native\csrc\dyhttp.c",
  "$stubDir\libquickjs.so",
  "$stubDir\libcurl.so.4",
  '-lpthread',
  '-Wl,-soname,libjsapi_dyhttp.so'
)
& uv @hargs
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Write-Host "Building libjsapi_player2.so..."
$p2src = @(
  "$base\native\csrc\jsapi_player2.c",
  "$base\native\csrc\core\log.c",
  "$base\native\csrc\core\clock.c",
  "$base\native\csrc\core\queue.c",
  "$base\native\csrc\session\session.c",
  "$base\native\csrc\session\cmd.c",
  "$base\native\csrc\video\kms_plane.c",
  "$base\native\csrc\video\dm_overlay.c",
  "$base\native\csrc\audio\audio_out.c",
  "$base\native\csrc\source\src_http.c"
)
$p2args = $common + @('-I', "$base\native\csrc") + $p2src + @(
  "$gstStubDir\libgstreamer-1.0.so.0",
  "$gstStubDir\libgobject-2.0.so.0",
  "$gstStubDir\libglib-2.0.so.0",
  "$stubDir\libquickjs.so",
  '-lpthread',
  '-Wl,-soname,libjsapi_player2.so',
  '-o', "$base\libs\libjsapi_player2.so"
)
& uv @p2args
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

foreach ($sub in @('arm64', 'arm64-y01_1', 'arm64-y01', 'arm64-y02_1', 'arm64-y02', 'arm64-y07_1', 'arm64-y07', 'y07')) {
  $dstDir = Join-Path "$base\libs" $sub
  New-Item -ItemType Directory -Force -Path $dstDir | Out-Null
  foreach ($so in @('libjsapi_dyhttp.so', 'libjsapi_player2.so')) {
    Copy-Item -Force (Join-Path "$base\libs" $so) (Join-Path $dstDir $so)
  }
}

Get-ChildItem "$base\libs\*.so" | Select-Object Name, Length
foreach ($so in @('libjsapi_dyhttp.so', 'libjsapi_player2.so')) {
  Write-Host "=== inspect_elf $so ==="
  uv run python "$base\tools\inspect_elf.py" "$base\libs\$so" --target aarch64 | Select-Object -Last 8
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
}
