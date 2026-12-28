# Windows'un Ertele dugmesine basilinca yaptigi COM cagrisi. Kullanim: ertele.ps1 <is> <sure>
param($is, $sure)
Add-Type @'
using System;
using System.Runtime.InteropServices;
[StructLayout(LayoutKind.Sequential)] public struct Giris { [MarshalAs(UnmanagedType.LPWStr)] public string Ad; [MarshalAs(UnmanagedType.LPWStr)] public string Deger; }
[ComImport, Guid("53E31837-6600-4A81-9395-75CFFE746F94"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
public interface IAlici { void Activate([MarshalAs(UnmanagedType.LPWStr)] string kimlik, [MarshalAs(UnmanagedType.LPWStr)] string ne, [MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 3)] Giris[] girisler, uint sayi); }
public static class Cagir {
  [DllImport("ole32.dll", PreserveSig = false)] static extern void CoCreateInstance(ref Guid sinif, IntPtr dis, uint baglam, ref Guid arayuz, [MarshalAs(UnmanagedType.Interface)] out object nesne);
  public static void Bas(string ne, string sure) {
    Guid s = new Guid("7E1B6C52-3D0F-4B8A-9C46-2A5D8F0E9B17"), a = typeof(IAlici).GUID; object n;
    CoCreateInstance(ref s, IntPtr.Zero, 4, ref a, out n);
    ((IAlici)n).Activate("Dosely.Windows", ne, new[] { new Giris { Ad = "sure", Deger = sure } }, 1);
  }
}
'@
[Cagir]::Bas($is, $sure)
