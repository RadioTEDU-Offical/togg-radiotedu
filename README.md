# RadioTEDU — Togg Kokpit Demo

Togg **TruOS / Non-GAS AAOS** tasarım ve sürüş güvenliği prensiplerine uyumlu olarak geliştirilmiş **RadioTEDU** araç içi medya arayüzü demosu (PoC).

## Öne Çıkan Özellikler

- **7 Canlı Radyo Kanalı:** RadioTEDU, Classical (`Hi-Fi FLAC`), Jazz (`Hi-Fi FLAC`), Lo-Fi, Energize, Rock ve Main Character. Yayın 6 saniye içinde başlamazsa otomatik olarak düşük bant yedeğine (`-low`) geçiş yapar.
- **Canlı Parça Bilgisi & Albüm Kapağı:** Resmi RadioTEDU canlı yayın API'si (`/api/live`), Icecast ICY (`/api/icy`) ve iTunes Search (`/api/artwork`) proxy katmanı üzerinden anlık kapak ve sanatçı/şarkı bilgisi.
- **Canlı Senkron Şarkı Sözleri:** Desteklenen kanallarda bölünmüş ekran (split-screen) LRCLIB karaoke söz paneli, otomatik kaydırma, satıra dokunarak anında hizalama ve `±1 sn` senkron ayarı.
- **Canlı Podcast RSS & Çevrimdışı Önbellek:** 3 canlı Anchor.fm serisi (`Keşke Biri Bana Söyleseydi!`, `hemen bi'şey söyle`, `Zıt Kutuplar`), `Tru.ID` profil bazlı kaldığın yerden devam etme ve `Park (P)` modunda Cache API ile çevrimdışı indirme.
- **Park (`P`) ↔ Sürüş (`D`) Güvenlik & Animasyonları:**
  - `P → D` geçişinde **Kokpit**'ten otomatik olarak **Çalıyor** ekranına yönlü kayma animasyonu; geri girildiğinde 60 saniyelik hareketsizlik sayacı (`Şimdi Geç` ile anında dönüş).
  - Sürüşte podcast arama/açıklama/indirme/eski bölümlerin ve hassas seekbar'ın yumuşak animasyonla kilitlenmesi.
  - Sürüşte açık kalan şarkı sözü yan panelinin 15 saniye sonra otomatik kapanması.
- **Analog Radyo Modu:** [`elifnazliozer/radiotedu_analog_radio`](https://github.com/elifnazliozer/radiotedu_analog_radio) eklentisinin `iframe` + `postMessage` köprüsüyle entegre edilmiş vintage radyo görünümü. `Sürüş (D)` modunda üst haber şeridi kapanır ve **RADIOTEDU** logosu merkeze kayar.
- **Togg Kokpit Simülatörü:** `Tam Ekran`, `Togg 29" (1920×720)`, `Bölünmüş (1280×720)` ve `Kompakt (1024×600)` ön ayarları, `Gece / Gündüz` yüksek kontrast teması, `Araç İçi Görünüm`, 4 `Tru.ID` profili, direksiyon tuşları, `Tünel Testi` ve rotary/klavye odak navigasyonu.

## Kurulum ve Çalıştırma

```bash
npm install
npm run dev
```

Varsayılan olarak `http://localhost:5173/` adresinde çalışır.

## Derleme ve Tip Kontrolü

```bash
npx tsc --noEmit && npm run build
```

## Dokümanlar

- `TOGG_AAOS_ROADMAP.md` — Gerçek Tru.Store / HARMAN Ignite Store (Native AAOS) geçiş yol haritası.
- `UI_AUDIT_AND_FIX_REPORT.md` — Arayüz denetimi ve sürüş güvenliği iyileştirme raporu.
- `RadioTEDU_Togg_Kokpit_Sunum.pdf` — Tüm ekran boyutları ve Togg T10X konsept görsellerini içeren sunum PDF'i.
