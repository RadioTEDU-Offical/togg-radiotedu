# RadioTEDU → Togg Tru.Store / HARMAN Ignite Store (Non-GAS AAOS) Yol Haritası

Bu belge, PoC web kokpit demosunun ve `radiotedu-mobile-app-main.zip` kaynağındaki Android Auto altyapısının gerçek **Togg T10X / T10F (TruOS / Non-GAS Android Automotive OS / HARMAN Ignite Store)** yayınına nasıl taşınacağını özetler.

---

## 1. Mevcut Kaynak Kodda Hazır Olanlar
- **Headless Medya Servisi:** `mobile/android/app/src/main/java/com/radiotedumobile/car/RadioTeduCarService.kt` — **AndroidX Media3 `1.10.1`** (`MediaLibraryService`) tabanlı; RN JS motoru olmadan canlı radyo ve podcast çalabilir.
- **6 sn Watchdog Politikası:** `CarFirstPlayWatchdogPolicy` (3 deneme, `-low` mount yedeği) bu demoya birebir aktarılmıştır.
- **Varsayılan Katalog & Manifest:** `car_default_radio.json`, `automotive_app_desc.xml` ve `-PqaIsolatedNoFirebase=true`.

---

## 2. HARMAN Ignite Store & Tru.Store Native Gereksinimleri (P3)

| Alan | Gereksinim |
|---|---|
| **Medya Mimarisi** | `MediaBrowserService` + Media3 / ExoPlayer (12.3" gösterge paneli kartları, direksiyon tuşları, navigasyon anonsunda *Audio Ducking* ve `Can.ai` sesli asistan entegrasyonu) |
| **HARMAN Whitelist** | Medya merkezi iletişimi için `com.harman.media.server` (`MediaCoreService`), `com.harman.ignite.media` (`IgniteMedia`) ve `com.android.car.media` paketlerinin beyaz listeye alınması |
| **Sürüş Kısıtlamaları & Ses** | `CarUxRestrictionsManager` (gerçek hız/vites sinyaliyle otomatik `P/D` geçişi) ve `CarAudioManager` (yazılım ses slider’ı yerine sistem ses servisi) |
| **Rotary Odak Güvenliği** | `car-ui-library` içindeki `FocusParkingView` ve `adb shell cmd car_service inject-rotary` testi |
| **Build Flavor & GMS İzolasyonu** | Mobil sürümden ayrı Gradle flavor (`android.hardware.type.automotive`), Firebase / `play-services-cast-framework` / `play-services-nearby` bağımlılıklarının çıkarılması |
| **Sertifikasyon (5 Sütun)** | HARMAN *Distraction*, *Performance / Disk Wear*, *Security*, *Privacy* ve *Maliciousness* kriterlerine uygun bellek ve disk yazma disiplini |

---

## 3. Önerilen Geçiş Adımları
1. Gradle öncesi `python3 scripts/build-flac-16k.py` script’ini çalıştırın.
2. Ayrı `toggAuto` Gradle flavor’ı açıp GMS bağımlılıklarını çıkarın.
3. Non-GAS AAOS emülatöründe `1920×720`, `1280×720`, `800×720`, `CarUxRestrictionsManager` ve `inject-rotary` testlerini doğrulayın.
4. `Tru.ID` çoklu profil (4 sürücü) izolasyonunu native `EncryptedSharedPreferences` / profil bazlı depolamaya bağlayın.
5. Paketi **Togg Tru.Store / HARMAN Ignite Store** geliştirici kanalı üzerinden gerçek araçta son kabul testine gönderin.
