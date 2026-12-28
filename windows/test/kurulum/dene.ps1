[Console]::OutputEncoding = [Text.Encoding]::UTF8
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"; $k = Split-Path $prog
Set-ItemProperty (New-Item HKCU:\Software\Dosely -Force).PSPath OtoGuncelleme 0
function Kur($d) { $p = Start-Process $d '--sessiz' -PassThru -Wait; "kur $d kod $($p.ExitCode)" }
function Soguk($ad) {
  Start-Process $prog '--kapat' -Wait; Start-Sleep 1
  $b = [IO.File]::ReadAllBytes($prog); $m = '{0:x}' -f [BitConverter]::ToUInt16($b, [BitConverter]::ToInt32($b, 60) + 4)
  $j = Start-Process powershell '-NoProfile -ExecutionPolicy Bypass -File ertele.ps1 ertele/yok.1 10' -PassThru -WindowStyle Hidden
  Start-Sleep 7; "$ad : bitti $($j.HasExited), surec $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count), makine $m"
}
Kur '..\..\indir\Dosely-Kurulum-1.7.exe'
Start-Process $prog '--arka'; Start-Sleep 5; Soguk 'ayri surecten'
Start-Process $prog '--kapat' -Wait; Start-Sleep 1
$olcu = Measure-Command { try { & .\ertele.ps1 'ertele/yok.2' '10' } catch { $script:h = "Hata: $_" } }
"ayni surecten: $([int]$olcu.TotalSeconds) sn, $h, surec $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count)"
