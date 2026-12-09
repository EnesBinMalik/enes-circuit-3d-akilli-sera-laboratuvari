# Enes-Circuit 3D: Akıllı Sera Otomasyon Laboratuvarı

<div align="center">

![Arduino](https://img.shields.io/badge/Arduino-Mega-00979D?logo=arduino&logoColor=white) ![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white) ![Three.js](https://img.shields.io/badge/Three.js-111111?logo=threedotjs&logoColor=white) ![License](https://img.shields.io/badge/License-MIT-2ea44f) ![Durum-Tamamlandı](https://img.shields.io/badge/Durum-Tamamland%C4%B1-2ea44f)

**3D Arduino Devre ve Simülasyon Laboratuvarı**

[Canlı Depo](https://github.com/EnesBinMalik/enes-circuit-3d-akilli-sera-laboratuvari) • [Sorun Bildir](https://github.com/EnesBinMalik/enes-circuit-3d-akilli-sera-laboratuvari/issues) • [Lisans](#lisans)

</div>

Arduino Mega tabanlı akıllı sera devresini 3D ortamda inceleyen, devre analizi ve fizik simülasyonu sunan eğitim laboratuvarı.

## Oyun / Uygulama Görselleri

| Genel laboratuvar görünümü | Sera simülasyonu ve ortam paneli |
|---|---|
| ![Genel laboratuvar görünümü](docs/ekran-1-genel.png) | ![Sera simülasyonu ve ortam paneli](docs/ekran-2-simulasyon.png) |

| Arduino IDE ve seri port | Kablolama ve devre analizi |
|---|---|
| ![Arduino IDE ve seri port](docs/ekran-3-arduino-ide.png) | ![Kablolama ve devre analizi](docs/ekran-4-devre-analiz.png) |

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

Telif Hakkı (c) 2026 Enes Ozturk. Tüm hakları saklıdır.
Bu depodaki içerik, tasarım ve uygulama varlıkları Enes Ozturk'e aittir.
İzinsiz kopyalama, dağıtım veya ticari kullanım için yazar izni gerekir.

---
Hazırlayan: Enes Ozturk
