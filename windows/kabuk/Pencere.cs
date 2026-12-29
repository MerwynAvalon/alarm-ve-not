using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace Dosely
{
    /// <summary>
    /// Ekranları (web/) gösteren pencere. Kapatılınca saatin yanında çalışmayı sürdürür: bildirimler oradan çıkar.
    /// Ekranlarla konuşma JSON iledir, bkz. web/src/kabuk.js.
    /// </summary>
    sealed class Pencere : Form
    {
        const string Konak = "dosely.example", Kok = "https://" + Konak + "/";

        [DllImport("dwmapi.dll")] static extern int DwmSetWindowAttribute(IntPtr pencere, int ozellik, ref int deger, int boy);

        readonly WebView2 web = new WebView2 { Dock = DockStyle.Fill };
        readonly NotifyIcon simge = new NotifyIcon { Text = "Dosely" };
        readonly Timer saat = new Timer { Interval = 5000 };
        readonly JavaScriptSerializer json = new JavaScriptSerializer { MaxJsonLength = 16 * 1024 * 1024 };
        /// <summary>Ekranlar açılana kadar bekleyen iletiler.</summary>
        readonly List<object> bekleyen = new List<object>();
        readonly Guncelleme guncelleme = new Guncelleme();
        bool hazir, gizli, cikiliyor;
        DateTime sonBakis = DateTime.MinValue;

        public Pencere(bool gizli)
        {
            this.gizli = gizli;
            Text = "Dosely";
            Icon = simge.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
            AutoScaleDimensions = new SizeF(96, 96);
            AutoScaleMode = AutoScaleMode.Dpi;
            ClientSize = new Size(1180, 760);
            MinimumSize = new Size(720, 520);
            StartPosition = FormStartPosition.CenterScreen;
            BackColor = Koyu() ? Color.FromArgb(0x10, 0x15, 0x1B) : Color.FromArgb(0xED, 0xF0, 0xF3);
            Controls.Add(web);

            var menu = new ContextMenuStrip();
            menu.Items.Add("Dosely'yi aç", null, (s, e) => Goster());
            menu.Items.Add("Çıkış", null, (s, e) => Cik());
            simge.ContextMenuStrip = menu;
            simge.MouseClick += (s, e) => { if (e.Button == MouseButtons.Left) Goster(); };
            simge.BalloonTipClicked += (s, e) => Goster();
            simge.Visible = true;
            saat.Tick += (s, e) => { SaatYolla(); GuncellemeZamani(); };
            // Uykudan kalkınca saatin ilk vuruşu beklenmesin.
            SystemEvents.PowerModeChanged += Uyku;
        }

        void Uyku(object kim, PowerModeChangedEventArgs e)
        {
            if (e.Mode == PowerModes.Resume && IsHandleCreated) BeginInvoke(new Action(SaatYolla));
        }

        /// <summary>Kullanıcı pencereyi görebiliyor mu? Ekranlar bunu kendileri bilemez: pencere gizlenince WebView2 sayfaya haber vermiyor.</summary>
        bool Gorunuyor => Visible && WindowState != FormWindowState.Minimized;
        void SaatYolla() => Yolla(new { @is = "saat", gorunuyor = Gorunuyor });

        static bool Koyu()
        {
            using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"))
                return k?.GetValue("AppsUseLightTheme") is int acik && acik == 0;
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            Baslik(Koyu());
            if (web.CoreWebView2 == null && !basladi) Baslat();
        }

        void Baslik(bool koyu)
        {
            int d = koyu ? 1 : 0;
            DwmSetWindowAttribute(Handle, 20, ref d, 4); // Eski Windows'ta etkisizdir.
        }

        /// <summary>Arka planda başlarken pencere hiç görünmez.</summary>
        protected override void SetVisibleCore(bool gorunur) => base.SetVisibleCore(gorunur && !gizli);

        bool basladi;
        async void Baslat()
        {
            basladi = true;
            try
            {
                web.DefaultBackgroundColor = BackColor;
                var ortam = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Yerler.Veri, "web"),
                    new CoreWebView2EnvironmentOptions
                    {
                        Language = "tr",
#if DENEME // Yalnızca test/kurulum için derlenen sürümde.
                        AdditionalBrowserArguments = "--remote-debugging-port=9222",
#endif
                    });
                await web.EnsureCoreWebView2Async(ortam);
            }
            catch (WebView2RuntimeNotFoundException)
            {
                if (MessageBox.Show("Dosely için Microsoft'un WebView2 parçası gerekiyor, bu bilgisayarda yok.\n\nİndirme sayfası açılsın mı? Kurduktan sonra Dosely'yi yeniden aç.",
                    "Dosely", MessageBoxButtons.YesNo, MessageBoxIcon.Information) == DialogResult.Yes) Ac("https://go.microsoft.com/fwlink/p/?LinkId=2124703");
                Cik();
                return;
            }
            catch (Exception e)
            {
                MessageBox.Show("Dosely açılamadı. Bilgisayarı yeniden başlatıp tekrar dene.\n\n" + e.Message, "Dosely", MessageBoxButtons.OK, MessageBoxIcon.Error);
                Cik();
                return;
            }
            var c = web.CoreWebView2;
            c.Settings.AreDefaultContextMenusEnabled = true;
            c.Settings.IsStatusBarEnabled = false;
            c.Settings.IsZoomControlEnabled = true;
            c.Settings.AreDevToolsEnabled = false;
            c.Settings.AreHostObjectsAllowed = false;
            c.Settings.IsPasswordAutosaveEnabled = false;
            c.Settings.IsGeneralAutofillEnabled = false;
            c.SetVirtualHostNameToFolderMapping(Konak, Path.Combine(Application.StartupPath, "web"), CoreWebView2HostResourceAccessKind.DenyCors);
            c.NavigationStarting += (s, e) => { if (!e.Uri.StartsWith(Kok, StringComparison.Ordinal)) e.Cancel = true; hazir = false; };
            c.NewWindowRequested += (s, e) => e.Handled = true;
            c.PermissionRequested += (s, e) => e.State = e.PermissionKind == CoreWebView2PermissionKind.ClipboardRead ? CoreWebView2PermissionState.Default : CoreWebView2PermissionState.Deny;
            c.WebMessageReceived += (s, e) => { if (e.Source.StartsWith(Kok, StringComparison.Ordinal)) Gelen(e.WebMessageAsJson); };
            c.ProcessFailed += (s, e) =>
            {
                if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited) c.Reload();
                else if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.BrowserProcessExited) BeginInvoke(new Action(YenidenBaslat));
            };
            c.Navigate(Kok + "index.html");
            saat.Start();
        }

        void YenidenBaslat()
        {
            if (cikiliyor) return;
            Process.Start(new ProcessStartInfo(Application.ExecutablePath, (Visible ? "ac" : "--arka") + " --bekle") { UseShellExecute = false });
            Cik();
        }

        void Yolla(object ileti)
        {
            if (hazir) web.CoreWebView2.PostWebMessageAsJson(json.Serialize(ileti));
            else if (bekleyen.Count < 50 && !(ileti.GetType().GetProperty("is")?.GetValue(ileti) as string == "saat")) bekleyen.Add(ileti);
        }

        /// <summary>İkinci kopyadan ya da bildirim düğmesinden gelen istek.</summary>
        public void Istek(string istek)
        {
            if (istek == "ac") Goster();
            else if (istek == "--kapat") Cik();
            else if (istek.StartsWith(Yerler.Adres + ":", StringComparison.OrdinalIgnoreCase))
            {
                string deger = Uri.UnescapeDataString(istek.Substring(Yerler.Adres.Length + 1)).Trim('/');
                Yolla(new { @is = "dugme", deger });
            }
        }

        string sonErteleme = "";
        DateTime ertelemeAni;
        /// <summary>Bildirimdeki Ertele düğmesi. Windows aynı basışı iki yoldan bildirebilir.</summary>
        public void Ertele(string is_, string sure)
        {
            string deger = is_ + "/" + sure;
            if (deger == sonErteleme && DateTime.UtcNow - ertelemeAni < TimeSpan.FromSeconds(5)) return;
            sonErteleme = deger;
            ertelemeAni = DateTime.UtcNow;
            Yolla(new { @is = "dugme", deger });
        }

        void Gelen(string metin)
        {
            var m = json.DeserializeObject(metin) as Dictionary<string, object>;
            if (m == null) return;
            switch (Yazi(m, "is"))
            {
                case "hazir":
                    hazir = true;
                    BilgiYolla();
                    guncelleme.Yolla = Yolla;
                    guncelleme.Bildir();
                    KurulduysaSoyle();
                    foreach (object b in bekleyen.ToArray()) Yolla(b);
                    bekleyen.Clear();
                    break;
                case "bildirim":
                    if (!Bildirimler.Goster(m)) simge.ShowBalloonTip(10000, Yazi(m, "baslik"), Yazi(m, "metin") is var y && y != "" ? y : " ", ToolTipIcon.None);
                    break;
                case "bildirimSil": Bildirimler.Sil(Yazi(m, "id")); break;
                case "bildirimAyari": Ac("ms-settings:notifications"); break;
                case "one": Goster(); break;
                case "tema": Baslik(m.TryGetValue("koyu", out object k) && k is true); break;
                case "ac":
                    if (Yazi(m, "adres").StartsWith("https://", StringComparison.Ordinal)) Ac(Yazi(m, "adres"));
                    break;
                case "otomatik": Yerler.Otomatik = m.TryGetValue("acik", out object a) && a is true; break;
                case "masaustu": Yolla(new { @is = "masaustu", oldu = MasaustuSimgesi() }); break;
                case "google":
                    try { Ac(Giris.Baslat(Path.Combine(Application.StartupPath, "web"), t => BeginInvoke(new Action(() => GoogleGeldi(t))))); }
                    catch (Exception e) { MessageBox.Show(this, "Giriş sayfası açılamadı.\n\n" + e.Message, "Dosely"); }
                    break;
                case "guncellemeBak": sonBakis = DateTime.UtcNow; guncelleme.Bak(true); break;
                case "guncelle": guncelleme.Kur(Cik); break;
                // Ekranlar, yakında hatırlatma olmadığını söyledi. Açık pencere kullanıcının elinden alınmaz.
                case "guncelleArkada": if (!Gorunuyor) guncelleme.Kur(Cik, () => !Gorunuyor); break;
                case "otoGuncelleme":
                    Yerler.OtoGuncelleme = m.TryGetValue("acik", out object g) && g is true;
                    if (Yerler.OtoGuncelleme) guncelleme.Bak(false);
                    break;
            }
        }

        /// <summary>Başlat menüsündeki kısayolu kopyalar: uygulama kimliği de onunla gelir.</summary>
        static bool MasaustuSimgesi()
        {
            try { File.Copy(Yerler.Kisayol, Yerler.MasaustuKisayolu, true); return true; }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException) { return false; }
        }

        void GoogleGeldi(string metin)
        {
            var m = json.DeserializeObject(metin) as Dictionary<string, object>;
            if (m != null) Yolla(new { @is = "googleGiris", idToken = Yazi(m, "idToken"), accessToken = Yazi(m, "accessToken") });
        }

        void BilgiYolla() => Yolla(new { @is = "bilgi", surum = Program.Surum, otomatik = Yerler.Otomatik, otoGuncelleme = Yerler.OtoGuncelleme, bildirimAcik = Bildirimler.Acik });

        internal static string Yazi(Dictionary<string, object> m, string ad) => m.TryGetValue(ad, out object d) && d is string s ? s : "";

        static void Ac(string adres)
        {
            try { Process.Start(new ProcessStartInfo(adres) { UseShellExecute = true }); }
            catch (System.ComponentModel.Win32Exception) { MessageBox.Show("Tarayıcı açılamadı. Şu adresi tarayıcına yaz:\n\n" + adres, "Dosely"); }
        }

        /// <summary>Kendiliğinden kurulan sürüm bir kez haber verilir.</summary>
        static void KurulduysaSoyle()
        {
            if (Yerler.OtoDenenen != Program.Surum) return;
            Yerler.OtoDenenen = "";
            Bildirimler.Goster(new Dictionary<string, object> { ["id"] = "surum", ["baslik"] = "Dosely " + Program.Surum + " kuruldu", ["metin"] = "Neler değiştiğini görmek için tıkla.", ["tikla"] = "ac/guncelleme" });
        }

        void GuncellemeZamani()
        {
            if (!hazir || DateTime.UtcNow - sonBakis < TimeSpan.FromHours(12)) return;
            sonBakis = DateTime.UtcNow;
            guncelleme.Bak(false);
        }

        void Goster()
        {
            if (gizli)
            {
                gizli = false;
                BoyuAl();
            }
            Show();
            if (WindowState == FormWindowState.Minimized) WindowState = FormWindowState.Normal;
            Activate();
            BilgiYolla(); // Bildirim izni o arada değişmiş olabilir.
        }

        void Cik()
        {
            cikiliyor = true;
            Close();
            Application.Exit();
        }

        protected override void OnLoad(EventArgs e)
        {
            base.OnLoad(e);
            BoyuAl();
        }

        bool boyAlindi;
        void BoyuAl()
        {
            if (boyAlindi) return;
            boyAlindi = true;
            var ekran = Screen.FromControl(this).WorkingArea; // Küçük ekranda taşmasın.
            if (Width > ekran.Width || Height > ekran.Height)
                Bounds = new Rectangle(ekran.Location, new Size(Math.Min(Width, ekran.Width), Math.Min(Height, ekran.Height)));
            using (var k = Registry.CurrentUser.OpenSubKey(Yerler.AyarAnahtari))
            {
                int[] p = (k?.GetValue("Pencere") as string ?? "").Split(',').Select(x => int.TryParse(x, out int n) ? n : -99999).ToArray();
                if (p.Length != 5 || p.Contains(-99999)) return;
                var yer = new Rectangle(p[0], p[1], p[2], p[3]);
                // Ekran çıkarılmış olabilir: başlık çubuğu görünmüyorsa eski yer kullanılmaz.
                if (!Screen.AllScreens.Any(x => x.WorkingArea.IntersectsWith(new Rectangle(yer.X + 40, yer.Y, Math.Max(1, yer.Width - 80), 30)))) return;
                StartPosition = FormStartPosition.Manual;
                Bounds = yer;
                if (p[4] == 1) WindowState = FormWindowState.Maximized;
            }
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (boyAlindi)
            {
                var y = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
                using (var k = Registry.CurrentUser.CreateSubKey(Yerler.AyarAnahtari))
                {
                    k.SetValue("Pencere", $"{y.X},{y.Y},{y.Width},{y.Height},{(WindowState == FormWindowState.Maximized ? 1 : 0)}");
                    if (e.CloseReason == CloseReason.UserClosing && !cikiliyor && k.GetValue("ArkaAnlatildi") == null)
                    {
                        k.SetValue("ArkaAnlatildi", 1);
                        simge.ShowBalloonTip(10000, "Dosely açık kalıyor", "Hatırlatmalar için saatin yanında çalışır. Kapatmak için simgesine sağ tıkla.", ToolTipIcon.None);
                    }
                }
            }
            if (e.CloseReason == CloseReason.UserClosing && !cikiliyor)
            {
                e.Cancel = true;
                Hide();
                return;
            }
            base.OnFormClosing(e);
        }

        protected override void Dispose(bool hepsi)
        {
            if (hepsi)
            {
                SystemEvents.PowerModeChanged -= Uyku;
                saat.Dispose();
                simge.Visible = false;
                simge.Dispose();
            }
            base.Dispose(hepsi);
        }
    }
}
