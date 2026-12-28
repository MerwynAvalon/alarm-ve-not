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
Kur 'Dosely-Kurulum-1.0.exe'; Soguk 'ilk 1.0'
Kur '..\..\indir\Dosely-Kurulum-1.7.exe'; Soguk '1.0 ustune 1.7'
Start-Process 'dosely-pc:kapat/yok.1'; Start-Sleep 5; Soguk 'adresle acilistan sonra'
Start-Process $prog -WorkingDirectory $k; Start-Sleep 3; Kur "$PWD\..\..\indir\Dosely-Kurulum-1.1.exe"; Soguk '1.1 denemesinden sonra'
Kur '..\..\indir\Dosely-Kurulum-1.7.exe'; Soguk 'yeniden 1.7'
Start-Process $prog '--kapat' -Wait; Start-Process $prog; Start-Sleep 7; $once = (Get-Process Dosely).Id
Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.ParentProcessId -eq $once } | ForEach-Object { Stop-Process $_.ProcessId -Force }
Start-Sleep 9; Soguk 'WebView2 cokmesinden sonra'
