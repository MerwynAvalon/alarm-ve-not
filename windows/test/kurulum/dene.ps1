[Console]::OutputEncoding = [Text.Encoding]::UTF8
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"
Set-ItemProperty (New-Item HKCU:\Software\Dosely -Force).PSPath OtoGuncelleme 0
$p = Start-Process 'Dosely-Kurulum-1.0.exe' '--sessiz' -PassThru -Wait; "kod $($p.ExitCode)"
$gunluk = "$env:TEMP\dosely-alici.txt"
Start-Process $prog '--arka'; Start-Sleep 6
node tost.mjs m_1 acik.1; .\cek.ps1 acik
.\bas.ps1 911 675; Start-Sleep 3; "--- acikken"; Get-Content $gunluk
node tost.mjs m_2 kapali.1; Start-Process $prog '--kapat' -Wait; Start-Sleep 2
"surec $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count)"; .\cek.ps1 kapali
.\bas.ps1 911 675; foreach ($i in 1..8) { Start-Sleep 2; $c = @(Get-CimInstance Win32_Process -Filter "Name='Dosely.exe'"); "$i $($c.Count) $($c.CommandLine -join '|')" }
"--- kapaliyken"; Get-Content $gunluk; .\cek.ps1 sonra
