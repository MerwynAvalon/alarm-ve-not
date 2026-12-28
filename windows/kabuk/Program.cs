using System;
using System.Diagnostics;
using System.IO;
using System.IO.Pipes;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

namespace Dosely
{
    static class Program
    {
        static readonly string Boru = "Dosely.Windows." + Process.GetCurrentProcess().SessionId + "." + Environment.UserName;
        public static string Surum => typeof(Program).Assembly.GetName().Version.ToString(2);

        [DllImport("user32.dll")] static extern bool AllowSetForegroundWindow(int process);
        [DllImport("shell32.dll", CharSet = CharSet.Unicode)] static extern int SetCurrentProcessExplicitAppUserModelID(string id);

        /// <summary>
        /// Dosely.exe [ac | --arka | --kapat | --kaldir | --bildirim | dosely-pc:…] [--bekle]. Aynı anda tek kopya çalışır; ikincisi isteğini ona iletir.
        /// </summary>
        [STAThread]
        static int Main(string[] args)
        {
            SetCurrentProcessExplicitAppUserModelID(Yerler.Kimlik);
            // Kısayol, program klasöründe başlatır; orada durulursa güncelleme klasörü değiştiremez.
            Environment.CurrentDirectory = Path.GetTempPath();
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            string istek = args.FirstOrDefault() ?? "ac";
            if (istek == "--kaldir") return Kaldir();
            if (args.Contains("--bekle")) KapanmayiBekle(); // Yeniden başlatma: önceki kopya bitsin.
            using (var tek = new Mutex(false, @"Local\" + Boru))
            {
                bool ilk;
                try { ilk = tek.WaitOne(0); }
                catch (AbandonedMutexException) { ilk = true; }
                if (!ilk)
                {
                    if (istek == "--arka" || istek == Yerler.AliciSecenegi) return 0;
                    AllowSetForegroundWindow(-1);
                    if (!Ilet(istek)) return 1;
                    // Kurulum dosyaları değiştirebilsin diye kapanması beklenir.
                    return istek != "--kapat" || KapanmayiBekle() ? 0 : 1;
                }
                try
                {
                    if (istek == "--kapat") return 0;
                    BildirimAlici.Kaydol();
                    // Bildirim düğmesine basıldıysa pencere açılmadan işlenir.
                    var pencere = new Pencere(gizli: istek != "ac");
                    var _ = pencere.Handle;
                    BildirimAlici.Gelen = (is_, sure) => pencere.BeginInvoke(new Action(() => pencere.Ertele(is_, sure)));
                    BildirimAlici.Hazir.Set();
                    if (istek.StartsWith(Yerler.Adres + ":", StringComparison.OrdinalIgnoreCase)) pencere.Istek(istek);
                    new Thread(() => Dinle(pencere)) { IsBackground = true }.Start();
                    Application.Run(pencere);
                }
                finally { tek.ReleaseMutex(); }
                return 0;
            }
        }

        /// <summary>Kilit bırakıldıktan sonra da program dosyaları kısa süre kullanımdadır: sürecin bitmesi beklenir.</summary>
        static bool KapanmayiBekle()
        {
            var ben = Process.GetCurrentProcess();
            foreach (var p in Process.GetProcessesByName(ben.ProcessName))
            {
                if (p.Id == ben.Id || p.SessionId != ben.SessionId) continue;
                try { if (!p.WaitForExit(15000)) return false; }
                catch (System.ComponentModel.Win32Exception) { } // Başka kullanıcının kopyası.
            }
            return true;
        }

        static bool Ilet(string istek)
        {
            try
            {
                using (var b = new NamedPipeClientStream(".", Boru, PipeDirection.Out))
                {
                    b.Connect(5000);
                    byte[] veri = Encoding.UTF8.GetBytes(istek);
                    b.Write(veri, 0, Math.Min(veri.Length, 8000));
                }
                return true;
            }
            catch (Exception e) when (e is IOException || e is TimeoutException || e is UnauthorizedAccessException) { return false; }
        }

        static void Dinle(Pencere pencere)
        {
            while (true)
            {
                try
                {
                    using (var b = new NamedPipeServerStream(Boru, PipeDirection.In, 1))
                    {
                        b.WaitForConnection();
                        using (var o = new StreamReader(b, Encoding.UTF8))
                        {
                            string istek = o.ReadToEnd();
                            pencere.BeginInvoke(new Action(() => pencere.Istek(istek)));
                        }
                    }
                }
                catch (IOException) { Thread.Sleep(200); }
                catch (InvalidOperationException) { return; } // Pencere kapandı.
            }
        }

        /// <summary>WebView2 alt süreçleri dosyaları birkaç saniye daha tutabilir.</summary>
        static void Sil(string klasor)
        {
            for (int i = 0; i < 20 && Directory.Exists(klasor); i++)
            {
                try { Directory.Delete(klasor, true); }
                catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { Thread.Sleep(500); }
            }
        }

        static int Kaldir()
        {
            if (MessageBox.Show("Dosely bu bilgisayardan kaldırılsın mı?\n\nKayıtların hesabında ve telefonunda kalır.", "Dosely",
                MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return 1;
            Ilet("--kapat");
            KapanmayiBekle();
            Bildirimler.HepsiniSil();
            Yerler.KaydiSil();
            // Çalışan program silinemez ama taşınabilir: Windows'un kendi temizlediği geçici klasöre alınır, gerisi silinir.
            try { File.Move(Yerler.Program, Path.Combine(Path.GetTempPath(), "Dosely-kaldirilan-" + DateTime.Now.Ticks + ".exe")); }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { }
            Sil(Yerler.Uygulama);
            Sil(Yerler.Veri);
            MessageBox.Show("Dosely kaldırıldı.", "Dosely");
            return 0;
        }
    }
}
