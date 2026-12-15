# 标准 Gradle 构建入口：等价于在 Android Studio 里点 Build > Generate Signed Bundle / APK。
# 依赖：JDK 17、Android SDK Platform 35、Build-Tools 36.0.0。
# 首次构建会从 Google Maven 下载 AndroidX WebKit 和 AGP 依赖。

$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$root = Split-Path -Parent $here

if (-not $env:JAVA_HOME) {
    if (Test-Path 'F:\Software\jdk17') { $env:JAVA_HOME = 'F:\Software\jdk17' }
}
if (-not $env:ANDROID_HOME) {
    if (Test-Path 'F:\Software\android-sdk') { $env:ANDROID_HOME = 'F:\Software\android-sdk' }
}

Write-Host '==> Gradle assembleRelease' -ForegroundColor Cyan
& (Join-Path $here 'gradlew.bat') --no-daemon assembleRelease
if ($LASTEXITCODE -ne 0) { throw "Gradle 构建失败，退出码 $LASTEXITCODE" }

$apk = Join-Path $here 'app\build\outputs\apk\release\app-release.apk'
if (-not (Test-Path $apk)) { throw "没有找到产物：$apk" }

$out = Join-Path $root 'cell-cottage-notebook.apk'
Copy-Item $apk $out -Force
Write-Host ("==> 已输出：{0} ({1:N0} 字节)" -f $out, (Get-Item $out).Length) -ForegroundColor Green
