# Kisa deneme: kapali uygulamada Ertele, art arda.
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"
$p = Start-Process ..\..\indir\Dosely-Kurulum-1.7.exe '--sessiz' -PassThru -Wait
"kurulum $($p.ExitCode)"
. .\ertele.ps1 'ertele/yok.1' '10'
foreach ($bekle in 0, 100, 300, 1000, 0, 100, 300, 1000, 0, 100, 300, 1000, 0, 100, 300, 1000, 0, 100, 300, 1000) {
  Start-Sleep 3
  Start-Process $prog '--kapat' -Wait
  $kalan = @(Get-Process Dosely -ErrorAction SilentlyContinue).Count
  Start-Sleep -Milliseconds $bekle
  $hata = ''; $s = [Diagnostics.Stopwatch]::StartNew()
  try { [Cagir]::Bas('ertele/yok.1', '10') } catch { $hata = "$_" }
  "bekleme $bekle ms, kapaninca kalan $kalan, $($s.ElapsedMilliseconds) ms, sonra $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count) $hata"
}
