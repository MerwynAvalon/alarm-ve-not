# Kurulum, arka planda açılış, bildirim, bildirim düğmesi, giriş sayfası, güncelleme ve kaldırma kaydı.
$ErrorActionPreference = 'Continue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Windows.Forms
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"
$kurulum = (Get-ChildItem Dosely-Kurulum-*.exe | Select-Object -First 1).FullName
function Cek($ad) { & .\cek.ps1 $ad }
function Bak($ad, $kosul) { if ($kosul) { "GECTI  $ad" } else { "KALDI  $ad" } }
"Windows: $([Environment]::OSVersion.Version)"
# Kendiliginden guncelleme acik pencereyi kapatmaz; simge durumunda ya da X ile kapatilmisken kurar
function Durum($ad) { $d = @(Get-Process Dosely -ErrorAction SilentlyContinue); "$ad : surum $((Get-Item $prog).VersionInfo.FileVersion), surec $($d.Count), pencere $($d.MainWindowHandle), inen $((Get-ChildItem $env:LOCALAPPDATA\Dosely\guncelleme -ErrorAction SilentlyContinue).Name), denenen '$((Get-ItemProperty HKCU:\Software\Dosely -ErrorAction SilentlyContinue).OtoDenenen)'" }
Add-Type 'using System; using System.Runtime.InteropServices; public static class P { [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr h, int n); [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l); }'
foreach ($yol in 'acik', 'simge', 'kapat') {
  if (Test-Path $prog) { Start-Process $prog '--kapat' -Wait }
  Remove-Item "$env:LOCALAPPDATA\Programs\Dosely", "$env:LOCALAPPDATA\Dosely\guncelleme" -Recurse -Force -ErrorAction SilentlyContinue
  $null = Start-Process '.\Dosely-Kurulum-1.0.exe' '--sessiz' -PassThru -Wait
  Durum "$yol kuruldu"
  if ($yol -eq 'arka') { Start-Process $prog '--arka' }
  else {
    Start-Process $prog 'ac'; Start-Sleep 20
    $h = (Get-Process Dosely).MainWindowHandle
    if ($yol -eq 'simge') { $null = [P]::ShowWindow($h, 6); }
    if ($yol -eq "kapat") { $null = [P]::PostMessage($h, 0x112, [IntPtr]0xF060, [IntPtr]::Zero) } # X dugmesi
  }
  Start-Sleep 75; Durum "$yol sonunda"
  Bak "pencere ($yol)" ((Get-Item $prog).VersionInfo.FileVersion -like $(if ($yol -eq 'acik') { '1.0*' } else { '2.0*' }) -and @(Get-Process Dosely).Count -eq 1)
}
Start-Process $prog '--kapat' -Wait
Remove-Item "$env:LOCALAPPDATA\Programs\Dosely", "$env:LOCALAPPDATA\Dosely", HKCU:\Software\Dosely -Recurse -Force -ErrorAction SilentlyContinue
$null = New-Item HKCU:\Software\Dosely -Force; Set-ItemProperty HKCU:\Software\Dosely OtoGuncelleme 0 # Once elle guncelleme denenir.
$p = Start-Process $kurulum '--sessiz' -PassThru -Wait
Bak 'kurulum' ($p.ExitCode -eq 0 -and (Test-Path $prog))
Bak 'Baslat kisayolu' (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Dosely.lnk")
$sh = New-Object -ComObject Shell.Application
$kis = $sh.NameSpace("$env:APPDATA\Microsoft\Windows\Start Menu\Programs").ParseName('Dosely.lnk')
$kimlik = $kis.ExtendedProperty('System.AppUserModel.ID')
Bak "kisayol kimligi ($kimlik)" ($kimlik -eq 'Dosely.Windows')
Bak 'kisayolda bildirim alicisi' ("$($kis.ExtendedProperty('System.AppUserModel.ToastActivatorCLSID'))" -like '*7E1B6C52-3D0F-4B8A-9C46-2A5D8F0E9B17*')
Bak 'otomatik baslama' ((Get-ItemProperty HKCU:\Software\Microsoft\Windows\CurrentVersion\Run).Dosely -like '*--arka')
Start-Process $prog '--arka' -WorkingDirectory (Split-Path $prog) # Kisayol da burada baslatir.
Start-Sleep 8
$d = Get-Process Dosely -ErrorAction SilentlyContinue
Bak 'arka planda calisiyor' ($d.Count -eq 1)
Bak 'arka planda pencere yok' ($d.MainWindowHandle -eq 0)
node dene.mjs
Start-Sleep 25
$v = (Get-Item $prog).VersionInfo.FileVersion
Bak "uygulama icinden guncelleme (surum $v)" ($v -like '2.0*' -and @(Get-Process Dosely -ErrorAction SilentlyContinue).Count -eq 1)
Cek 'guncelleme'
Get-StartApps | Where-Object Name -like 'Dosely*' | Format-List | Out-String
Cek 'bildirim'
"Etkin olaylar:"; Get-WinEvent -FilterHashtable @{LogName='Application'; Level=2; StartTime=(Get-Date).AddMinutes(-10)} -ErrorAction SilentlyContinue | Where-Object Message -like '*Dosely*' | ForEach-Object { $_.Message.Substring(0, [Math]::Min(1500, $_.Message.Length)) }
Start-Process $prog
Start-Sleep 4
$d = Get-Process Dosely -ErrorAction SilentlyContinue
Bak 'ikinci acilis pencereyi gosterir, tek kopya kalir' ($d.Count -eq 1 -and $d.MainWindowHandle -ne 0)
Cek 'pencere'
# Calisirken uzerine kurma (guncelleme); zamanlamaya bagli oldugu icin bes kez
foreach ($i in 1..5) {
  Start-Process $prog $(if ($i % 2) { '--arka' } else { 'ac' }); Start-Sleep 4
  $p = Start-Process $kurulum '--sessiz' -PassThru -Wait
  $kalan = @(Get-Process Dosely -ErrorAction SilentlyContinue).Count; $eski = Test-Path "$env:LOCALAPPDATA\Programs\Dosely.eski"
  Bak "calisirken guncelleme $i (kod $($p.ExitCode), surec $kalan, eski $eski)" ($p.ExitCode -eq 0 -and $kalan -eq 0 -and -not $eski)
}
# Kurulum, program klasorunun icinden baslatilinca; ardindan baska bir program orada dururken
$k = Split-Path $prog
Start-Process $prog -WorkingDirectory $k; Start-Sleep 4
$p = Start-Process '..\..\indir\Dosely-Kurulum-1.1.exe' '--sessiz' -WorkingDirectory $k -PassThru -Wait
"1.1 klasorun icinden: kod $($p.ExitCode) (kullanicinin gordugu hata; 1 beklenir)"
Start-Process $prog -WorkingDirectory $k; Start-Sleep 4
$t = Start-Process cmd '/c ping -n 60 127.0.0.1' -WorkingDirectory $k -PassThru
$p = Start-Process '..\..\indir\Dosely-Kurulum-2.0.exe' '--sessiz' -WorkingDirectory $k -PassThru -Wait
Bak "klasor kullanimdayken guncelleme (kod $($p.ExitCode))" ($p.ExitCode -eq 0 -and (Test-Path $prog) -and -not (Test-Path "$k.eski") -and -not (Test-Path "$k.yeni"))
Stop-Process $t.Id; Stop-Process -Name PING -ErrorAction SilentlyContinue
# Kendiliginden guncelleme: 1.0 arka planda bulur, indirir, kurar; pencere acilmaz, bir kez haber verir
Start-Process $prog '--kapat' -Wait; $null = Start-Process $kurulum '--sessiz' -PassThru -Wait
Set-ItemProperty HKCU:\Software\Dosely OtoGuncelleme 1
Start-Process $prog 'ac'; Start-Sleep 25
Bak 'acik pencere kapatilmaz' ((Get-Item $prog).VersionInfo.FileVersion -like '1.0*' -and (Test-Path "$env:LOCALAPPDATA\Dosely\guncelleme\Dosely-Kurulum-2.0.exe"))
Start-Process $prog '--kapat' -Wait; Start-Process $prog '--arka'; Start-Sleep 75
$d = @(Get-Process Dosely -ErrorAction SilentlyContinue); $v = (Get-Item $prog).VersionInfo.FileVersion
Bak "kendiliginden guncelleme (surum $v, surec $($d.Count))" ($v -like '2.0*' -and $d.Count -eq 1 -and $d[0].MainWindowHandle -eq 0)
Bak 'kuruldu diye bir kez haber verildi' ((Get-ItemProperty HKCU:\Software\Dosely).OtoDenenen -eq '')
# Kurulamayan surum her aciliste yeniden denenmez
Start-Process $prog '--kapat' -Wait; $null = Start-Process $kurulum '--sessiz' -PassThru -Wait
Set-ItemProperty HKCU:\Software\Dosely OtoDenenen '2.0'
Start-Process $prog '--arka'; Start-Sleep 25
Bak 'olmayan surum yeniden denenmez' ((Get-Item $prog).VersionInfo.FileVersion -like '1.0*')
Start-Process $prog '--kapat' -Wait; Set-ItemProperty HKCU:\Software\Dosely OtoGuncelleme 0
$null = Start-Process '..\..\indir\Dosely-Kurulum-2.0.exe' '--sessiz' -PassThru -Wait
# WebView2 cokerse uygulama kendini yeniden baslatir
Start-Process $prog; Start-Sleep 8
$once = (Get-Process Dosely).Id
Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe'" | Where-Object { $_.ParentProcessId -eq $once } | ForEach-Object { Stop-Process $_.ProcessId -Force }
Start-Sleep 12
$d = @(Get-Process Dosely -ErrorAction SilentlyContinue)
Bak "WebView2 cokunce yeniden baslama ($once -> $($d.Id))" ($d.Count -eq 1 -and $d[0].Id -ne $once)
Start-Process $prog '--kapat' -Wait
# Dugmeyle kapaliyken acilis
Start-Process 'dosely-pc:kapat/yok.1'
Start-Sleep 5
Bak 'bildirim dugmesi kapali uygulamayi acar' ((Get-Process Dosely -ErrorAction SilentlyContinue).Count -eq 1)
Start-Process $prog '--kapat' -Wait; Start-Sleep 1
$anahtar = 'HKCU:\Software\Classes\CLSID\{7E1B6C52-3D0F-4B8A-9C46-2A5D8F0E9B17}'
Bak 'bildirim alicisi kayitli' ((Get-ItemProperty "$anahtar\LocalServer32" -ErrorAction SilentlyContinue).'(default)' -like '*Dosely.exe" --bildirim')
try { & .\ertele.ps1 'ertele/yok.1' '10' } catch { "Hata: $_" }
Start-Sleep 5
$d = @(Get-Process Dosely -ErrorAction SilentlyContinue)
Bak "Ertele kapali uygulamayi penceresiz acar (surec $($d.Count))" ($d.Count -eq 1 -and $d[0].MainWindowHandle -eq 0)
Bak 'kaldirma kaydi' ((Get-ItemProperty HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Dosely).DisplayVersion -eq '2.0')
$k = Start-Process $prog '--kaldir' -PassThru
Start-Sleep 2; Cek 'kaldir'
$w = New-Object -ComObject WScript.Shell
$null = $w.AppActivate($k.Id); Start-Sleep 1; $w.SendKeys('%y'); Start-Sleep 4; $null = $w.AppActivate($k.Id); $w.SendKeys('{ENTER}'); Start-Sleep 7
Start-Sleep 8
"Kalan:"; Get-ChildItem (Split-Path $prog), "$env:LOCALAPPDATA\Dosely" -Recurse -ErrorAction SilentlyContinue | Select-Object -First 8 | ForEach-Object FullName; Get-Process Dosely, msedgewebview2 -ErrorAction SilentlyContinue | ForEach-Object { "$($_.Name) $($_.Id)" }
Cek 'kaldirildi'
Bak 'kaldirma' (-not (Test-Path (Split-Path $prog)) -and -not (Test-Path "$env:LOCALAPPDATA\Dosely") -and -not (Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\Dosely.lnk"))
Bak 'kaldirinca alici kaydi da gider' (-not (Test-Path $anahtar))
