# Dosyaları Defender'a tek tek taratır, sonra 1.2'yi kullanıcı gibi indirip kurar ve koruma geçmişine bakar.
$ErrorActionPreference = 'Continue'; $ProgressPreference = 'SilentlyContinue'
# GitHub makinesinde koruma kısılmıştır: ev bilgisayarındaki gibi (ve istenmeyen uygulama denetimi açık) yapılır.
Get-Service WinDefend | Format-Table Name, Status, StartType | Out-String
$t = Get-MpPreference
"Onceki dislamalar: $($t.ExclusionPath -join ', ')"
foreach ($y in $t.ExclusionPath) { Remove-MpPreference -ExclusionPath $y }
Set-MpPreference -DisableRealtimeMonitoring $false -DisableIOAVProtection $false -DisableBehaviorMonitoring $false -DisableArchiveScanning $false -DisableBlockAtFirstSeen $false -MAPSReporting Advanced -PUAProtection Enabled -CloudBlockLevel High
$mp = (Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1).FullName
if (-not $mp) { $mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" }
"Imza guncelleme:"; & $mp -SignatureUpdate; Start-Sleep 5; & $mp -SignatureUpdate | Out-Null
Get-MpComputerStatus | Format-List AMRunningMode, RealTimeProtectionEnabled, IoavProtectionEnabled, AntivirusSignatureVersion, AntivirusSignatureLastUpdated | Out-String
"Bulut baglantisi:"; & $mp -ValidateMapsConnection
$k = "$env:USERPROFILE\Downloads\dosely"; New-Item -ItemType Directory -Force $k | Out-Null
function Tara($yol) {
  if (-not (Test-Path $yol)) { "YOK    $yol"; return }
  $c = & $mp -Scan -ScanType 3 -File $yol -DisableRemediation 2>&1 | Out-String
  $ad = Split-Path $yol -Leaf
  if ($LASTEXITCODE -eq 0) { "TEMIZ  $ad" } else { "UYARI  $ad (kod $LASTEXITCODE)`n$c" }
}
$depo = 'https://raw.githubusercontent.com/MerwynAvalon/alarm-ve-not/main/'
foreach ($a in 'Dosely-Kurulum-1.1.exe', 'Dosely-Kurulum-1.2.exe', 'Dosely-Kurulum-1.2.zip') {
  try { Invoke-WebRequest "$depo$a" -OutFile "$k\$a" -UseBasicParsing } catch { "INDIRILEMEDI $a $_" }
  Set-Content "$k\$a" -Stream Zone.Identifier -Value "[ZoneTransfer]`r`nZoneId=3`r`nHostUrl=$depo$a" -ErrorAction SilentlyContinue
  Tara "$k\$a"
}
Get-ChildItem dosyalar -ErrorAction SilentlyContinue | ForEach-Object { Copy-Item $_.FullName $k; Tara "$k\$($_.Name)" }
"Kurulum (gercek zamanli koruma acikken):"
try { $p = Start-Process "$k\Dosely-Kurulum-1.2.exe" '--sessiz' -PassThru -Wait; "kod $($p.ExitCode)" } catch { "BASLAMADI $_" }
$prog = "$env:LOCALAPPDATA\Programs\Dosely"
Get-ChildItem $prog -Recurse -Include *.exe, *.dll -ErrorAction SilentlyContinue | ForEach-Object { Tara $_.FullName }
if (Test-Path "$prog\Dosely.exe") { Start-Process "$prog\Dosely.exe" '--arka' }
Start-Sleep 45
"Calisan Dosely: $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count)"
"Algilamalar:"
Get-MpThreatDetection | Format-List ThreatID, Resources, ProcessName, InitialDetectionTime | Out-String
Get-MpThreat | Format-List ThreatName, SeverityID, Resources | Out-String
"Defender olaylari:"
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1006,1007,1015,1116,1117,1121} -MaxEvents 10 -ErrorAction SilentlyContinue | ForEach-Object { $_.Message }
