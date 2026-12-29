# Yayindaki 1.6, yayindaki 1.7'ye kendiliginden geciyor mu?
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"
function Durum($ad) { $d = @(Get-Process Dosely -ErrorAction SilentlyContinue); "$ad : surum $((Get-Item $prog).VersionInfo.FileVersion), surec $($d.Count), pencere $($d.MainWindowHandle), inen $((Get-ChildItem $env:LOCALAPPDATA\Dosely\guncelleme -ErrorAction SilentlyContinue).Name), denenen '$((Get-ItemProperty HKCU:\Software\Dosely -ErrorAction SilentlyContinue).OtoDenenen)'" }
Add-Type 'using System; using System.Runtime.InteropServices; public static class P { [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); }'
Invoke-WebRequest -UseBasicParsing https://raw.githubusercontent.com/MerwynAvalon/alarm-ve-not/main/Dosely-Kurulum-1.6.exe -OutFile "$env:TEMP\Dosely-Kurulum-1.6.exe"
foreach ($yol in 'arka', 'simge', 'kapat') {
  if (Test-Path $prog) { Start-Process $prog '--kapat' -Wait }
  Remove-Item "$env:LOCALAPPDATA\Programs\Dosely", "$env:LOCALAPPDATA\Dosely\guncelleme" -Recurse -Force -ErrorAction SilentlyContinue
  $null = Start-Process "$env:TEMP\Dosely-Kurulum-1.6.exe" '--sessiz' -PassThru -Wait
  Durum "$yol kuruldu"
  if ($yol -eq 'arka') { Start-Process $prog '--arka' }
  else {
    Start-Process $prog 'ac'; Start-Sleep 20
    $h = (Get-Process Dosely).MainWindowHandle
    if ($yol -eq 'simge') { $null = [P]::ShowWindow($h, 6); Start-Sleep 60; Durum 'simge durumunda 60 sn' }
    $null = [P]::PostMessage($h, 0x10, [IntPtr]::Zero, [IntPtr]::Zero) # X dugmesi: saatin yanina iner
  }
  Start-Sleep 70; Durum "$yol sonunda"
}
