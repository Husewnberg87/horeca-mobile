# Gets everything ready for a demo: wakes both free servers, boots the emulator, starts Expo and opens the app.
#   powershell -File scripts\demo-prep.ps1            (add -NoEmulator to only wake the servers)
param([switch]$NoEmulator)
$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
$emu = "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe"
$env:Path += ';C:\Program Files\nodejs'

$urls = @{
  'Backend' = 'https://horeca-backend-yr4k.onrender.com/actuator/health'
  'AI'      = 'https://horeca-ai-6m2y.onrender.com/health'
}

# 1. Wake the servers (a cold Java backend can take about 2 minutes).
$up = @{}
$start = Get-Date
while ($up.Count -lt $urls.Count -and ((Get-Date) - $start).TotalSeconds -lt 300) {
  foreach ($name in $urls.Keys) {
    if ($up[$name]) { continue }
    try {
      if ((Invoke-WebRequest $urls[$name] -TimeoutSec 8 -UseBasicParsing).StatusCode -eq 200) {
        $up[$name] = $true; Write-Host "$name is awake ($([int]((Get-Date) - $start).TotalSeconds)s)"
      }
    } catch { }
  }
  if ($up.Count -lt $urls.Count) { Start-Sleep 5 }
}
foreach ($name in $urls.Keys) { if (-not $up[$name]) { Write-Host "$name did NOT wake up within 5 minutes" -ForegroundColor Red } }
if ($NoEmulator) { return }

# 2. Emulator.
if (-not (& $adb devices | Select-String 'emulator-\d+\s+device')) {
  Start-Process $emu -ArgumentList '-avd', 'Medium_Phone_API_37.0'
  & $adb wait-for-device
  while (-not ((& $adb shell getprop sys.boot_completed) -match '1')) { Start-Sleep 3 }
}
& $adb reverse tcp:8081 tcp:8081 | Out-Null

# 3. Expo dev server, in its own window.
if (-not (Get-NetTCPConnection -LocalPort 8081 -State Listen -ErrorAction SilentlyContinue)) {
  $cmd = "`$env:Path += ';C:\Program Files\nodejs'; `$env:CI='1'; Set-Location '$root'; npx.cmd expo start --clear"
  Start-Process powershell -ArgumentList '-NoExit', '-Command', $cmd
  while (-not (Get-NetTCPConnection -LocalPort 8081 -State Listen -ErrorAction SilentlyContinue)) { Start-Sleep 2 }
}
# First bundle build takes a while; request it once so the app opens fast.
try { Invoke-WebRequest 'http://localhost:8081/node_modules/expo-router/entry.bundle?platform=android&dev=true' -UseBasicParsing -TimeoutSec 400 | Out-Null } catch { }

# 4. Open the app in Expo Go.
& $adb shell am start -a android.intent.action.VIEW -d 'exp://localhost:8081' host.exp.exponent | Out-Null
Write-Host 'Ready. Log in with the demo account (see demo-credentials.txt).'
