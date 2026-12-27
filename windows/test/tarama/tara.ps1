# Dosyaları Defender'a tek tek taratır, sonra eski güncelleyici gibi Temp'e indirip çalıştırır ve koruma geçmişine bakar.
$ErrorActionPreference = 'Continue'; $ProgressPreference = 'SilentlyContinue'
function Kos($prog, $arg, $sn) {
  $o = [IO.Path]::GetTempFileName()
  $p = Start-Process $prog $arg -PassThru -NoNewWindow -RedirectStandardOutput $o
  $null = $p.Handle
  if (-not $p.WaitForExit($sn * 1000)) { try { $p.Kill() } catch {}; return @{Kod = 'sure'; Yazi = (Get-Content $o -Raw)} }
  @{Kod = $p.ExitCode; Yazi = (Get-Content $o -Raw)}
}
# GitHub makinesinde koruma kısılmıştır: ev bilgisayarındaki gibi (istenmeyen uygulama denetimi de açık) yapılır.
$t = Get-MpPreference
"Onceki dislamalar: $($t.ExclusionPath -join ', ')"
foreach ($y in $t.ExclusionPath) { Remove-MpPreference -ExclusionPath $y }
Set-MpPreference -DisableRealtimeMonitoring $false -DisableIOAVProtection $false -DisableBehaviorMonitoring $false -DisableArchiveScanning $false -DisableBlockAtFirstSeen $false -MAPSReporting Advanced -PUAProtection Enabled -CloudBlockLevel High
$mp = (Get-ChildItem "$env:ProgramData\Microsoft\Windows Defender\Platform\*\MpCmdRun.exe" -ErrorAction SilentlyContinue | Sort-Object FullName | Select-Object -Last 1).FullName
if (-not $mp) { $mp = "$env:ProgramFiles\Windows Defender\MpCmdRun.exe" }
$r = Kos $mp '-SignatureUpdate' 100; "Imza guncelleme: $($r.Kod) $($r.Yazi)"
$r = Kos $mp '-ValidateMapsConnection' 30; "Bulut: $($r.Kod) $($r.Yazi)"
Get-MpComputerStatus | Format-List AMRunningMode, RealTimeProtectionEnabled, BehaviorMonitorEnabled, IoavProtectionEnabled, AntivirusSignatureVersion, AntivirusSignatureLastUpdated | Out-String
function Tara($yol) {
  $r = Kos $mp "-Scan -ScanType 3 -File `"$yol`" -DisableRemediation" 60; $ad = Split-Path $yol -Leaf
  if ($r.Kod -eq 0) { "TEMIZ  $ad" } else { "UYARI  $ad (kod $($r.Kod))`n$($r.Yazi)" }
}
$depo = 'https://raw.githubusercontent.com/MerwynAvalon/alarm-ve-not/main/'
function Indir($a) {
  $k = Join-Path $env:TEMP ('Dosely-' + [guid]::NewGuid().ToString('N')); $null = New-Item -ItemType Directory $k
  if (Test-Path "dosyalar\$a") { Copy-Item "dosyalar\$a" $k } else { Invoke-WebRequest "$depo$a" -OutFile "$k\$a" -UseBasicParsing }
  "$k\$a"
}
$dosyalar = @('Dosely-Kurulum-1.1.exe', 'Dosely-Kurulum-1.2.exe', 'Dosely-Kurulum-1.2.zip') + @(Get-ChildItem dosyalar -ErrorAction SilentlyContinue | ForEach-Object Name)
$yollar = @{}
foreach ($a in $dosyalar) { try { $yollar[$a] = Indir $a; Tara $yollar[$a] } catch { "INDIRILEMEDI $a $_" } }
"Calistirma (gercek zamanli koruma acikken):"
foreach ($a in $dosyalar | Where-Object { $_ -like 'Dosely-Kurulum*.exe' }) {
  try { $r = Kos $yollar[$a] '--sessiz' 60; "$a kod $($r.Kod)" } catch { "BASLAMADI $a $_" }
  Start-Sleep 10
}
$prog = "$env:LOCALAPPDATA\Programs\Dosely"
Tara "$prog\Dosely.exe"
try { Start-Process "$prog\Dosely.exe" '--arka' } catch { "$_" }
Start-Sleep 30
"Calisan Dosely: $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count)"
"Algilamalar:"
Get-MpThreatDetection | Format-List ThreatID, Resources, InitialDetectionTime | Out-String
Get-MpThreat | Format-List ThreatName, Resources | Out-String
"Defender olaylari:"
Get-WinEvent -FilterHashtable @{LogName='Microsoft-Windows-Windows Defender/Operational'; Id=1006,1015,1116,1117} -MaxEvents 6 -ErrorAction SilentlyContinue | ForEach-Object { $_.Message }
