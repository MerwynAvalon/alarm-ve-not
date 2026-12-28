using System;
using System.IO;
using Microsoft.Win32;

namespace Dosely
{
    /// <summary>Uygulamanın bilgisayardaki yerleri ve kayıtları. Kurulum programı da bu dosyayı kullanır.</summary>
    static class Yerler
    {
        /// <summary>Bildirimler ve görev çubuğu uygulamayı bu adla tanır; değişirse sabitlenen simge bozulur.</summary>
        public const string Kimlik = "Dosely.Windows";
        /// <summary>Bildirim düğmelerinin açtığı adres türü.</summary>
        public const string Adres = "dosely-pc";
        /// <summary>Bildirimdeki Ertele düğmesini alan parçanın kimliği (BildirimAlici.cs); kısayolda da yazar, değişmemeli.</summary>
        public const string Alici = "7E1B6C52-3D0F-4B8A-9C46-2A5D8F0E9B17";
        public const string AliciSecenegi = "--bildirim";
        const string AliciAnahtari = @"Software\Classes\CLSID\{" + Alici + "}";
        const string BaslangicAnahtari = @"Software\Microsoft\Windows\CurrentVersion\Run";
        const string KaldirAnahtari = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\Dosely";
        const string AdresAnahtari = @"Software\Classes\" + Adres;

        static string Yerel => Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        public static string Uygulama => Path.Combine(Yerel, "Programs", "Dosely");
        public static string Program => Path.Combine(Uygulama, "Dosely.exe");
        /// <summary>Oturum ve kayıtların bu bilgisayardaki kopyası.</summary>
        public static string Veri => Path.Combine(Yerel, "Dosely");
        public static string Kisayol => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), "Dosely.lnk");
        public static string MasaustuKisayolu => Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), "Dosely.lnk");

        public static bool Otomatik
        {
            get { using (var k = Registry.CurrentUser.OpenSubKey(BaslangicAnahtari)) return k?.GetValue("Dosely") != null; }
            set
            {
                using (var k = Registry.CurrentUser.CreateSubKey(BaslangicAnahtari))
                {
                    if (value) k.SetValue("Dosely", $"\"{Program}\" --arka");
                    else k.DeleteValue("Dosely", false);
                }
            }
        }

        public const string AyarAnahtari = @"Software\Dosely";

        /// <summary>Yeni sürüm sorulmadan kurulsun mu? Kapatılmadıkça açıktır.</summary>
        public static bool OtoGuncelleme
        {
            get { using (var k = Registry.CurrentUser.OpenSubKey(AyarAnahtari)) return !(k?.GetValue("OtoGuncelleme") is int acik && acik == 0); }
            set { using (var k = Registry.CurrentUser.CreateSubKey(AyarAnahtari)) k.SetValue("OtoGuncelleme", value ? 1 : 0); }
        }

        /// <summary>Kendiliğinden kurulmaya çalışılan sürüm; olmadıysa aynısı bir daha kendiliğinden denenmez.</summary>
        public static string OtoDenenen
        {
            get { using (var k = Registry.CurrentUser.OpenSubKey(AyarAnahtari)) return k?.GetValue("OtoDenenen") as string ?? ""; }
            set { using (var k = Registry.CurrentUser.CreateSubKey(AyarAnahtari)) k.SetValue("OtoDenenen", value); }
        }

        public static void Kaydet(string surum)
        {
            using (var k = Registry.CurrentUser.CreateSubKey(AdresAnahtari))
            {
                k.SetValue("", "URL:Dosely");
                k.SetValue("URL Protocol", "");
                using (var komut = k.CreateSubKey(@"shell\open\command")) komut.SetValue("", $"\"{Program}\" \"%1\"");
            }
            using (var k = Registry.CurrentUser.CreateSubKey(AliciAnahtari + @"\LocalServer32")) k.SetValue("", $"\"{Program}\" {AliciSecenegi}");
            using (var k = Registry.CurrentUser.CreateSubKey(KaldirAnahtari))
            {
                k.SetValue("DisplayName", "Dosely");
                k.SetValue("DisplayVersion", surum);
                k.SetValue("DisplayIcon", Program);
                k.SetValue("Publisher", "Dosely");
                k.SetValue("InstallLocation", Uygulama);
                k.SetValue("UninstallString", $"\"{Program}\" --kaldir");
                k.SetValue("NoModify", 1);
                k.SetValue("NoRepair", 1);
            }
        }

        public static void KaydiSil()
        {
            Otomatik = false;
            Registry.CurrentUser.DeleteSubKeyTree(AdresAnahtari, false);
            Registry.CurrentUser.DeleteSubKeyTree(AliciAnahtari, false);
            Registry.CurrentUser.DeleteSubKeyTree(KaldirAnahtari, false);
            File.Delete(Kisayol);
            File.Delete(MasaustuKisayolu);
        }
    }
}
