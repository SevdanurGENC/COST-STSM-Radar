# Kurulum rehberi

Postdoc Radarı'nı kurduğun adımların neredeyse aynısı. Toplam 10–15 dakika sürer.

## 1. Yeni depo oluştur
1. GitHub'da sağ üstteki **+ → New repository**.
2. **Repository name:** `COST-STSM-Radar` (istediğin adı verebilirsin).
3. **Public** seç (GitHub Pages'in ücretsiz olması için). README ekleme kutusunu **boş bırak**.
4. **Create repository**.

## 2. Dosyaları yükle
1. Zip'i bilgisayarında aç.
2. Depo sayfasında **uploading an existing file** bağlantısına tıkla ve klasörün **içindekileri** sürükle.
3. ⚠️ `.github` klasörü gizli olduğu için çoğu zaman yüklenmez. Yüklenmediyse:
   - Depoda **Add file → Create new file**.
   - Dosya adı kutusuna tam olarak `.github/workflows/scan.yml` yaz.
   - Zip'teki `scan.yml` dosyasının içeriğini kopyalayıp yapıştır ve **Commit changes**.
4. Kontrol: depoda `bot`, `docs`, `.github`, `package.json`, `package-lock.json` görünmeli.

## 3. Telegram anahtarlarını ekle
Postdoc Radarı'nda kullandığın **aynı bot ve aynı sohbet kimliği** olabilir; mesajlar aynı sohbete gelir.
1. **Settings → Secrets and variables → Actions → New repository secret**.
2. `TELEGRAM_BOT_TOKEN` → bot token'ın.
3. `TELEGRAM_CHAT_ID` → sohbet kimliğin.

> Bu değerler sadece GitHub Secrets'ta durur. Depodaki hiçbir dosyada anahtar yok; depo public olsa da güvende.

İstersen ayrı bir sohbet için BotFather'dan yeni bir bot da açabilirsin; adımlar Postdoc Radarı'ndakiyle aynı.

## 4. Botun yazma iznini aç
**Settings → Actions → General → Workflow permissions → Read and write permissions → Save**.

## 5. GitHub Pages'i aç
**Settings → Pages → Build and deployment → Source: GitHub Actions**.

## 6. İlk taramayı başlat
1. **Actions** sekmesi → soldan **COST STSM taraması** → **Run workflow**.
2. Önce **"Sadece Telegram bağlantısını test et"** kutusunu işaretleyip çalıştır; Telegram'a "bağlantı çalışıyor" mesajı gelmeli.
3. Sonra kutuyu boş bırakıp tekrar **Run workflow**. Birkaç dakika sonra:
   - Telegram'a ilk tarama özeti gelir (açık çağrı varsa).
   - Pano şu adreste açılır: `https://<kullanıcı-adın>.github.io/COST-STSM-Radar/`

## 7. Günlük kullanım
- Bot her gün **09:17 ve 18:17**'de kendiliğinden çalışır.
- **Üyeliğin onaylanınca:** `bot/config.json` dosyasını aç (kalem simgesi) ve ilgili Action'da `"status": "applied"` → `"status": "member"` yap, **Commit changes**. Pano kendini günceller.
- **Yeni bir Action'a katıldıysan:** `actions` listesindeki bir bloğu kopyala; `code`, `acronym`, `title`, `links` ve `pages` alanlarını doldur.
- **Bir Action'ın kendi sitesi ya da hibe sayfası açılırsa** (ör. MigrAInet henüz site açmadı): adresini o Action'ın `pages` listesine ekle.

## Sorun giderme
| Belirti | Ne yapmalı |
|---|---|
| Actions'ta kırmızı çarpı, "Permission denied" | 4. adımı kontrol et. |
| Bot bölümünde bazı sayfalar kırmızı ("HTTP 403") | O site GitHub sunucularını engelliyor olabilir. Diğer sayfalar ve cost.eu genelde çalışır; bir sonraki taramada tekrar dener. |
| Telegram mesajı gelmiyor | Actions günlüğünde "Telegram hatası" satırına bak: "chat not found" ise sohbet kimliği yanlış ya da bota /start yazılmamış. |
| Pano "Bot henüz çalışmadı" diyor | 6. adımdaki taramayı çalıştır; bittiğinde sayfayı yenile. |
| Gereksiz bildirim geliyor | `bot/config.json` → `telegram.notifyPageChanges` değerini `false` yap (sadece gerçek çağrılar gelir). |

## Yerelde test (isteğe bağlı)
```bash
npm install
npm test                    # ağa çıkmadan örnek sayfalarla testler
node bot/run.mjs --dry-run  # gerçek tarama, dosyaya yazmadan
```
