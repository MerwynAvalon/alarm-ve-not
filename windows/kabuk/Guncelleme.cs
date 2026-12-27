using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

namespace Dosely
{
    /// <summary>Yeni sürümü Android uygulamasıyla aynı depodan bulur ve kurar.</summary>
    sealed class Guncelleme
    {
#if DENEME // Yayınlamadan önce test/kurulum içindeki dosyalarla denenir.
        const string Depo = "https://raw.githubusercontent.com/MerwynAvalon/alarm-ve-not/claude/project-thread-xsvl4d/windows/indir/";
#else
        const string Depo = "https://raw.githubusercontent.com/MerwynAvalon/alarm-ve-not/main/";
#endif
        static readonly HttpClient ag = new HttpClient { Timeout = TimeSpan.FromMinutes(5) };
        public Action<object> Yolla = _ => { };
        string ad = "", notlar = "", dosya = "", ozet = "";
        bool suruyor;

        public void Bildir(string durum = "") => Yolla(new { @is = "guncelleme", yeni = ad == "" ? null : new { ad, notlar }, durum });

        /// <param name="soruldu">kullanıcı istediyse sonuç her durumda yazılır</param>
        public async void Bak(bool soruldu)
        {
            if (suruyor) return;
            suruyor = true;
            if (soruldu) Bildir("Bakılıyor…");
            try
            {
                using (var y = await ag.GetAsync(Depo + "windows.json"))
                {
                    if (y.StatusCode == System.Net.HttpStatusCode.NotFound) { if (soruldu) Bildir("Dosely güncel."); return; }
                    y.EnsureSuccessStatusCode();
                    var m = new JavaScriptSerializer().DeserializeObject(await y.Content.ReadAsStringAsync()) as Dictionary<string, object>;
                    string s = m == null ? "" : Pencere.Yazi(m, "surum");
                    if (!Version.TryParse(s, out var yeni)) throw new InvalidDataException();
                    if (yeni <= Version.Parse(Program.Surum)) { ad = ""; if (soruldu) Bildir("Dosely güncel."); return; }
                    if (!Regex.IsMatch(Pencere.Yazi(m, "dosya"), @"^[A-Za-z0-9._-]+\.exe$")) throw new InvalidDataException();
                    ad = s;
                    notlar = Pencere.Yazi(m, "notlar");
                    dosya = Pencere.Yazi(m, "dosya");
                    ozet = Pencere.Yazi(m, "sha256");
                    Bildir();
                }
            }
            catch (Exception e) when (Beklenen(e)) { if (soruldu) Bildir("Bakılamadı. İnternetini kontrol edip yeniden dene."); }
            finally { suruyor = false; }
        }

        public async void Kur(Action cik)
        {
            if (suruyor || ad == "") return;
            suruyor = true;
            Bildir("İndiriliyor…");
            try
            {
                byte[] b = await ag.GetByteArrayAsync(Depo + dosya);
                using (var h = SHA256.Create())
                    if (!string.Equals(BitConverter.ToString(h.ComputeHash(b)).Replace("-", ""), ozet, StringComparison.OrdinalIgnoreCase)) throw new InvalidDataException();
                string klasor = Path.Combine(Path.GetTempPath(), "Dosely-" + Guid.NewGuid().ToString("N"));
                Directory.CreateDirectory(klasor);
                string yol = Path.Combine(klasor, dosya);
                File.WriteAllBytes(yol, b);
                Process.Start(new ProcessStartInfo(yol, "--guncelle") { UseShellExecute = false, WorkingDirectory = klasor });
                cik();
            }
            catch (Exception e) when (Beklenen(e) || e is System.ComponentModel.Win32Exception) { Bildir("Güncellenemedi. Daha sonra yeniden dene."); }
            finally { suruyor = false; }
        }

        static bool Beklenen(Exception e) => e is HttpRequestException || e is TaskCanceledException || e is IOException || e is ArgumentException || e is InvalidDataException || e is UnauthorizedAccessException;
    }
}
