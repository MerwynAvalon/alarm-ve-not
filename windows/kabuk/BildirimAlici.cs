using System;
using System.Runtime.InteropServices;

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

        public void Activate(string kimlik, string is_, BildirimGirisi[] girisler, uint sayi)
        {
            string sure = "";
            if (girisler != null) foreach (var g in girisler) if (g.Ad == Bildirimler.SureAdi) sure = g.Deger;
            Gelen?.Invoke(is_ ?? "", sure ?? "");
        }

        /// <summary>Uygulama çalıştığı sürece düğmeler bu kopyaya gelir.</summary>
        internal static void Kaydol()
        {
            try { new RegistrationServices().RegisterTypeForComClients(typeof(BildirimAlici), RegistrationClassContext.LocalServer, RegistrationConnectionType.MultipleUse); }
            catch (COMException) { } // Olmazsa yalnız Ertele düğmesi etkilenir; öbürleri adresle çalışır.
        }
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
}
