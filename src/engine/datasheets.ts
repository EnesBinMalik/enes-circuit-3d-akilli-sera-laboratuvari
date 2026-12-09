/**
 * ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
 * Bileşen Teknik Veri Sayfaları (Datasheets)
 */

export interface DatasheetPin {
  pin: string;
  role: string;
  target: string;
  note: string;
}

export interface ComponentDatasheet {
  id: string;
  name: string;
  model: string;
  category: string;
  voltage: string;
  current: string;
  protocol: string;
  summary: string;
  specs: Array<{ label: string; value: string }>;
  pinout: DatasheetPin[];
}

export const COMPONENT_DATASHEETS: Record<string, ComponentDatasheet> = {
  arduino: {
    id: 'arduino',
    name: 'Mikrodenetleyici Kartı',
    model: 'Arduino Mega 2560 / Uno R3',
    category: 'Ana Kontrolcü',
    voltage: '5V DC (USB) / 7-12V (DC Jak)',
    current: '45 mA (boşta) · 500 mA Polyfuse',
    protocol: 'GPIO, ADC (10-bit), PWM, I2C, UART, 1-Wire',
    summary:
      'ATmega2560 / ATmega328P tabanlı ana kontrol kartı. 16 MHz kristal osilatör, AMS1117-5.0 voltaj regülatörü ve sıfırlanabilir 500mA koruma sigortasına sahiptir. 5V-GND kısa devresinde regülatör ısınır ve sigorta atar.',
    specs: [
      { label: 'Saat Frekansı', value: '16 MHz Kristal' },
      { label: 'Flash / SRAM', value: '256 KB / 8 KB (Mega)' },
      { label: 'ADC Çözünürlük', value: '10-bit (0–1023)' },
      { label: 'Regülatör', value: 'AMS1117-5.0 (Termal Korumalı)' },
    ],
    pinout: [
      { pin: '5V', role: 'Güç Çıkışı', target: 'Breadboard +5V Rayı', note: 'Maks. 500 mA' },
      { pin: '3V3', role: 'Güç Çıkışı', target: 'Opsiyonel 3.3V', note: 'Maks. 150 mA' },
      { pin: 'GND', role: 'Toprak', target: 'Ortak GND Rayı', note: 'Referans 0V' },
      { pin: 'D2', role: 'Dijital I/O', target: 'DHT22 DATA', note: '10kΩ Pull-up' },
      { pin: 'D3', role: 'Dijital I/O', target: 'DS18B20 DATA', note: '4.7kΩ Pull-up' },
      { pin: 'D4–D7', role: 'Röle Çıkış', target: '4-Kanal Röle IN1–IN4', note: 'Aktif-LOW' },
      { pin: 'D8–D11', role: 'Alarm / PWM', target: 'Buzzer & RGB LED', note: 'R:9 G:10 B:11' },
      { pin: 'A0 / A1', role: 'Analog Giriş', target: 'Toprak Nem / MQ-135', note: '0–5V ADC' },
      { pin: 'A4 / A5', role: 'I2C Hattı', target: 'BH1750 & 20x4 LCD', note: 'SDA / SCL' },
    ],
  },
  breadboard: {
    id: 'breadboard',
    name: '830 Pinli Breadboard & Özel PCB',
    model: 'MB-102 + Enes Öztürk Bakır Bus',
    category: 'Devre Tahtası',
    voltage: '0–24V DC (İzolasyon > 500V)',
    current: '1 A / hat (fosfor bronz kontak)',
    protocol: 'Pasif İletken Matris',
    summary:
      'Üst ve alt yatay +5V / GND güç rayları ile 63 sütun dikey a-e / f-j bağlantı şeritlerine sahip tam boy devre tahtası. X-Ray görünümü ile iç bakır iletken yolları, 10kΩ (DHT22) ve 4.7kΩ (DS18B20) pull-up dirençleri incelenebilir.',
    specs: [
      { label: 'Pin Sayısı', value: '830 (2.54 mm pitch)' },
      { label: 'Pull-up R1', value: '10 kΩ ±1% (DHT22)' },
      { label: 'Pull-up R2', value: '4.7 kΩ ±1% (DS18B20)' },
      { label: 'Kontak Malzemesi', value: 'Fosfor Bronz / Nikel' },
    ],
    pinout: [
      { pin: 'BUS +5V', role: 'Güç Rayı', target: 'Tüm 5V sensörler', note: 'Kırmızı hat' },
      { pin: 'BUS GND', role: 'Toprak Rayı', target: 'Ortak sıfır hattı', note: 'Mavi/Siyah hat' },
      { pin: 'BUS SDA', role: 'I2C Veri', target: 'LCD + BH1750', note: 'A4 ortak düğüm' },
      { pin: 'BUS SCL', role: 'I2C Saat', target: 'LCD + BH1750', note: 'A5 ortak düğüm' },
    ],
  },
  dht22: {
    id: 'dht22',
    name: 'DHT22 Sıcaklık ve Nem Sensörü',
    model: 'AM2302 (Aosong)',
    category: 'Çevresel Sensör',
    voltage: '3.3V – 5.5V DC',
    current: '1.5 mA (ölçüm anında)',
    protocol: 'Tek Hatlı Dijital (Single-Bus)',
    summary:
      'Kapasitif nem elemanı ve NTC termistör içeren kalibre edilmiş dijital ortam sensörü. DATA hattında 10kΩ pull-up direnci gerektirir.',
    specs: [
      { label: 'Sıcaklık Aralığı', value: '-40°C ~ +80°C (±0.5°C)' },
      { label: 'Nem Aralığı', value: '0% ~ 100% RH (±2%)' },
      { label: 'Örnekleme', value: '0.5 Hz (2 sn)' },
      { label: 'Pull-up Direnci', value: '10 kΩ (VCC–DATA)' },
    ],
    pinout: [
      { pin: 'VCC', role: 'Güç', target: 'Breadboard +5V', note: 'Kırmızı kablo' },
      { pin: 'DATA', role: 'Veri', target: 'Arduino D2', note: '10kΩ Pull-up' },
      { pin: 'GND', role: 'Toprak', target: 'Breadboard GND', note: 'Siyah kablo' },
    ],
  },
  soil: {
    id: 'soil',
    name: 'Kapasitif Toprak Nem Sensörü',
    model: 'HW-390 v1.2 (Korozyona Dayanıklı)',
    category: 'Çevresel Sensör',
    voltage: '3.3V – 5.5V DC',
    current: '5 mA',
    protocol: 'Analog Voltaj (AOUT)',
    summary:
      'Dirençli probların aksine elektroliz/korozyona uğramayan kapasitif ölçüm probu. Toprak ıslandıkça dielektrik sabiti artar ve çıkış voltajı düşer (Kuru ~3.0V -> Islak ~1.2V).',
    specs: [
      { label: 'Kuru Çıkış', value: '~3.10 V (ADC ~820)' },
      { label: 'Islak Çıkış', value: '~1.25 V (ADC ~310)' },
      { label: 'Zamanlayıcı IC', value: 'TL555C Osilatör' },
      { label: 'Kaplama', value: 'FR-4 Epoksi Koruma' },
    ],
    pinout: [
      { pin: 'VCC', role: 'Güç', target: 'Breadboard +5V', note: '5V DC' },
      { pin: 'GND', role: 'Toprak', target: 'Breadboard GND', note: '0V' },
      { pin: 'AOUT', role: 'Analog', target: 'Arduino A0', note: '1.2V – 3.1V' },
    ],
  },
  bh1750: {
    id: 'bh1750',
    name: 'BH1750 Işık Şiddeti Sensörü',
    model: 'GY-302 (ROHM BH1750FVI)',
    category: 'Optik Sensör',
    voltage: '3.3V – 5V DC (dahili LDO)',
    current: '0.12 mA',
    protocol: 'I2C (Adres: 0x23)',
    summary:
      'İnsan gözünün spektral tepkisine yakın 16-bit dijital ortam ışığı (Lux) sensörü. Grow Light LED panelinin otomatik kontrolü için gerçek zamanlı Lux verisi üretir.',
    specs: [
      { label: 'Ölçüm Aralığı', value: '1 – 65535 Lux' },
      { label: 'Çözünürlük', value: '1 Lux (High-Res)' },
      { label: 'I2C Adresi', value: '0x23 (ADDR=LOW)' },
      { label: 'Pik Dalga Boyu', value: '560 nm' },
    ],
    pinout: [
      { pin: 'VCC', role: 'Güç', target: 'Breadboard +5V', note: 'Dahili 3.3V reg.' },
      { pin: 'GND', role: 'Toprak', target: 'Breadboard GND', note: '0V' },
      { pin: 'SDA', role: 'I2C Veri', target: 'Arduino A4', note: 'Paylaşımlı bus' },
      { pin: 'SCL', role: 'I2C Saat', target: 'Arduino A5', note: 'Paylaşımlı bus' },
    ],
  },
  mq135: {
    id: 'mq135',
    name: 'MQ-135 Hava Kalitesi & CO₂ Sensörü',
    model: 'Hanwei MQ-135 (SnO₂)',
    category: 'Gaz Sensörü',
    voltage: '5V DC (±0.1V)',
    current: '150 mA (dahili ısıtıcı bobin)',
    protocol: 'Analog Voltaj (AOUT)',
    summary:
      'Kalay dioksit (SnO₂) yarı iletken algılayıcı tabaka ve dahili ısıtıcı tel ile CO₂, NH₃, alkol ve duman yoğunluğunu ölçer. Yüksek akım çektiği için kararlı 5V besleme ister.',
    specs: [
      { label: 'Algılama', value: 'CO₂, NH₃, Benzen, Duman' },
      { label: 'CO₂ Aralığı', value: '350 – 2500 ppm' },
      { label: 'Isıtıcı Direnci', value: '33 Ω ±5%' },
      { label: 'Isıtıcı Akımı', value: '~150 mA' },
    ],
    pinout: [
      { pin: 'VCC', role: 'Güç', target: 'Breadboard +5V', note: '150 mA' },
      { pin: 'GND', role: 'Toprak', target: 'Breadboard GND', note: '0V' },
      { pin: 'AOUT', role: 'Analog', target: 'Arduino A1', note: '0.5V – 4.4V' },
    ],
  },
  ds18b20: {
    id: 'ds18b20',
    name: 'DS18B20 Su Geçirmez Sıcaklık Probu',
    model: 'Maxim DS18B20 (Paslanmaz Kılıf)',
    category: 'Toprak/Su Sensörü',
    voltage: '3.0V – 5.5V DC',
    current: '1 mA',
    protocol: 'Dallas 1-Wire (64-bit ROM)',
    summary:
      'Paslanmaz çelik kılıflı su geçirmez toprak ve sulama suyu sıcaklık probu. Bağlantısı kesildiğinde standart -127.0°C hata kodu döndürür.',
    specs: [
      { label: 'Aralık', value: '-55°C ~ +125°C' },
      { label: 'Doğruluk', value: '±0.5°C (-10°C ~ +85°C)' },
      { label: 'Çözünürlük', value: '12-bit (0.0625°C)' },
      { label: 'Pull-up Direnci', value: '4.7 kΩ' },
    ],
    pinout: [
      { pin: 'VCC', role: 'Güç', target: 'Breadboard +5V', note: 'Kırmızı' },
      { pin: 'DATA', role: '1-Wire', target: 'Arduino D3', note: '4.7kΩ Pull-up' },
      { pin: 'GND', role: 'Toprak', target: 'Breadboard GND', note: 'Siyah' },
    ],
  },
  relay: {
    id: 'relay',
    name: '4 Kanallı Optokuplörlü Röle Modülü',
    model: 'Songle SRD-05VDC-SL-C (PC817)',
    category: 'Güç Anahtarlama',
    voltage: '5V Bobin / 12V-250V Kontak',
    current: '70 mA / aktif kanal',
    protocol: 'Dijital GPIO (Aktif-LOW)',
    summary:
      'Arduino lojik hattını PC817 optokuplörlerle yüksek akımlı 12V aktüatörlerden izole eder. Harici 12V SMPS beslemesi bağlı değilse röleler mekanik olarak çeker ancak pompa, fan, ışık ve ısıtıcı ÇALIŞMAZ.',
    specs: [
      { label: 'Kontak Kapasitesi', value: '10A 30V DC / 10A 250V AC' },
      { label: 'İzolasyon', value: 'PC817 Optokuplör' },
      { label: 'Bobin Akımı', value: '~70 mA / kanal' },
      { label: 'Tepki Süresi', value: '< 10 ms mekanik çekme' },
    ],
    pinout: [
      { pin: 'VCC / GND', role: 'Bobin Gücü', target: 'Breadboard 5V / GND', note: 'Lojik tarafı' },
      { pin: 'IN1 (K1)', role: 'Pompa', target: 'Arduino D4', note: 'Aktif-LOW' },
      { pin: 'IN2 (K2)', role: 'Fan', target: 'Arduino D5', note: 'Aktif-LOW' },
      { pin: 'IN3 (K3)', role: 'Grow LED', target: 'Arduino D6', note: 'Aktif-LOW' },
      { pin: 'IN4 (K4)', role: 'Isıtıcı/Sis', target: 'Arduino D7', note: 'Aktif-LOW' },
      { pin: 'COM 12V', role: 'Güç Girişi', target: 'SMPS +12V', note: 'Zorunlu harici hat!' },
    ],
  },
  smps: {
    id: 'smps',
    name: '12V 5A SMPS & LM2596 Buck Dönüştürücü',
    model: 'S-60-12 (60W) + LM2596S DC-DC',
    category: 'Güç Kaynağı',
    voltage: '220V AC → 12V DC / 5.0V DC',
    current: '5.0 A (12V) · 3.0 A (LM2596)',
    protocol: 'Sabit Voltaj Regülasyonu',
    summary:
      'Yüksek akım çeken 12V su pompası, egzos fanı, bitki LED paneli ve ısıtıcıyı Arduino USB hattından izole besleyen endüstriyel anahtarlamalı güç kaynağı ve LM2596 voltaj düşürücü modül.',
    specs: [
      { label: 'Çıkış Gücü', value: '60 Watt (12.0V 5.0A)' },
      { label: 'Buck Çıkışı', value: 'LM2596 (5.00V ayarlı)' },
      { label: 'Verimlilik', value: '%88 (LM2596 @ 150 kHz)' },
      { label: 'Koruma', value: 'Kısa Devre / Aşırı Akım' },
    ],
    pinout: [
      { pin: '+12V', role: 'Ana Güç', target: 'Röle COM 12V Hattı', note: 'Kırmızı kalın hat' },
      { pin: 'GND', role: 'Ortak Şase', target: 'Breadboard GND', note: 'Siyah hat' },
    ],
  },
  lcd: {
    id: 'lcd',
    name: '20×4 I2C Karakter LCD Ekran',
    model: 'HD44780 + PCF8574T Sırt Modülü',
    category: 'Bilgi Arayüzü',
    voltage: '5V DC',
    current: '25 mA (arka ışık açık)',
    protocol: 'I2C (Adres: 0x27)',
    summary:
      'Mavi LED arka aydınlatmalı, 4 satır 20 sütun 5×8 nokta matrisli karakter LCD ekran. PCF8574 I2C genişletici sayesinde yalnızca 2 veri kablosu (SDA, SCL) ile sürülür.',
    specs: [
      { label: 'Çözünürlük', value: '20 sütun × 4 satır' },
      { label: 'Karakter Matrisi', value: '5×8 piksel' },
      { label: 'I2C Adresi', value: '0x27 (PCF8574T)' },
      { label: 'Arka Aydınlatma', value: 'Mavi LED / Beyaz Piksel' },
    ],
    pinout: [
      { pin: 'VCC', role: 'Güç', target: 'Breadboard +5V', note: '5V DC' },
      { pin: 'GND', role: 'Toprak', target: 'Breadboard GND', note: '0V' },
      { pin: 'SDA', role: 'I2C Veri', target: 'Arduino A4', note: 'Sarı/Yeşil' },
      { pin: 'SCL', role: 'I2C Saat', target: 'Arduino A5', note: 'Mavi' },
    ],
  },
  buzzer_rgb: {
    id: 'buzzer_rgb',
    name: 'Aktif Buzzer & RGB Durum LED',
    model: 'KY-012 Piezo + 5mm Ortak Katot RGB',
    category: 'Uyarı Arayüzü',
    voltage: '5V DC (220Ω akım sınırlama)',
    current: '30 mA (buzzer) + 20 mA/kanal',
    protocol: 'Dijital / PWM',
    summary:
      'Kritik susuzluk, yüksek CO₂ veya aşırı sıcaklık durumunda 2.4 kHz sesli uyarı verir. RGB LED yeşil (normal), kehribar (aktüatör çalışıyor) veya kırmızı (alarm) yanar.',
    specs: [
      { label: 'Buzzer Frekansı', value: '2400 Hz ±200 Hz' },
      { label: 'Ses Şiddeti', value: '85 dB @ 10 cm' },
      { label: 'RGB Ön Direnç', value: '3 × 220 Ω' },
      { label: 'Bağlantı', value: 'Ortak Katot (GND)' },
    ],
    pinout: [
      { pin: 'BUZ', role: 'Ses', target: 'Arduino D8', note: 'Dijital/Tone' },
      { pin: 'R / G / B', role: 'PWM Renk', target: 'Arduino D9 / D10 / D11', note: '220Ω seri' },
      { pin: 'GND', role: 'Katot', target: 'Breadboard GND', note: '0V' },
    ],
  },
  pump: {
    id: 'pump',
    name: '12V Dalgıç Su Pompası & Damla Sulama',
    model: 'JT-180A Fırçasız DC Pompa',
    category: 'Aktüatör (Kanal 1)',
    voltage: '12V DC (SMPS)',
    current: '350 mA (4.2 W)',
    protocol: 'Röle Kanal 1 (Pin D4)',
    summary:
      'Şeffaf su deposu içerisine daldırılmış 12V fırçasız pompa. Röle 1 çektiğinde ve 12V SMPS bağlı olduğunda silikon hortum üzerinden saksı toprağını sular ve toprağın rengini koyulaştırır.',
    specs: [
      { label: 'Debi', value: '240 L/saat (maks.)' },
      { label: 'Basma Yüksekliği', value: '2.0 m' },
      { label: 'Hortum', value: '8 mm Şeffaf Silikon' },
      { label: 'Güç', value: '12V DC · 350 mA' },
    ],
    pinout: [
      { pin: 'V+', role: '12V Anahtarlı', target: 'Röle K1 NO', note: 'SMPS 12V gerekli' },
      { pin: 'V-', role: 'Toprak', target: 'SMPS GND', note: 'Ortak şase' },
    ],
  },
  fan: {
    id: 'fan',
    name: '12V Egzos ve Havalandırma Fanı',
    model: '80×80×25 mm Fırçasız DC Fan',
    category: 'Aktüatör (Kanal 2)',
    voltage: '12V DC (SMPS)',
    current: '250 mA (3.0 W)',
    protocol: 'Röle Kanal 2 (Pin D5)',
    summary:
      'Sera sıcaklığı veya nemi eşik değerin üzerine çıktığında devreye girer. Fiziksel atalet ile hızlanır, seranın iç sıcaklığını, nemini ve CO₂ yoğunluğunu dengeler.',
    specs: [
      { label: 'Devir Hızı', value: '2800 RPM' },
      { label: 'Hava Akışı', value: '42 CFM' },
      { label: 'Güç', value: '12V DC · 250 mA' },
      { label: 'Yatak Tipi', value: 'Hidrolik Rulman' },
    ],
    pinout: [
      { pin: 'V+', role: '12V Anahtarlı', target: 'Röle K2 NO', note: 'SMPS 12V gerekli' },
      { pin: 'V-', role: 'Toprak', target: 'SMPS GND', note: 'Ortak şase' },
    ],
  },
  growlight: {
    id: 'growlight',
    name: 'Tam Spektrum Bitki Yetiştirme LED Paneli',
    model: 'SMD2835 Full-Spectrum (380–780nm)',
    category: 'Aktüatör (Kanal 3)',
    voltage: '12V DC (SMPS)',
    current: '850 mA (10.2 W)',
    protocol: 'Röle Kanal 3 (Pin D6)',
    summary:
      'Klorofil A/B fotosentez zirvelerine (450nm mavi + 660nm derin kırmızı) optimize edilmiş mor-pembe bitki gelişim armatürü. Ortam Lux değeri düştüğünde sera içini +4500 Lux aydınlatır.',
    specs: [
      { label: 'Spektrum', value: '450nm + 660nm + 3500K' },
      { label: 'Akı Katkısı', value: '+4500 Lux @ 18 cm' },
      { label: 'Soğutucu', value: 'Eloksallı Alüminyum' },
      { label: 'Güç', value: '12V DC · 850 mA' },
    ],
    pinout: [
      { pin: 'V+', role: '12V Anahtarlı', target: 'Röle K3 NO', note: 'SMPS 12V gerekli' },
      { pin: 'V-', role: 'Toprak', target: 'SMPS GND', note: 'Ortak şase' },
    ],
  },
  heater: {
    id: 'heater',
    name: 'Seramik Isıtıcı Plaka & Ultrasonik Sis',
    model: 'PTC 12V Isıtıcı + 113kHz Nebulizatör',
    category: 'Aktüatör (Kanal 4)',
    voltage: '12V DC (SMPS)',
    current: '1100 mA (13.2 W)',
    protocol: 'Röle Kanal 4 (Pin D7)',
    summary:
      'Sıcaklık düştüğünde seramik PTC eleman kızararak ortamı ısıtır; bağıl nem düştüğünde ise ultrasonik disk ince beyaz su buharı yayar.',
    specs: [
      { label: 'Isıtıcı Tipi', value: 'PTC Seramik Plaka' },
      { label: 'Sis Frekansı', value: '113 kHz Piezo Disk' },
      { label: 'Güç', value: '12V DC · 1.10 A' },
      { label: 'Koruma', value: 'Kendinden Sınırlı PTC' },
    ],
    pinout: [
      { pin: 'V+', role: '12V Anahtarlı', target: 'Röle K4 NO', note: 'SMPS 12V gerekli' },
      { pin: 'V-', role: 'Toprak', target: 'SMPS GND', note: 'Ortak şase' },
    ],
  },
  multimeter: {
    id: 'multimeter',
    name: 'Sanal Dijital Multimetre',
    model: 'EO-890D True-RMS Atölye Ölçü Aleti',
    category: 'Ölçüm Cihazı',
    voltage: 'CAT III 600V (0–200V DC)',
    current: '0 – 10 A (1 mA çözünürlük)',
    protocol: 'Kırmızı (+) / Siyah (-) Prob',
    summary:
      'Devredeki herhangi iki pine değdirilerek gerçek zamanlı düğüm voltaj farkını (DC V), aktif dal akımını (mA) ve iletkenlik/direnci (Ω) ölçer. Kısa devrede süreklilik bip sesi verir.',
    specs: [
      { label: 'Giriş Empedansı', value: '10 MΩ' },
      { label: 'Modlar', value: 'DC Volt / Akım / Direnç' },
      { label: 'Süreklilik', value: '< 1.0 Ω sesli uyarı' },
      { label: 'Ekran', value: '4000 Sayım LCD' },
    ],
    pinout: [
      { pin: 'VΩmA (+)', role: 'Kırmızı Prob', target: 'Seçilen 1. Pin', note: 'Pozitif referans' },
      { pin: 'COM (-)', role: 'Siyah Prob', target: 'Seçilen 2. Pin', note: 'Negatif referans' },
    ],
  },
  greenhouse: {
    id: 'greenhouse',
    name: 'Akıllı Sera Saksı & Bitki Modülü',
    model: '1:1 Laboratuvar Mikro-Sera',
    category: 'Test Ortamı',
    voltage: 'Pasif (Sensör & Aktüatör Yuvası)',
    current: '—',
    protocol: 'Termodinamik & Hidrolojik Model',
    summary:
      'Kapasitif nem sensörü ve DS18B20 probu gömülü, dinamik ıslaklık renk geçişli organik torf toprağı ve çok yapraklı bitki modeli barındıran akrilik çerçeveli sera ünitesi.',
    specs: [
      { label: 'Toprak Modeli', value: 'Kuru → Islak Dinamik Albedo' },
      { label: 'Sulama', value: 'Damla Sulama Silikon Hat' },
      { label: 'İklimlendirme', value: 'Fan + PTC Isıtıcı + Sis' },
      { label: 'Aydınlatma', value: 'Full-Spectrum Overhead LED' },
    ],
    pinout: [],
  },
};
