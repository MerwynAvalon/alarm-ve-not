using System;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Security.Cryptography;
using System.Text;
using System.Threading;

namespace Dosely
{
    /// <summary>
    /// Google girişi için kısa süreli yerel sayfa. Google uygulama içi tarayıcıya izin vermediğinden giriş, bilgisayarın kendi
    /// tarayıcısında http://localhost adresinde yapılır (Firebase bu adrese izinlidir). Sayfa yalnızca bu bilgisayardan ve
    /// yalnızca tahmin edilemeyen yolu bilen tarafından açılabilir.
    /// </summary>
    sealed class Giris
    {
        static Giris suren;
        readonly TcpListener dort = new TcpListener(IPAddress.Loopback, 0);
        TcpListener alti;
        readonly string klasor, yol;
        readonly Action<string> bitti;
        int port;
        Timer sure;

        Giris(string klasor, Action<string> bitti)
        {
            this.klasor = klasor;
            this.bitti = bitti;
            var b = new byte[24];
            using (var r = RandomNumberGenerator.Create()) r.GetBytes(b);
            yol = "/" + BitConverter.ToString(b).Replace("-", "").ToLowerInvariant() + "/";
        }

        /// <summary>@return tarayıcıda açılacak adres</summary>
        public static string Baslat(string klasor, Action<string> bitti)
        {
            suren?.Dur();
            suren = new Giris(klasor, bitti);
            return suren.Ac();
        }

        string Ac()
        {
            dort.Start();
            port = ((IPEndPoint)dort.LocalEndpoint).Port;
            Kabul(dort);
            try // Tarayıcı "localhost" için önce IPv6 deneyebilir.
            {
                alti = new TcpListener(IPAddress.IPv6Loopback, port);
                alti.Start();
                Kabul(alti);
            }
            catch (SocketException) { alti = null; }
            sure = new Timer(_ => Dur(), null, TimeSpan.FromMinutes(10), Timeout.InfiniteTimeSpan);
            return $"http://localhost:{port}{yol}";
        }

        void Dur()
        {
            sure?.Dispose();
            dort.Stop();
            alti?.Stop();
        }

        void Kabul(TcpListener d) => new Thread(() =>
        {
            while (true)
            {
                TcpClient c;
                try { c = d.AcceptTcpClient(); }
                catch (Exception e) when (e is SocketException || e is ObjectDisposedException || e is InvalidOperationException) { return; }
                ThreadPool.QueueUserWorkItem(_ =>
                {
                    using (c) try { Yanitla(c); } catch (Exception e) when (e is IOException || e is SocketException || e is ObjectDisposedException) { }
                });
            }
        }) { IsBackground = true }.Start();

        void Yanitla(TcpClient c)
        {
            c.ReceiveTimeout = c.SendTimeout = 10000;
            var a = c.GetStream();
            var gelen = new MemoryStream();
            var parca = new byte[8192];
            int bas = -1;
            while (bas < 0)
            {
                int n = a.Read(parca, 0, parca.Length);
                if (n == 0 || gelen.Length > 64 * 1024) return;
                gelen.Write(parca, 0, n);
                bas = Encoding.ASCII.GetString(gelen.GetBuffer(), 0, (int)gelen.Length).IndexOf("\r\n\r\n", StringComparison.Ordinal);
            }
            string[] satirlar = Encoding.ASCII.GetString(gelen.GetBuffer(), 0, bas).Split(new[] { "\r\n" }, StringSplitOptions.None);
            string[] ilk = satirlar[0].Split(' ');
            int boy = 0;
            string konak = "", koken = "";
            foreach (string s in satirlar)
            {
                int i = s.IndexOf(':');
                if (i < 0) continue;
                string ad = s.Substring(0, i).ToLowerInvariant(), deger = s.Substring(i + 1).Trim();
                if (ad == "content-length") int.TryParse(deger, out boy);
                else if (ad == "host") konak = deger;
                else if (ad == "origin") koken = deger;
            }
            if (ilk.Length < 2 || konak != "localhost:" + port || !ilk[1].StartsWith(yol, StringComparison.Ordinal)) { Yaz(a, "404 Not Found", "text/plain", new byte[0]); return; }
            string ne = ilk[1].Substring(yol.Length);
            if (ilk[0] == "GET" && ne == "") Yaz(a, "200 OK", "text/html; charset=utf-8", File.ReadAllBytes(Path.Combine(klasor, "giris.html")));
            else if (ilk[0] == "GET" && ne == "giris.js") Yaz(a, "200 OK", "text/javascript; charset=utf-8", File.ReadAllBytes(Path.Combine(klasor, "giris.js")));
            else if (ilk[0] == "POST" && ne == "bitti" && koken == "http://localhost:" + port && boy > 0 && boy <= 64 * 1024)
            {
                while (gelen.Length < bas + 4 + boy)
                {
                    int n = a.Read(parca, 0, parca.Length);
                    if (n == 0) return;
                    gelen.Write(parca, 0, n);
                }
                string metin = Encoding.UTF8.GetString(gelen.GetBuffer(), bas + 4, boy);
                Yaz(a, "200 OK", "text/plain", new byte[0]);
                bitti(metin);
                Dur();
            }
            else Yaz(a, "404 Not Found", "text/plain", new byte[0]);
        }

        static void Yaz(Stream a, string durum, string tur, byte[] govde)
        {
            byte[] bas = Encoding.ASCII.GetBytes($"HTTP/1.1 {durum}\r\nContent-Type: {tur}\r\nContent-Length: {govde.Length}\r\nCache-Control: no-store\r\n"
                + "X-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n");
            a.Write(bas, 0, bas.Length);
            a.Write(govde, 0, govde.Length);
            a.Flush();
        }
    }
}
