using System;
using System.Runtime.InteropServices;
using System.Threading;

namespace Dosely
{
    /// <summary>
    /// Bildirimde seçilen erteleme süresini alan COM parçası: adres açan düğmeler seçilen süreyi taşımaz.
    /// Uygulama kapalıyken basılırsa Windows onu <see cref="Yerler.AliciSecenegi"/> ile başlatır.
    /// </summary>
    [ComVisible(true), Guid(Yerler.Alici), ClassInterface(ClassInterfaceType.None), ComDefaultInterface(typeof(IBildirimAlici))]
    public sealed class BildirimAlici : IBildirimAlici
    {
        /// <summary>(düğmenin işi, seçilen süre); başka bir iş parçacığından çağrılır.</summary>
        internal static Action<string, string> Gelen;
        /// <summary>Pencere istek alabilir.</summary>
        internal static readonly ManualResetEvent Hazir = new ManualResetEvent(false);

        public void Activate(string kimlik, string is_, BildirimGirisi[] girisler, uint sayi)
        {
            Not("basildi " + is_);
            string sure = "";
            if (girisler != null) foreach (var g in girisler) if (g.Ad == Bildirimler.SureAdi) sure = g.Deger;
            Hazir.WaitOne(20000); // Uygulama bu düğmeyle açılıyorsa pencere henüz kurulmamış olabilir.
            Gelen?.Invoke(is_ ?? "", sure ?? "");
        }

        /// <summary>
        /// Uygulama çalıştığı sürece düğmeler bu kopyaya gelir. Windows'un başlattığı kopyanın pencereden önce, kendi (MTA) iş parçacığında kaydolması gerekir:
        /// pencerenin iş parçacığı açılışta meşgulken istek zaman aşımına uğrar.
        /// </summary>
        internal static void Kaydol()
        {
            var t = new Thread(() =>
            {
                Guid sinif = new Guid(Yerler.Alici);
                int sonuc = CoRegisterClassObject(ref sinif, fabrika, 4, 1, out _);
                Not("kayit " + sonuc.ToString("x"));
                Thread.Sleep(Timeout.Infinite); // MTA, bu iş parçacığı yaşadıkça açık kalır.
            }) { IsBackground = true };
            t.SetApartmentState(ApartmentState.MTA);
            t.Start();
        }

        static readonly Fabrika fabrika = new Fabrika();

        [DllImport("ole32.dll")] static extern int CoRegisterClassObject(ref Guid sinif, [MarshalAs(UnmanagedType.Interface)] IClassFactory fabrika, uint baglam, uint bayrak, out uint kayit);

        [System.Diagnostics.Conditional("DENEME")]
        internal static void Not(string s) => System.IO.File.AppendAllText(System.IO.Path.Combine(System.IO.Path.GetTempPath(), "dosely-alici.txt"), $"{DateTime.Now:HH:mm:ss.fff} {Environment.CommandLine} {s}\r\n");
    }

    [StructLayout(LayoutKind.Sequential), ComVisible(true)]
    public struct BildirimGirisi
    {
        [MarshalAs(UnmanagedType.LPWStr)] public string Ad;
        [MarshalAs(UnmanagedType.LPWStr)] public string Deger;
    }

    /// <summary>Windows'un INotificationActivationCallback arayüzü.</summary>
    [ComImport, ComVisible(true), Guid("53E31837-6600-4A81-9395-75CFFE746F94"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IBildirimAlici
    {
        void Activate([In, MarshalAs(UnmanagedType.LPWStr)] string kimlik, [In, MarshalAs(UnmanagedType.LPWStr)] string is_,
            [In, MarshalAs(UnmanagedType.LPArray, SizeParamIndex = 3)] BildirimGirisi[] girisler, [In, MarshalAs(UnmanagedType.U4)] uint sayi);
    }

    [ComImport, ComVisible(true), Guid("00000001-0000-0000-C000-000000000046"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    public interface IClassFactory
    {
        [PreserveSig] int CreateInstance(IntPtr dis, ref Guid arayuz, out IntPtr nesne);
        [PreserveSig] int LockServer(bool kilitle);
    }

    [ComVisible(true), ClassInterface(ClassInterfaceType.None)]
    public sealed class Fabrika : IClassFactory
    {
        const int BoyleAlinmaz = unchecked((int)0x80040110);

        public int CreateInstance(IntPtr dis, ref Guid arayuz, out IntPtr nesne)
        {
            BildirimAlici.Not("nesne istendi " + arayuz);
            nesne = IntPtr.Zero;
            if (dis != IntPtr.Zero) return BoyleAlinmaz;
            IntPtr b = Marshal.GetIUnknownForObject(new BildirimAlici());
            try { return Marshal.QueryInterface(b, ref arayuz, out nesne); }
            finally { Marshal.Release(b); }
        }

        public int LockServer(bool kilitle) => 0;
    }
}
