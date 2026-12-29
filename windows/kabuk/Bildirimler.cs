using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Security;
using System.Text;
using System.Text.RegularExpressions;
using Windows.Data.Xml.Dom;
using Windows.UI.Notifications;

namespace Dosely
{
    /// <summary>
    /// Windows bildirimleri. Düğmeler dosely-pc: adresini açar; böylece bildirim, uygulama kapanıp açılsa da çalışır.
    /// Yalnız süre seçilen düğme (Ertele) doğrudan uygulamaya gelir, bkz. BildirimAlici.
    /// </summary>
    static class Bildirimler
    {
        const string Grup = "dosely";
        public const string SureAdi = "sure";
        /// <summary>Ekrandakiler tutulur: bırakılan bildirimin düğmesi haber vermez.</summary>
        static readonly Dictionary<string, ToastNotification> acik = new Dictionary<string, ToastNotification>();
        static string Resimler => Path.Combine(Yerler.Veri, "bildirim");

        /// <summary>Windows ayarlarında açık mı? Bilinmiyorsa açık sayılır.</summary>
        public static bool Acik
        {
            get
            {
                try { return ToastNotificationManager.CreateToastNotifier(Yerler.Kimlik).Setting == NotificationSetting.Enabled; }
                catch (Exception) { return true; }
            }
        }

        static bool Duruyor(string id) => ToastNotificationManager.History.GetHistory(Yerler.Kimlik).Any(b => b.Tag == id && b.Group == Grup);

        /// <summary>"guncelle": yalnız hâlâ duran bildirimi, sessizce değiştirir.</summary>
        /// <returns>Windows bildirimi kabul etmediyse false</returns>
        public static bool Goster(Dictionary<string, object> m)
        {
            bool guncelle = m.TryGetValue("guncelle", out object g) && g is true;
            try
            {
                if (guncelle && !Duruyor(Pencere.Yazi(m, "id"))) return true;
                var x = new XmlDocument();
                x.LoadXml(Metin(m));
                var b = new ToastNotification(x) { Tag = Pencere.Yazi(m, "id"), Group = Grup, ExpirationTime = DateTimeOffset.Now.AddHours(12) };
                b.Activated += Basildi;
                ToastNotificationManager.CreateToastNotifier(Yerler.Kimlik).Show(b);
                acik[b.Tag] = b;
                return true;
            }
            catch (Exception) { return guncelle; } // WinRT hataları türsüz gelir.
        }

        /// <summary>Windows düğmeyi BildirimAlici'ye de iletir; iki kez gelen istek Pencere'de ayıklanır.</summary>
        static void Basildi(ToastNotification b, object olay)
        {
            if (olay is ToastActivatedEventArgs e && e.Arguments.StartsWith("ertele/", StringComparison.Ordinal))
                BildirimAlici.Gelen?.Invoke(e.Arguments, e.UserInput.TryGetValue(SureAdi, out object s) ? s as string ?? "" : "");
        }

        static string Metin(Dictionary<string, object> m)
        {
            string E(string s) => SecurityElement.Escape(new string(s.Where(c => c >= ' ' || c == '\n').ToArray()));
            string A(string ne) => E(Yerler.Adres + ":" + ne);
            bool kalici = m.TryGetValue("kalici", out object k) && k is true;
            var s = new StringBuilder("<toast activationType=\"protocol\" launch=\"").Append(A(Pencere.Yazi(m, "tikla"))).Append('"');
            // "reminder": cevaplanana kadar ekranda kalır, sesi bir kez çalar.
            if (kalici) s.Append(" scenario=\"reminder\"");
            s.Append("><visual><binding template=\"ToastGeneric\">");
            string resim = ResimYaz(m);
            if (resim != null) s.Append("<image placement=\"hero\" src=\"").Append(E(new Uri(resim).AbsoluteUri)).Append("\"/>");
            s.Append("<text>").Append(E(Pencere.Yazi(m, "baslik"))).Append("</text>");
            if (Pencere.Yazi(m, "metin") != "") s.Append("<text>").Append(E(Pencere.Yazi(m, "metin"))).Append("</text>");
            if (Pencere.Yazi(m, "alt") != "") s.Append("<text placement=\"attribution\">").Append(E(Pencere.Yazi(m, "alt"))).Append("</text>");
            s.Append("</binding></visual><actions>");
            if (m.TryGetValue("sureler", out object l) && l is object[] sureler && sureler.Length > 0)
            {
                s.Append("<input id=\"" + SureAdi + "\" type=\"selection\" defaultInput=\"").Append(E(Pencere.Yazi(m, "sure"))).Append("\">");
                foreach (var g in sureler.OfType<Dictionary<string, object>>())
                    s.Append("<selection id=\"").Append(E(Pencere.Yazi(g, "dk"))).Append("\" content=\"").Append(E(Pencere.Yazi(g, "yazi"))).Append("\"/>");
                s.Append("</input>");
            }
            if (m.TryGetValue("dugmeler", out object d) && d is object[] dugmeler)
                foreach (var g in dugmeler.OfType<Dictionary<string, object>>())
                {
                    string is_ = Pencere.Yazi(g, "is");
                    bool sureli = is_.StartsWith("ertele/", StringComparison.Ordinal);
                    s.Append("<action activationType=\"").Append(sureli ? "foreground" : "protocol").Append("\" content=\"").Append(E(Pencere.Yazi(g, "yazi")))
                        .Append("\" arguments=\"").Append(sureli ? E(is_) : A(is_)).Append("\"/>");
                }
            return s.Append("</actions><audio src=\"ms-winsoundevent:Notification.").Append(kalici ? "Reminder" : "Default").Append(m.TryGetValue("guncelle", out object y) && y is true ? "\" silent=\"true" : "").Append("\"/></toast>").ToString();
        }

        static string ResimYaz(Dictionary<string, object> m)
        {
            if (!(m.TryGetValue("resim", out object r) && r is Dictionary<string, object> v)) return null;
            string ad = Pencere.Yazi(v, "ad");
            if (!Regex.IsMatch(ad, @"^[A-Za-z0-9_-]+\.(jpg|png)$")) return null;
            try
            {
                Directory.CreateDirectory(Resimler);
                foreach (var f in new DirectoryInfo(Resimler).GetFiles()) if (f.LastWriteTimeUtc < DateTime.UtcNow.AddDays(-2)) f.Delete();
                string yol = Path.Combine(Resimler, ad);
                File.WriteAllBytes(yol, Convert.FromBase64String(Pencere.Yazi(v, "veri")));
                return yol;
            }
            catch (Exception e) when (e is IOException || e is UnauthorizedAccessException || e is FormatException) { return null; }
        }

        public static void Sil(string id)
        {
            acik.Remove(id);
            try { ToastNotificationManager.History.Remove(id, Grup, Yerler.Kimlik); }
            catch (Exception) { } // Zaten kapatılmış.
        }

        public static void HepsiniSil()
        {
            try { ToastNotificationManager.History.Clear(Yerler.Kimlik); }
            catch (Exception) { }
        }
    }
}
