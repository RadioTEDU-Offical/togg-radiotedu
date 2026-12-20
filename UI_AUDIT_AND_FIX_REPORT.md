# RadioTEDU Togg Kokpit Demo — UI Hata Denetimi ve Otomotiv UX İyileştirme Raporu

**Tarih:** 19 Aralık 2026  
**Kapsam:** 10 gerçek tarayıcı ekran görüntüsü (`1440×820` taban görünüm, `Togg 29" 1920×720`, `Kompakt 1024×600`, Gece/Gündüz temaları, `Park (P)` / `Sürüş (D)` modları) ve DOM/erişilebilirlik denetimi.  
**Hedef:** Tespit edilen tüm UI bug’larını gidermek ve arayüzü otomotiv sürüş güvenliği / konfor standartlarına uyumlu hale getirmek.

---

## 1. Otomotiv HMI, Sürüş Güvenliği ve Konfor Kriterleri

Web araştırmasından (Android Automotive OS, Apple CarPlay HIG, NHTSA 2-Saniye Kuralı, ISO 15007) elde edilen ve doğrudan arayüze uygulanacak kriterler:

| Standart / Kaynak | Kriter | Uygulamadaki Karşılığı |
|---|---|---|
| **Android Automotive OS (AAOS)** | Minimum **`76×76 dp`** dokunma hedefi, `4 dp` ızgara, yüksek okunaklı tipografi (`14px+` ikincil, `18–24px+` ana metin), `4.5:1` WCAG AA kontrast | Küçük `28px–44px` butonları büyütmek (`44–64px+` ikincil, `72–84px` ana medya tuşları), `10–11px` mikro yazıları kaldırmak |
| **Apple CarPlay HIG & NHTSA 2-Saniye Kuralı** | Tek bakışta kavranabilirlik (*glanceability*), `Sürüş (D)` modunda klavye/arama/uzun açıklama/derin liste kilidi | `Sürüş (D)` modunda podcast listesini **4 bölümle sınırlamak**, `Hi-Fi FLAC` kilidinin nedenini açıkça göstermek |
| **Sarsıntılı Yol Ergonomisi (Fitts Yasası)** | Hareketli araçta hassas slider sürüklemek zordur | Tüm oynatıcılara büyük kademeli **`-` / `+` ses butonları** (%10 adım) ve yüksek kontrastlı dolgulu slider eklemek |
| **Kesintisiz Medya Erişimi** | Başka sekmedeyken duraklatmak/şarkı değiştirmek için ana ekrana dönmek dikkat dağıtır | `Radyolar` ve `Podcast` sekmelerinin altına kalıcı **`MiniPlayerBar`** (`76px`) eklemek |
| **ISO 15007 Gece Görüşü** | Gece modunda saf `#FFFFFF` parlama (*halation*) gözü yorar ve karanlık adaptasyonunu bozar | Gece metin rengini `#ECEFF4` yapmak, beyaz istasyon karelerini gece modunda hafif yumuşatmak (`brightness(0.92)`) |
| **Soldan Direksiyon Erişimi ("Driver Shelf")** | Togg (LHD) için en sık kullanılan kontroller ekranın sol (sürücü) kenarında olmalı | Sol dock’ta belirgin `P/D` rozeti, hızlı `transition-transform` tepkisi ve `MiniPlayerBar`’da medya bilgisini sola yerleştirmek |

---

## 2. Tespit Edilen UI / UX Hataları (10 Ekran Görüntüsünden Doğrulandı)

### 1. [KRİTİK] Gündüz Modunda Logo Yazısı Görünmüyor (`step_28.png`)
* **Sorun:** `Hızlı Kanal Seçici` başlığındaki `/assets/logo-radiotedu.png` beyaz metinli olduğu için Gündüz modunun beyaz kartı üzerinde `"RADIOTEDU"` yazısı tamamen kayboluyor; sadece kırmızı yayın dalgaları görünüyor.
* **Kök Neden:** Tema duyarlılığı olmayan sabit PNG kullanımı.
* **Çözüm:** Tema rengini otomatik alan (`#ECEFF4` gece / `#0B0B0C` gündüz) keskin **`BrandWordmark`** SVG bileşeni oluşturmak.

### 2. [KRİTİK] Kompakt (`1024×600`) Görünümde Başlık ve Kart Kırılması (`step_20.png`)
* **Sorun:** `Şimdi Çalıyor` kartındaki `<h1>` `"RadioTEDU"` sağ kenardan kesiliyor (`"RadioTED"`). `Hızlı Kanal Seçici` 3 sütuna sıkıştığı için kartlar `132px` genişliğe düşüyor ve kanal isimleri `"An..."`, `"Cla..."`, `"En..."` olarak çöküyor; `"C..."` yazısı ekolayzer çubuklarıyla çakışıyor.
* **Kök Neden:** Simülatör çerçevesi gerçek `1024×600` layout yerine `aspect-ratio` ile ezildiği halde tarayıcı viewport’u `1440px` kaldığından Tailwind `xl:` sınıfları tetiklenmeye devam ediyor.
* **Çözüm:** `ResizeObserver` ile simülatör alanını ölçüp iç kokpiti **gerçek piksel boyutunda** (`1920×720`, `1280×720`, `1024×600`) render edip `transform: scale(...)` ile orantılı küçültmek **VE** `DashboardView` içinde gerçek CSS **Container Query (`@container`)** kullanmak. Böylece hem simülatör çerçevesinde hem de tarayıcı penceresi gerçekten `1024×600` yapıldığında **0 kırılma** sağlanır.

### 3. [YÜKSEK] Togg 29" (`1920×720`) Çerçeve Sıkışması (`step_18.png`)
* **Sorun:** `1440×820` pencerede simülatör çerçevesi `489px` yüksekliğe ezildiği için sol dock butonları arasında `0px` boşluk kalıyor; `Hızlı Kanal Seçici` içinde gereksiz dikey scrollbar çıkıyor.
* **Kök Neden:** Yukarıdaki gerçek boyut / `scale` eksikliği.
* **Çözüm:** Gerçek `1920×720` layout + orantılı `scale()` ile 6 istasyon kartı 2 satırda scrollbar’sız sığacak, sol dock’ta her çözünürlükte temiz nefes payı kalacak.

### 4. [YÜKSEK] `Radyolar` ve `Podcast` Sekmelerinde Kalıcı Mini-Player Yok (`step_12.png`, `step_14.png`)
* **Sorun:** Kanal veya bölüm gezerken sesi kısmak, duraklatmak veya önceki/sonraki kanala geçmek için `Kokpit` ya da `Çalıyor` sekmesine dönmek gerekiyor.
* **Çözüm:** `RadioView` ve `PodcastView` altına büyük dokunmatik tuşlu **`MiniPlayerBar`** (`76px`) eklemek.

### 5. [YÜKSEK] Küçük Dokunma Hedefleri ve Kademeli Ses Butonu Eksikliği (`step_10.png`–`step_30.png`)
* **Sorun:** Denetimde ekran başına `13–16` buton `64px` altında bulundu: `"Tam Ekran"`, `"Tümü (7)"`, `"Tüm Seriler"` `28px`, ses ve hız butonları `44px`, kalite butonları `52px`, `P/D` rozeti `30×24px`. Sürüş sırasında sürüklemeli slider tek başına yetersiz.
* **Çözüm:** Tüm ikincil butonları `44–64px+` seviyesine büyütmek, `P/D` rozetini `40×30px` yapmak, **`VolumeControl`** bileşeniyle büyük kademeli **`-` / `+`** ses butonları eklemek, hız butonlarını `64×56px`, kalite butonlarını `64px` yapmak.

### 6. [YÜKSEK] Gece Görüşü Parlaması, Mikro Metinler ve Geliştirici Jargonu (`step_10.png`, `step_12.png`, `step_16.png`)
* **Sorun:** Saf `#FFFFFF` metinler ve parlak beyaz kare istasyon logoları gece kabinde göz alıyor. `28–34` öğede `10–12px` mikro yazı var. `Radyolar` alt bilgisinde `RadioTeduCarService.kt` gibi son kullanıcıya yabancı teknik jargon bulunuyor.
* **Çözüm:** Gece metinlerini `#ECEFF4` / `#B4B8C0` yapmak, `.rt-artwork-frame` ile karanlık modda hafif parlaklık yumuşatması uygulamak, mikro yazıları `12–14px+` bandına çekmek, teknik alt notu sürücü dostu Türkçe ifadeyle değiştirmek (ve `Sürüş (D)` modunda gizlemek).

### 7. [YÜKSEK] `Sürüş (D)` Modu Açıklama/Kısıt Eksikleri & Yarım Kesilen Satır (`step_10.png`, `step_22.png`, `step_24.png`)
* **Sorun:**
  * `Radyolar` ekranında `Sürüş (D)` modunda `Hi-Fi FLAC` devre dışı bırakılıyor ama nedeni açıklanmıyor.
  * `Podcast` ekranında `Sürüş (D)` modunda 12 bölümlük liste sınırlanmamış ve 5. kart alttan kesiliyor.
  * `Kokpit` ekranında `Son Podcast Bölümleri` listesindeki 4. satır alttan yarım kesiliyor.
* **Çözüm:** `Radyolar`’a açık güvenlik uyarı şeridi eklemek, `Podcast` `Sürüş (D)` modunu **en güncel 4 bölümle** sınırlayıp altına bilgi şeridi koymak, `Kokpit`’te **3 tam satır** göstermek.

### 8. [ORTA] Gündüz Modu Kontrast / Slider Görünürlüğü ve Sekme Geçiş Gecikmesi (`step_12.png`, `step_28.png`, `step_30.png`)
* **Sorun:** Gündüz modunda boş slider çizgisi çok silik, ambient kart gradyanı kirli gri leke bırakıyor. `transition-all` sebebiyle sekme değişiminde aktif kırmızı arka plan geç oturuyor gibi görünüyor.
* **Çözüm:** `--slider-pct` ile kırmızı dolgulu yüksek kontrastlı slider çizgisi, temiz gündüz gradyanı ve aktif butonlarda `transition-transform` kullanmak.

### 9. [ORTA] Harici Podcast Kapaklarında Hata Yedeği Eksikliği
* **Sorun:** CloudFront kaynaklı harici bir podcast kapağı ağda `status: 0` ile düşebiliyor; `<img>` etiketlerinde `onError` yedeği yok.
* **Çözüm:** Tüm istasyon ve podcast görsellerine `/assets/stations/radiotedu.png` (veya ilgili fallback) `onError` koruması eklemek.

---

## 3. Uygulama ve Doğrulama Planı
1. `src/index.css`: Gece/Gündüz kontrast token’ları, `.rt-artwork-frame`, dolgulu `.rt-slider`.
2. Yeni bileşenler: `BrandWordmark.tsx`, `VolumeControl.tsx`, `MiniPlayerBar.tsx`.
3. `App.tsx`: `ResizeObserver` tabanlı gerçek ölçekli simülatör çerçevesi (`1920×720`, `1280×720`, `1024×600`).
4. `CarDock.tsx`, `DashboardView.tsx`, `RadioView.tsx`, `PodcastView.tsx`, `NowPlayingView.tsx` güncellemeleri.
5. `npx tsc --noEmit && npm run build` (0 hata).
6. Tarayıcıda **hem simülatör profilleri hem de gerçek pencere boyutları (`1440×820`, `1024×600`, `1920×720`)** ile yeniden ekran görüntüsü alıp görsel doğrulama.
