# Yetkisiz bir kullanici olarak: kurulum ve kapaliyken "Ertele" cagrisi.
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"; $gunluk = "$env:TEMP\dosely-alici.txt"
"ben $env:USERNAME, yonetici $(([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators')), $((whoami /groups | Select-String 'Mandatory Label') -replace '\s+', ' ')"
$p = Start-Process C:\dosely\Dosely-Kurulum-1.0.exe '--sessiz' -PassThru -Wait; "kod $($p.ExitCode)"
foreach ($n in 1, 2) {
  $j = Start-Process powershell "-NoProfile -ExecutionPolicy Bypass -File C:\dosely\ertele.ps1 ertele/yok.$n 10" -PassThru -WindowStyle Hidden
  Start-Sleep 12; "cagri $n bitti $($j.HasExited)"; "surec $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count)"; Get-Content $gunluk
}
