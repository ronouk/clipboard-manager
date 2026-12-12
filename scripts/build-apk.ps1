# Builds a release APK for Android via Capacitor.
#
# Usage: ./scripts/build-apk.ps1
#
# Produces releases/v<version>/clipboard-manager-v<version>.apk (signed).

$ErrorActionPreference = 'Stop'
$PSScriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot '..')

# --- Version from package.json ---
$pkg = Get-Content (Join-Path $RepoRoot 'package.json') | ConvertFrom-Json
$version = $pkg.version

# --- Toolchain assertions ---
if (-not $env:JAVA_HOME) {
    throw "JAVA_HOME is not set. Install a JDK (Java 17+), then run again."
}

# Android SDK lives at C:\Android\Sdk on this machine (not on PATH).
$env:ANDROID_HOME = 'C:\Android\Sdk'
$env:ANDROID_SDK_ROOT = 'C:\Android\Sdk'

if (-not (Test-Path $env:ANDROID_HOME)) {
    throw "Android SDK not found at $env:ANDROID_HOME. Install Android command-line tools."
}

# --- Keystore setup (shared across projects on this machine) ---
$keystoreDir = "C:\Android\Keystores"
$keystorePath = Join-Path $keystoreDir "clipboard.keystore"
$env:ANDROID_KEYSTORE_PATH = $keystorePath

# Generate keystore if missing (one-time setup)
if (-not (Test-Path $keystorePath)) {
    Write-Host "Generating Android keystore at $keystorePath ..." -ForegroundColor Cyan
    New-Item -ItemType Directory -Path $keystoreDir -Force | Out-Null
    $storePass = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
    $keyPass = -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 24 | ForEach-Object { [char]$_ })
    & keytool -genkeypair -alias clipboard -keyalg RSA -keysize 2048 `
        -validity 10950 -dname "cn=Clipboard Manager" `
        -keystore $keystorePath -storepass $storePass -keypass $keyPass
    Write-Host "Keystore created. Save these passwords securely:" -ForegroundColor Yellow
    Write-Host "  Store Password: $storePass" -ForegroundColor Yellow
    Write-Host "  Key Password:   $keyPass" -ForegroundColor Yellow
    Write-Host "These are now set as ANDROID_STORE_PASSWORD / ANDROID_KEY_PASSWORD for this session." -ForegroundColor Yellow
    $env:ANDROID_STORE_PASSWORD = $storePass
    $env:ANDROID_KEY_PASSWORD = $keyPass
} else {
    # Load existing passwords from user environment (set once in System/User env vars)
    if (-not $env:ANDROID_STORE_PASSWORD) {
        Write-Host "WARNING: ANDROID_STORE_PASSWORD not set; defaulting to clipboard123" -ForegroundColor Yellow
        $env:ANDROID_STORE_PASSWORD = "clipboard123"
    }
    if (-not $env:ANDROID_KEY_PASSWORD) {
        $env:ANDROID_KEY_PASSWORD = $env:ANDROID_STORE_PASSWORD
    }
}
$env:ANDROID_KEY_ALIAS = "clipboard"

# --- 1. Build web assets with a relative base so they load under file:// ---
Write-Host "Building web assets (BASE_PATH=./) ..." -ForegroundColor Cyan
$env:BASE_PATH = './'
$env:BUILD_TARGET = 'capacitor'
& npm run build
if ($LASTEXITCODE -ne 0) { throw 'vite build failed' }

# --- 2. Ensure Android platform exists, then sync web assets into it ---
if (-not (Test-Path (Join-Path $RepoRoot 'android'))) {
    Write-Host "Adding Capacitor Android platform ..." -ForegroundColor Cyan
    & npx cap add android
    if ($LASTEXITCODE -ne 0) { throw 'cap add android failed' }
}

Write-Host "Syncing web assets to Android ..." -ForegroundColor Cyan
& npx cap sync android
if ($LASTEXITCODE -ne 0) { throw 'cap sync android failed' }

# --- 2b. Tell Gradle where the Android SDK lives (local.properties) ---
$androidDir = Join-Path $RepoRoot 'android'
$localProperties = Join-Path $androidDir 'local.properties'
$sdkDir = $env:ANDROID_HOME -replace '\\', '/'
"sdk.dir=$sdkDir" | Out-File -FilePath $localProperties -Encoding utf8

# --- 3. Assemble release APK with Gradle ---
$gradlew = Join-Path $androidDir 'gradlew.bat'

if (-not (Test-Path $gradlew)) {
    throw "gradlew not found at $gradlew (cap add android should have created it)"
}

Write-Host "Assembling release APK ..." -ForegroundColor Cyan
Push-Location $androidDir
& "$gradlew" assembleRelease
$gradleExit = $LASTEXITCODE
Pop-Location
if ($gradleExit -ne 0) { throw 'gradle assembleRelease failed' }

# --- 4. Copy APK into versioned release folder ---
# Gradle signs the release APK in-place when signingConfig is set; output is app-release.apk.
$unsignedPath = Join-Path $androidDir 'app\build\outputs\apk\release\app-release-unsigned.apk'
$signedPath   = Join-Path $androidDir 'app\build\outputs\apk\release\app-release.apk'

if (Test-Path $signedPath) {
    $apkSrc = $signedPath
} elseif (Test-Path $unsignedPath) {
    $apkSrc = $unsignedPath
} else {
    throw "Expected release APK at $signedPath or $unsignedPath but neither was found"
}

$releaseDir = Join-Path $RepoRoot "releases\v$version"
New-Item -ItemType Directory -Path $releaseDir -Force | Out-Null
$apkDst = Join-Path $releaseDir ("clipboard-manager-v$version.apk")
Copy-Item -Path $apkSrc -Destination $apkDst -Force

Write-Host "APK written to $apkDst" -ForegroundColor Green
