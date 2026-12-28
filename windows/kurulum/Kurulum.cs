using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Threading;
using System.Windows.Forms;

namespace Dosely
{
    /// <summary>
    /// Dosely'yi yönetici izni istemeden bu kullanıcıya kurar ya da günceller, sonra açar.
    /// Seçenekler: --guncelle (güncellemeden geldi), --sessiz (pencere göstermez, Dosely'yi açmaz),
    /// --arka (kendiliğinden güncelleme: pencere göstermez, Dosely'yi arka planda açar).
    /// </summary>
    static class Kurulum
    {
        [STAThread]
        static int Main(string[] args)
        {
            bool sessiz = args.Contains("--sessiz"), arka = args.Contains("--arka");
            // Dosely güncellerken kendi klasöründen başlatır; o klasörde durmak yer değiştirmesini engeller.
            Environment.CurrentDirectory = Path.GetTempPath();
            Application.EnableVisualStyles();
            try
            {
                if (sessiz || arka) Kur();
                else Pencereyle();
                if (!sessiz) Ac(arka);
                return 0;
            }
            catch (Exception e)
            {
                if (sessiz) Console.Error.WriteLine(e);
                else if (arka) { if (File.Exists(Yerler.Program)) Ac(true); } // Eski sürüm yerinde durur, hatırlatmalar kesilmesin.
                else MessageBox.Show("Dosely kurulamadı. Dosely açıksa saatin yanındaki simgesinden çıkıp yeniden dene.\n\n" + e.Message, "Dosely", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }
        }

        static void Ac(bool arkada) => Process.Start(new ProcessStartInfo(Yerler.Program, arkada ? "--arka" : "ac") { UseShellExecute = false, WorkingDirectory = Yerler.Uygulama });

        static void Pencereyle()
        {
            Exception hata = null;
            using (var p = new Form { Text = "Dosely", FormBorderStyle = FormBorderStyle.FixedDialog, ControlBox = false, StartPosition = FormStartPosition.CenterScreen,
                AutoScaleDimensions = new SizeF(96, 96), AutoScaleMode = AutoScaleMode.Dpi, ClientSize = new Size(340, 110), Font = new Font("Segoe UI", 11), Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath) })
            {
                p.Controls.Add(new Label { Text = "Dosely kuruluyor…", Bounds = new Rectangle(24, 20, 290, 28) });
                p.Controls.Add(new ProgressBar { Style = ProgressBarStyle.Marquee, Bounds = new Rectangle(24, 58, 292, 18) });
                p.Shown += (s, e) =>
                {
                    var t = new Thread(() =>
                    {
                        try { Kur(); } catch (Exception x) { hata = x; }
                        p.BeginInvoke(new Action(p.Close));
                    });
                    t.SetApartmentState(ApartmentState.STA); // Kısayol COM ile yazılır.
                    t.Start();
                };
                p.ShowDialog();
            }
            if (hata != null) throw hata;
        }

        static void Kur()
        {
            bool ilk = !File.Exists(Yerler.Program);
            if (!ilk) using (var p = Process.Start(new ProcessStartInfo(Yerler.Program, "--kapat") { UseShellExecute = false })) p.WaitForExit(20000);

            // Önce yanına açılır, tamamsa yer değiştirir: yarıda kalan kurulum çalışan sürümü bozmaz.
            string yeni = Yerler.Uygulama + ".yeni", eski = Yerler.Uygulama + ".eski";
            Sil(yeni);
            Sil(eski);
            using (var s = typeof(Kurulum).Assembly.GetManifestResourceStream("paket.zip"))
            using (var z = new ZipArchive(s, ZipArchiveMode.Read))
                foreach (var g in z.Entries.Where(x => x.Name != ""))
                {
                    string yol = Path.Combine(yeni, g.FullName.Replace('/', Path.DirectorySeparatorChar));
                    Directory.CreateDirectory(Path.GetDirectoryName(yol));
                    using (var a = g.Open()) using (var b = File.Create(yol)) a.CopyTo(b);
                }
            try
            {
                Tasi(Yerler.Uygulama, eski);
                Tasi(yeni, Yerler.Uygulama);
            }
            catch (Exception)
            {
                if (Directory.Exists(eski)) Tasi(eski, Yerler.Uygulama);
                throw;
            }
            Sil(yeni);
            try { Tekrarla(() => Sil(eski), 6); } catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { } // Bir dahaki kurulumda silinir.

            KisayolYaz(Yerler.Kisayol);
            if (ilk) KisayolYaz(Yerler.MasaustuKisayolu);
            Yerler.Kaydet(typeof(Kurulum).Assembly.GetName().Version.ToString(2));
            if (ilk) Yerler.Otomatik = true; // Kapatıldıysa güncelleme yeniden açmasın.
        }

        /// <summary>
        /// Klasörün içindekileri taşır, hedefte aynı adlı olanın yerine koyar. Klasörün kendisi taşınmaz: içinden
        /// başlatılmış başka bir program (örneğin tarayıcı) onu kilitli tutabilir, içindekileri tutmaz.
        /// </summary>
        static void Tasi(string kaynak, string hedef)
        {
            if (!Directory.Exists(kaynak)) return;
            Directory.CreateDirectory(hedef);
            foreach (string yol in Directory.GetFileSystemEntries(kaynak))
            {
                string yeri = Path.Combine(hedef, Path.GetFileName(yol));
                Tekrarla(() =>
                {
                    if (File.Exists(yeri)) File.Delete(yeri);
                    Sil(yeri);
                    Directory.Move(yol, yeri); // Dosyayı da taşır.
                });
            }
        }

        static void Sil(string klasor)
        {
            if (Directory.Exists(klasor)) Directory.Delete(klasor, true);
        }

        /// <summary>Virüs tarayıcı yeni dosyaları kısa süre tutabilir.</summary>
        static void Tekrarla(Action is_, int kez = 20)
        {
            for (int i = 0; ; i++)
            {
                try { is_(); return; }
                catch (Exception e) when (i < kez && (e is IOException || e is UnauthorizedAccessException)) { Thread.Sleep(500); }
            }
        }

        // Bildirimler, Başlat menüsünde uygulamanın kimliğini taşıyan bir kısayol ister; bunu yalnızca bu COM arayüzleri yazabilir.

        static void KisayolYaz(string yol)
        {
            var k = (IShellLinkW)new ShellLink();
            k.SetPath(Yerler.Program);
            k.SetWorkingDirectory(Yerler.Uygulama);
            k.SetDescription("Alarmların, ilaçların ve notların");
            var ozellik = (IPropertyStore)k;
            var tur = new Guid("9F4C2855-9F79-4B39-A8D0-E1D42DE1D5F3");
            PropertyKey ad = new PropertyKey { Tur = tur, No = 5 }, alici = new PropertyKey { Tur = tur, No = 26 }; // AppUserModel.ID, ToastActivatorCLSID
            PropVariant deger = new PropVariant { Tur = 31, Isaretci = Marshal.StringToCoTaskMemUni(Yerler.Kimlik) },
                aliciDegeri = new PropVariant { Tur = 72, Isaretci = Marshal.AllocCoTaskMem(16) };
            Marshal.StructureToPtr(new Guid(Yerler.Alici), aliciDegeri.Isaretci, false);
            try
            {
                ozellik.SetValue(ref ad, ref deger);
                ozellik.SetValue(ref alici, ref aliciDegeri);
                ozellik.Commit();
            }
            finally
            {
                Marshal.FreeCoTaskMem(deger.Isaretci);
                Marshal.FreeCoTaskMem(aliciDegeri.Isaretci);
            }
            ((IPersistFile)k).Save(yol, true);
        }

        [ComImport, Guid("00021401-0000-0000-C000-000000000046")] class ShellLink { }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("000214F9-0000-0000-C000-000000000046")]
        interface IShellLinkW
        {
            void GetPath(IntPtr dosya, int boy, IntPtr veri, uint secenek);
            void GetIDList(out IntPtr liste);
            void SetIDList(IntPtr liste);
            void GetDescription(IntPtr ad, int boy);
            void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string ad);
            void GetWorkingDirectory(IntPtr klasor, int boy);
            void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string klasor);
            void GetArguments(IntPtr degerler, int boy);
            void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string degerler);
            void GetHotkey(out short tus);
            void SetHotkey(short tus);
            void GetShowCmd(out int goster);
            void SetShowCmd(int goster);
            void GetIconLocation(IntPtr yol, int boy, out int sira);
            void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string yol, int sira);
            void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string yol, uint bos);
            void Resolve(IntPtr pencere, uint secenek);
            void SetPath([MarshalAs(UnmanagedType.LPWStr)] string dosya);
        }

        [ComImport, InterfaceType(ComInterfaceType.InterfaceIsIUnknown), Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99")]
        interface IPropertyStore
        {
            void GetCount(out uint sayi);
            void GetAt(uint sira, out PropertyKey ad);
            void GetValue(ref PropertyKey ad, out PropVariant deger);
            void SetValue(ref PropertyKey ad, ref PropVariant deger);
            void Commit();
        }

        [StructLayout(LayoutKind.Sequential, Pack = 4)]
        struct PropertyKey { public Guid Tur; public uint No; }

        [StructLayout(LayoutKind.Sequential)]
        struct PropVariant { public ushort Tur; public ushort A, B, C; public IntPtr Isaretci; public IntPtr D; }
    }
}
