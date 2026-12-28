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
  [MTAThread] static void Main() {
#if AUMID
    SetCurrentProcessExplicitAppUserModelID("Dosely.Deneme");
#endif
    new RegistrationServices().RegisterTypeForComClients(typeof(Alici), RegistrationClassContext.LocalServer, RegistrationConnectionType.MultipleUse); Not("kaydoldu"); Thread.Sleep(60000);
  }
}
'@
$null = New-Item C:\dosely -ItemType Directory -Force
$istemci = Get-Content ertele.ps1 -Raw
foreach ($t in @('any', 'anycpu', ''), @('x64', 'x64', ''), @('x64aumid', 'x64', 'AUMID'), @('any2', 'anycpu', 'AUMID')) {
  $ad, $platform, $tanim = $t; $kimlik = [Guid]::NewGuid().ToString()
  Set-Content "C:\dosely\$ad.cs" $kaynak.Replace('KIMLIK', $kimlik).Replace('ADI', $ad)
  & $csc /nologo /target:winexe "/platform:$platform" "/define:X$tanim;$tanim" "/out:C:\dosely\$ad.exe" "C:\dosely\$ad.cs"
  $null = New-Item "HKCU:\Software\Classes\CLSID\{$kimlik}\LocalServer32" -Force -Value "`"C:\dosely\$ad.exe`" --bildirim"
  Set-Content "C:\dosely\$ad.ps1" $istemci.Replace('7E1B6C52-3D0F-4B8A-9C46-2A5D8F0E9B17', $kimlik)
  $j = Start-Process powershell "-NoProfile -ExecutionPolicy Bypass -File C:\dosely\$ad.ps1 $ad 10" -PassThru -WindowStyle Hidden
  Start-Sleep 9; "$ad bitti $($j.HasExited): $((Get-Content "C:\dosely\$ad.txt" -ErrorAction SilentlyContinue) -join ' / ')"
}
