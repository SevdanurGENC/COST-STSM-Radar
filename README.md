<div align="center">

# 🇪🇺 COST STSM Radar

**Tracks Short-Term Scientific Missions (STSMs), conference grants and training schools in the COST Actions I follow.**<br>
**Takip ettiğim COST Action'lardaki STSM, konferans hibesi ve eğitim okulu çağrılarını izler.**

[English](#english) · [Türkçe](#türkçe)

<img src="screenshots/calls.png" alt="Calls" width="62%"> <img src="screenshots/mobile-dark.png" alt="Mobile, dark mode" width="23%">

<sub>Screenshots show sample data · Ekran görüntüleri örnek veridir</sub>

</div>

---

## English

COST Actions announce their STSM and grant calls on their own pages, a few times a year. There is no central list. This bot checks those pages twice a day, finds new calls, reads the deadline and grant amount, and notices when a grants section changes. New calls arrive on Telegram, and everything is shown on a GitHub Pages dashboard.

| Tab | What it shows |
|---|---|
| **Calls** | Open calls from my Actions, filterable by Action and type (STSM, conference grant, training school, virtual mobility). Deadline countdown, amount, and a glow for anything new since the last visit. Calls from other Actions found on cost.eu are optional. |
| **My Actions** | Membership status, my working groups, proposing country, grant holder, number of countries on the Management Committee, whether Türkiye is represented, links, and whether each page could be read. |
| **How to apply** | The STSM process in seven steps. |
| **Bot** | Last run, scan log, page health. |

**How it works:** GitHub Actions runs `bot/run.mjs` at 09:17 and 18:17 (Türkiye time). Results go to `docs/data.json` and the dashboard in `docs/` is published with GitHub Pages. The Telegram token and chat ID live only in GitHub Secrets.

**Make it yours:** edit `bot/config.json` to add or remove Actions, add pages to scan, or change a membership status (`applied` → `member`). Setup steps (in Turkish) are in [KURULUM.md](KURULUM.md).

---

## Türkçe

COST Action'ları STSM ve hibe çağrılarını yılda birkaç kez, kendi sayfalarında duyurur; hepsini toplayan merkezî bir liste yoktur. Bu bot o sayfaları günde iki kez kontrol eder, yeni çağrıları bulur, son tarihi ve hibe tutarını okur, hibe bölümünde bir değişiklik olunca fark eder. Yeni çağrılar Telegram'a gelir; hepsi GitHub Pages panosunda görünür.

| Sekme | Ne gösterir |
|---|---|
| **Çağrılar** | Action'larımdaki açık çağrılar. Action'a ve türe göre süzülebilir (STSM, konferans hibesi, eğitim okulu, sanal hareketlilik). Kalan gün, tutar ve son ziyaretten beri yeni olanlar parlar. cost.eu'da bulunan diğer Action'ların çağrıları isteğe bağlı. |
| **Action'larım** | Üyelik durumu, çalışma gruplarım, öneren ülke, hibe yöneticisi kurum, Yönetim Komitesi'ndeki ülke sayısı, Türkiye'nin komitede olup olmadığı, bağlantılar ve her sayfanın okunup okunamadığı. |
| **Nasıl başvurulur?** | STSM süreci yedi adımda. |
| **Bot** | Son tarama, tarama günlüğü, sayfa durumu. |

**Nasıl çalışır:** GitHub Actions `bot/run.mjs` dosyasını her gün 09:17 ve 18:17'de çalıştırır. Sonuçlar `docs/data.json` dosyasına yazılır, `docs/` klasöründeki pano GitHub Pages ile yayınlanır. Telegram token'ı ve sohbet kimliği sadece GitHub Secrets'ta durur, depoda yoktur.

**Kendine göre ayarla:** Action eklemek/çıkarmak, taranacak sayfa eklemek ya da üyelik durumunu değiştirmek (`applied` → `member`) için `bot/config.json` dosyasını düzenle. Kurulum adımları: [KURULUM.md](KURULUM.md).

---

<div align="center"><sub>MIT License · Sevdanur Genç · Balıkesir University, Department of Computer Engineering</sub></div>
