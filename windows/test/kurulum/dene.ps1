$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"
$p = Start-Process 'Dosely-Kurulum-1.0.exe' '--sessiz' -PassThru -Wait; "kod $($p.ExitCode)"
Get-ItemProperty 'HKCU:\Software\Classes\CLSID\{7E1B6C52-3D0F-4B8A-9C46-2A5D8F0E9B17}\LocalServer32' | Out-String
Get-Process Dosely -ErrorAction SilentlyContinue | Out-String
function Izle($n) { foreach ($i in 1..$n) { $c = @(Get-CimInstance Win32_Process -Filter "Name='Dosely.exe'"); "$i $(Get-Date -Format ss.fff) $($c.Count) $($c.CommandLine -join '|') oturum $($c.SessionId) ust $($c.ParentProcessId)"; Start-Sleep -Milliseconds 300 } }
"--- dogrudan"
$p = Start-Process $prog '--bildirim -Embedding' -PassThru; Izle 3; "cikis: $($p.HasExited) $($p.ExitCode)"
& .\ertele.ps1 ertele/dogrudan.1 10; 'dogrudan cagri tamam'
Start-Process $prog '--kapat' -Wait; Izle 2
"--- com soguk"
$j = Start-Process powershell '-NoProfile -ExecutionPolicy Bypass -File ertele.ps1 ertele/yok.1 10' -PassThru -RedirectStandardOutput o.txt -RedirectStandardError h.txt -WindowStyle Hidden
Izle 25; "bitti $($j.HasExited)"; Get-Content o.txt, h.txt
Get-Content "$env:TEMP\dosely-alici.txt"
Add-Type -AssemblyName System.Windows.Forms; & .\cek.ps1 soguk
"--- olaylar"
Get-WinEvent -FilterHashtable @{LogName='Application','System'; Level=1,2,3; StartTime=(Get-Date).AddMinutes(-5)} -ErrorAction SilentlyContinue | ForEach-Object { "$($_.ProviderName) $($_.Id) " + $_.Message.Substring(0, [Math]::Min(900, $_.Message.Length)) }
whoami /groups | Select-String 'Mandatory'; "oturum $((Get-Process -Id $PID).SessionId)"
