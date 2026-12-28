[Console]::OutputEncoding = [Text.Encoding]::UTF8
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"
Set-ItemProperty (New-Item HKCU:\Software\Dosely -Force).PSPath OtoGuncelleme 0
"UAC $((Get-ItemProperty HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Policies\System).EnableLUA)"
$p = Start-Process 'Dosely-Kurulum-1.0.exe' '--sessiz' -PassThru -Wait; "kod $($p.ExitCode)"
$gunluk = "$env:TEMP\dosely-alici.txt"
Add-Type @'
using System; using System.Runtime.InteropServices; using System.Diagnostics;
public static class Jeton {
  [DllImport("advapi32.dll")] static extern bool OpenProcessToken(IntPtr p, uint a, out IntPtr t);
  [DllImport("advapi32.dll")] static extern bool GetTokenInformation(IntPtr t, int c, IntPtr b, int n, out int d);
  [DllImport("advapi32.dll")] static extern IntPtr GetSidSubAuthority(IntPtr s, uint i);
  public static string Bak(int pid) { IntPtr t, b = Marshal.AllocHGlobal(256); int d; OpenProcessToken(Process.GetProcessById(pid).Handle, 8, out t);
    GetTokenInformation(t, 25, b, 256, out d); string s = "duzey " + Marshal.ReadInt32(GetSidSubAuthority(Marshal.ReadIntPtr(b), 0)).ToString("x");
    GetTokenInformation(t, 10, b, 256, out d); s += " oturum " + Marshal.ReadInt64(b, 8).ToString("x"); GetTokenInformation(t, 18, b, 4, out d); return s + " tur " + Marshal.ReadInt32(b); } }
'@
"ben $([Jeton]::Bak($PID)) kabuk $([Jeton]::Bak((Get-Process explorer)[0].Id))"
"--- ilk acilis soguk"
$j = Start-Process powershell '-NoProfile -ExecutionPolicy Bypass -File ertele.ps1 ertele/yok.1 10' -PassThru -RedirectStandardOutput o.txt -RedirectStandardError h.txt -WindowStyle Hidden
Start-Sleep 12; "bitti $($j.HasExited)"; $d = @(Get-Process Dosely -ErrorAction SilentlyContinue); foreach ($x in $d) { "$($x.Id) $([Jeton]::Bak($x.Id))" }; Get-Content $gunluk
"--- ikinci cagri, uygulama acikken"
$k = Start-Process powershell '-NoProfile -ExecutionPolicy Bypass -File ertele.ps1 ertele/iki.1 10' -PassThru -WindowStyle Hidden
Start-Sleep 6; "bitti $($k.HasExited) ilk $($j.HasExited)"; Get-Content $gunluk
$d | ForEach-Object { $_.Threads | Group-Object ThreadState, WaitReason | ForEach-Object { "$($_.Name) $($_.Count)" } }
