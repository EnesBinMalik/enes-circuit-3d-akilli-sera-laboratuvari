# Enes-Circuit 3D: Akıllı Sera Otomasyon Laboratuvarı

Arduino Mega tabanlı akıllı sera devresini 3D ortamda inceleyen, devre analizi ve fizik simülasyonu sunan eğitim laboratuvarı.

## Özellikler

- Arduino Mega 2560 odaklı akıllı sera bileşenleri ve pin haritası
- Düğüm voltajı, akım ve temel elektrik hesapları için devre motoru
- Sıcaklık, nem, ışık, CO2 ve toprak koşullarını etkileyen ortam parametreleri
- Röle, fan, pompa, ısıtma ve sensör senaryolarını görsel olarak izleme
- Referans Arduino taslağı (`enes_akilli_sera.ino`) ile birlikte çalışma

## Teknoloji Yığını

- React 19
- TypeScript
- Three.js
- Vite
- Tailwind CSS

## Kurulum

```bash
npm install
```

## Geliştirme

```bash
npm run dev
```

## Üretim Derlemesi

```bash
npm run build
npm run preview
```

## Proje Yapısı

- `src/engine/circuitEngine.ts`: Devre çözümleme ve hesaplama mantığı
- `src/engine/sim.ts`: Simülasyon adımı ve durum güncelleme
- `src/components/Scene3D.tsx`: 3D sahne ve bileşen yerleşimi
- `src/App.tsx`: Uygulama durumu ve arayüz akışı
- `enes_akilli_sera.ino`: Referans Arduino kontrol taslağı

## Not

Simülasyon çıktıları eğitim amaçlıdır; gerçek donanım uygulamalarında elektrik güvenliği ve bileşen değerleri ayrıca doğrulanmalıdır.

## Lisans

Bu proje MIT Lisansı ile sunulur. Ayrıntılar için `LICENSE` dosyasına bakın.

## Sahiplik ve Haklar

Telif Hakkı (c) 2026 Enes Ozturk. Tum haklari saklidir.
Bu depodaki icerik, tasarim ve uygulama varliklari Enes Ozturk'e aittir.
Izinsiz kopyalama, dagitim veya ticari kullanim icin yazar izni gerekir.

---
Hazirlayan: Enes Ozturk
