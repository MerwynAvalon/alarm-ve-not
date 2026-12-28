[Console]::OutputEncoding = [Text.Encoding]::UTF8
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$kaynak = @'
using System; using System.Threading; using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential), ComVisible(true)] public struct Giris { [MarshalAs(UnmanagedType.LPWStr)] public string Ad; [MarshalAs(UnmanagedType.LPWStr)] public string Deger; }
[ComImport, ComVisible(true), Guid("53E31837-6600-4A81-9395-75CFFE746F94"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAlici { void Activate([MarshalAs(UnmanagedType.LPWStr)] string k, [MarshalAs(UnmanagedType.LPWStr)] string n, [MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 3)] Giris[] g, uint s); }
[ComVisible(true), Guid("KIMLIK"), ClassInterface(ClassInterfaceType.None), ComDefaultInterface(typeof(IAlici))]
public class Alici : IAlici { public void Activate(string k, string n, Giris[] g, uint s) { P.Not("basildi " + n); } }
public static class P {
  [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SetCurrentProcessExplicitAppUserModelID(string id);
  public static void Not(string s) { System.IO.File.AppendAllText(@"C:\dosely\ADI.txt", s + " 64bit=" + Environment.Is64BitProcess + "\r\n"); }
  [STAThread] static void Main() {
#if DIZIN
    Environment.CurrentDirectory = System.IO.Path.GetTempPath();
#endif
#if KILIT
    var tek = new Mutex(false, @"Local\Dosely.dene"); tek.WaitOne(0);
#endif
#if AUMID
    SetCurrentProcessExplicitAppUserModelID("Dosely.Deneme");
#endif
    var t = new Thread(() => { new RegistrationServices().RegisterTypeForComClients(typeof(Alici), RegistrationClassContext.LocalServer, RegistrationConnectionType.MultipleUse); Not("kaydoldu"); Thread.Sleep(60000); }); t.SetApartmentState(ApartmentState.MTA); t.Start(); System.Windows.Forms.Application.Run();
  }
}
'@
$null = New-Item C:\dosely -ItemType Directory -Force
$istemci = Get-Content ertele.ps1 -Raw
foreach ($t in @('man', 'x64', 'MANIFEST'), @('dizin', 'x64', 'DIZIN'), @('arg', 'x64', 'KILIT'), @('sta', 'x64', 'STA')) {
  $ad, $platform, $tanim = $t; $kimlik = [Guid]::NewGuid().ToString()
  Set-Content "C:\dosely\$ad.cs" $kaynak.Replace('KIMLIK', $kimlik).Replace('ADI', $ad)
  & $csc /nologo /r:System.Windows.Forms.dll /target:winexe "/platform:$platform" "/define:X$tanim;$tanim" "/out:C:\dosely\$ad.exe" $(if ($ad -eq 'man') { "/win32manifest:ornek.manifest" } else { '/nologo' }) "C:\dosely\$ad.cs"
  $null = New-Item "HKCU:\Software\Classes\CLSID\{$kimlik}\LocalServer32" -Force -Value "`"C:\dosely\$ad.exe`" --bildirim"
  Set-Content "C:\dosely\$ad.ps1" $istemci.Replace('7E1B6C52-3D0F-4B8A-9C46-2A5D8F0E9B17', $kimlik)
  $j = Start-Process powershell "-NoProfile -ExecutionPolicy Bypass -File C:\dosely\$ad.ps1 $ad 10" -PassThru -WindowStyle Hidden
  Start-Sleep 9; "$ad bitti $($j.HasExited): $((Get-Content "C:\dosely\$ad.txt" -ErrorAction SilentlyContinue) -join ' / ')"
}

"--- Dosely"
$prog = "$env:LOCALAPPDATA\Programs\Dosely\Dosely.exe"
$p = Start-Process '..\..\indir\Dosely-Kurulum-1.7.exe' '--sessiz' -PassThru -Wait; "kod $($p.ExitCode)"
$b = [IO.File]::ReadAllBytes($prog); "makine $('{0:x}' -f [BitConverter]::ToUInt16($b, [BitConverter]::ToInt32($b, 60) + 4))"
foreach ($n in 1..2) {
  $j = Start-Process powershell '-NoProfile -ExecutionPolicy Bypass -File ertele.ps1 ertele/yok.1 10' -PassThru -WindowStyle Hidden
  Start-Sleep 9; "Dosely $n bitti $($j.HasExited), surec $(@(Get-Process Dosely -ErrorAction SilentlyContinue).Count)"
  Start-Process $prog '--kapat' -Wait; Start-Sleep 1
}
