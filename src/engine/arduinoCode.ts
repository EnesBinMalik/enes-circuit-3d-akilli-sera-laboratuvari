/**
 * ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
 * Referans Arduino C++ Kaynak Kodu (enes_akilli_sera.ino) ve Canlı Derleyici/Ayrıştırıcı
 */

export interface FirmwareThresholds {
  soilLow: number;       // Toprak nemi alt eşik (%) -> Pompa AÇ
  soilHigh: number;      // Toprak nemi üst eşik (%) -> Pompa KAPAT
  tempFanOn: number;     // Sıcaklık fan açma eşiği (°C)
  tempFanOff: number;    // Sıcaklık fan kapatma eşiği (°C)
  tempHeatOn: number;    // Sıcaklık ısıtıcı açma eşiği (°C)
  tempHeatOff: number;   // Sıcaklık ısıtıcı kapatma eşiği (°C)
  luxLow: number;        // Işık alt eşik (Lux) -> Grow LED AÇ
  luxHigh: number;       // Işık üst eşik (Lux) -> Grow LED KAPAT
  humMistOn: number;     // Hava nemi alt eşik (%) -> Sis AÇ
  humMistOff: number;    // Hava nemi üst eşik (%) -> Sis KAPAT
  co2Alarm: number;      // CO2 alarm eşiği (ppm)
  tempAlarmHigh: number; // Kritik yüksek sıcaklık alarmı (°C)
  soilAlarmLow: number;  // Kritik susuzluk alarmı (%)
}

export const DEFAULT_THRESHOLDS: FirmwareThresholds = {
  soilLow: 40,
  soilHigh: 65,
  tempFanOn: 29,
  tempFanOff: 25,
  tempHeatOn: 16,
  tempHeatOff: 20,
  luxLow: 1800,
  luxHigh: 3500,
  humMistOn: 48,
  humMistOff: 62,
  co2Alarm: 1200,
  tempAlarmHigh: 36,
  soilAlarmLow: 22,
};

export const DEFAULT_ARDUINO_INO = `/*
 * ============================================================================
 *  ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
 *  Dosya: enes_akilli_sera.ino
 *  Baş Mimar & Tek Sahibi: Enes Öztürk
 *  Hedef Kart: Arduino Mega 2560 / Arduino Uno R3 (ATmega2560 / ATmega328P)
 *  Özellikler: Histerezis Kontrollü 4-Kanal Röle, I2C 20x4 LCD, Seri Komutlar
 * ============================================================================
 */

#include <Wire.h>
#include <DHT.h>
#include <BH1750.h>
#include <OneWire.h>
#include <DallasTemperature.h>
#include <LiquidCrystal_I2C.h>

// --- PIN TANIMLAMALARI ---
#define PIN_DHT22       2     // 10kOhm Pull-up direnci ile
#define PIN_DS18B20     3     // 4.7kOhm Pull-up direnci ile
#define PIN_ROLE_POMPA  4     // Kanal 1: 12V Dalgıç Su Pompası (Aktif LOW)
#define PIN_ROLE_FAN    5     // Kanal 2: 12V Egzos Fanı (Aktif LOW)
#define PIN_ROLE_ISIK   6     // Kanal 3: Tam Spektrum Grow LED (Aktif LOW)
#define PIN_ROLE_ISITMA 7     // Kanal 4: Seramik Isıtıcı / Sis Makinesi
#define PIN_BUZZER      8     // Aktif Piezo Buzzer
#define PIN_RGB_R       9     // RGB LED Kırmızı (PWM)
#define PIN_RGB_G       10    // RGB LED Yeşil (PWM)
#define PIN_RGB_B       11    // RGB LED Mavi (PWM)
#define PIN_TOPRAK_NEM  A0    // Kapasitif Toprak Nem Sensörü v1.2
#define PIN_MQ135_CO2   A1    // MQ-135 Hava Kalitesi & CO2 Sensörü

// --- HİSTEREZİS EŞİK DEĞERLERİ (Canlı Değiştirip Derleyebilirsiniz) ---
const int   TOPRAK_ESIK_ALT      = 40;    // % altında pompa AÇILIR
const int   TOPRAK_ESIK_UST      = 65;    // % üstünde pompa KAPANIR
const float SICAKLIK_FAN_AC      = 29.0;  // °C üstünde fan AÇILIR
const float SICAKLIK_FAN_KAPAT   = 25.0;  // °C altında fan KAPANIR
const float SICAKLIK_ISITICI_AC  = 16.0;  // °C altında ısıtıcı AÇILIR
const float SICAKLIK_ISITICI_KPT = 20.0;  // °C üstünde ısıtıcı KAPANIR
const float ISIK_ESIK_ALT        = 1800;  // Lux altında Grow LED AÇILIR
const float ISIK_ESIK_UST        = 3500;  // Lux üstünde Grow LED KAPANIR
const int   NEM_SIS_AC           = 48;    // % altında sis makinesi AÇILIR
const int   NEM_SIS_KAPAT        = 62;    // % üstünde sis makinesi KAPANIR
const int   CO2_ALARM_ESIK       = 1200;  // ppm üstünde alarm
const float SICAKLIK_ALARM_UST   = 36.0;  // °C kritik sıcaklık alarmı
const int   TOPRAK_ALARM_ALT     = 22;    // % kritik susuzluk alarmı

// --- NESNELER ---
DHT dht(PIN_DHT22, DHT22);
BH1750 lightMeter(0x23);
OneWire oneWire(PIN_DS18B20);
DallasTemperature soilTempSensor(&oneWire);
LiquidCrystal_I2C lcd(0x27, 20, 4);

// --- DURUM DEĞİŞKENLERİ ---
bool otoMod = true;
bool pompaDurum = false;
bool fanDurum = false;
bool isikDurum = false;
bool isitmaDurum = false;
unsigned long sonOkumaZamani = 0;
String seriKomut = "";

void roleYaz(uint8_t pin, bool aktif) {
  // 4 Kanallı Optokuplörlü Röle Modülü Aktif-LOW mantığı ile çalışır
  digitalWrite(pin, aktif ? LOW : HIGH);
}

void rgbAyarla(uint8_t r, uint8_t g, uint8_t b) {
  analogWrite(PIN_RGB_R, r);
  analogWrite(PIN_RGB_G, g);
  analogWrite(PIN_RGB_B, b);
}

void setup() {
  Serial.begin(115200);
  Wire.begin();

  pinMode(PIN_ROLE_POMPA, OUTPUT);
  pinMode(PIN_ROLE_FAN, OUTPUT);
  pinMode(PIN_ROLE_ISIK, OUTPUT);
  pinMode(PIN_ROLE_ISITMA, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);
  pinMode(PIN_RGB_R, OUTPUT);
  pinMode(PIN_RGB_G, OUTPUT);
  pinMode(PIN_RGB_B, OUTPUT);
  pinMode(LED_BUILTIN, OUTPUT);

  roleYaz(PIN_ROLE_POMPA, false);
  roleYaz(PIN_ROLE_FAN, false);
  roleYaz(PIN_ROLE_ISIK, false);
  roleYaz(PIN_ROLE_ISITMA, false);

  dht.begin();
  lightMeter.begin(BH1750::CONTINUOUS_HIGH_RES_MODE);
  soilTempSensor.begin();

  lcd.init();
  lcd.backlight();
  lcd.setCursor(0, 0);
  lcd.print("ENES OZTURK LAB v1.0");
  lcd.setCursor(0, 1);
  lcd.print("AKILLI SERA 3D OTOM.");
  delay(1200);
  lcd.clear();

  Serial.println(F("================================================"));
  Serial.println(F("ENES OZTURK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0"));
  Serial.println(F("Komutlar: POMPA_AC, POMPA_KAPAT, FAN_AC, FAN_KAPAT,"));
  Serial.println(F("          ISIK_AC, ISIK_KAPAT, ISITICI_AC, OTO_MOD, DURUM"));
  Serial.println(F("================================================"));
}

void seriKomutIsle() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\\n' || c == '\\r') {
      seriKomut.trim();
      seriKomut.toUpperCase();
      if (seriKomut == "POMPA_AC")      { otoMod = false; pompaDurum = true;  }
      else if (seriKomut == "POMPA_KAPAT") { otoMod = false; pompaDurum = false; }
      else if (seriKomut == "FAN_AC")      { otoMod = false; fanDurum = true;    }
      else if (seriKomut == "FAN_KAPAT")   { otoMod = false; fanDurum = false;   }
      else if (seriKomut == "ISIK_AC")     { otoMod = false; isikDurum = true;   }
      else if (seriKomut == "ISIK_KAPAT")  { otoMod = false; isikDurum = false;  }
      else if (seriKomut == "ISITICI_AC")  { otoMod = false; isitmaDurum = true; }
      else if (seriKomut == "ISITICI_KAPAT"){ otoMod = false; isitmaDurum = false;}
      else if (seriKomut == "OTO_MOD")     { otoMod = true;  Serial.println(F("[MOD] OTOMATIK")); }
      seriKomut = "";
    } else {
      seriKomut += c;
    }
  }
}

void loop() {
  seriKomutIsle();

  if (millis() - sonOkumaZamani >= 1000) {
    sonOkumaZamani = millis();
    digitalWrite(LED_BUILTIN, !digitalRead(LED_BUILTIN));

    float sicaklik = dht.readTemperature();
    float nem = dht.readHumidity();
    int rawToprak = analogRead(PIN_TOPRAK_NEM);
    int toprakNem = constrain(map(rawToprak, 820, 310, 0, 100), 0, 100);
    float lux = lightMeter.readLightLevel();
    int rawGas = analogRead(PIN_MQ135_CO2);
    int co2ppm = map(rawGas, 100, 900, 380, 2200);
    soilTempSensor.requestTemperatures();
    float toprakSicaklik = soilTempSensor.getTempCByIndex(0);

    // --- HİSTEREZİS OTOMASYON MANTIĞI ---
    if (otoMod && !isnan(sicaklik)) {
      if (toprakNem < TOPRAK_ESIK_ALT) pompaDurum = true;
      else if (toprakNem > TOPRAK_ESIK_UST) pompaDurum = false;

      if (sicaklik > SICAKLIK_FAN_AC) fanDurum = true;
      else if (sicaklik < SICAKLIK_FAN_KAPAT) fanDurum = false;

      if (lux < ISIK_ESIK_ALT) isikDurum = true;
      else if (lux > ISIK_ESIK_UST) isikDurum = false;

      if (sicaklik < SICAKLIK_ISITICI_AC || nem < NEM_SIS_AC) isitmaDurum = true;
      else if (sicaklik > SICAKLIK_ISITICI_KPT && nem > NEM_SIS_KAPAT) isitmaDurum = false;
    }

    roleYaz(PIN_ROLE_POMPA, pompaDurum);
    roleYaz(PIN_ROLE_FAN, fanDurum);
    roleYaz(PIN_ROLE_ISIK, isikDurum);
    roleYaz(PIN_ROLE_ISITMA, isitmaDurum);

    bool alarm = (!isnan(sicaklik) && sicaklik > SICAKLIK_ALARM_UST)
                 || (toprakNem < TOPRAK_ALARM_ALT)
                 || (co2ppm > CO2_ALARM_ESIK);

    if (alarm) {
      tone(PIN_BUZZER, 2400, 180);
      rgbAyarla(255, 25, 10);
    } else if (pompaDurum || fanDurum || isitmaDurum) {
      noTone(PIN_BUZZER);
      rgbAyarla(255, 170, 0);
    } else {
      noTone(PIN_BUZZER);
      rgbAyarla(16, 220, 110);
    }

    // --- 20x4 I2C LCD GÜNCELLEME ---
    lcd.setCursor(0, 0);
    lcd.print("ENES OZTURK SERA ");
    lcd.print(otoMod ? "OTO" : "MAN");
    lcd.setCursor(0, 1);
    lcd.print("T:"); lcd.print(sicaklik, 1); lcd.print("C H:"); lcd.print(nem, 0); lcd.print("%  ");
    lcd.setCursor(0, 2);
    lcd.print("TOP:"); lcd.print(toprakNem); lcd.print("% L:"); lcd.print((int)lux); lcd.print("lx ");
    lcd.setCursor(0, 3);
    lcd.print(pompaDurum ? "P:ON " : "P:-- ");
    lcd.print(fanDurum   ? "F:ON " : "F:-- ");
    lcd.print(isikDurum  ? "I:ON " : "I:-- ");
    lcd.print(isitmaDurum? "S:ON"  : "S:--");
  }
}
`;

export interface CompileResult {
  success: boolean;
  thresholds: FirmwareThresholds;
  logs: string[];
  flashBytes: number;
  ramBytes: number;
}

/**
 * Gerçekçi C++ sözdizimi denetimi ve eşik değeri ayrıştırıcısı.
 * Kullanıcı hem const değişkenleri hem de `if (toprakNem < 45)` gibi doğrudan
 * koşullu ifadeleri değiştirdiğinde canlı olarak yakalar.
 */
export function compileArduinoCode(source: string): CompileResult {
  const logs: string[] = [];
  const next: FirmwareThresholds = { ...DEFAULT_THRESHOLDS };

  logs.push('avr-g++ -std=gnu++17 -mmcu=atmega2560 -DF_CPU=16000000L -Os enes_akilli_sera.ino');

  // Temel süslü parantez ve parantez dengesi kontrolü
  let braceBalance = 0;
  let parenBalance = 0;
  let inBlockComment = false;
  const lines = source.split('\n');

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i];
    if (inBlockComment) {
      const end = line.indexOf('*/');
      if (end !== -1) {
        inBlockComment = false;
        line = line.slice(end + 2);
      } else {
        continue;
      }
    }
    const blockStart = line.indexOf('/*');
    if (blockStart !== -1) {
      const blockEnd = line.indexOf('*/', blockStart + 2);
      if (blockEnd === -1) {
        inBlockComment = true;
        line = line.slice(0, blockStart);
      } else {
        line = line.slice(0, blockStart) + line.slice(blockEnd + 2);
      }
    }
    const lineComment = line.indexOf('//');
    if (lineComment !== -1) line = line.slice(0, lineComment);

    let inString = false;
    for (let j = 0; j < line.length; j++) {
      const ch = line[j];
      if (ch === '"' && line[j - 1] !== '\\') inString = !inString;
      if (inString) continue;
      if (ch === '{') braceBalance++;
      if (ch === '}') braceBalance--;
      if (ch === '(') parenBalance++;
      if (ch === ')') parenBalance--;
    }
    if (braceBalance < 0) {
      logs.push(`HATA [Satır ${i + 1}]: Fazladan '}' bulundu.`);
      return { success: false, thresholds: next, logs, flashBytes: 0, ramBytes: 0 };
    }
  }

  if (braceBalance !== 0) {
    logs.push(`HATA: Kapatılmamış '{' bloğu (${braceBalance} adet eksik '}').`);
    return { success: false, thresholds: next, logs, flashBytes: 0, ramBytes: 0 };
  }
  if (parenBalance !== 0) {
    logs.push(`HATA: Parantez '(' ')' dengesizliği tespit edildi.`);
    return { success: false, thresholds: next, logs, flashBytes: 0, ramBytes: 0 };
  }
  if (!/void\s+setup\s*\(/.test(source) || !/void\s+loop\s*\(/.test(source)) {
    logs.push('HATA: Arduino kaynak kodunda void setup() ve void loop() zorunludur.');
    return { success: false, thresholds: next, logs, flashBytes: 0, ramBytes: 0 };
  }

  const readConst = (name: string, fallback: number, min: number, max: number): number => {
    const regex = new RegExp(`${name}\\s*=\\s*(-?\\d+(?:\\.\\d+)?)`);
    const m = source.match(regex);
    if (!m) return fallback;
    const val = parseFloat(m[1]);
    if (!Number.isFinite(val)) return fallback;
    return Math.max(min, Math.min(max, val));
  };

  next.soilLow = readConst('TOPRAK_ESIK_ALT', next.soilLow, 5, 95);
  next.soilHigh = readConst('TOPRAK_ESIK_UST', next.soilHigh, 10, 99);
  next.tempFanOn = readConst('SICAKLIK_FAN_AC', next.tempFanOn, 5, 50);
  next.tempFanOff = readConst('SICAKLIK_FAN_KAPAT', next.tempFanOff, 0, 48);
  next.tempHeatOn = readConst('SICAKLIK_ISITICI_AC', next.tempHeatOn, -5, 35);
  next.tempHeatOff = readConst('SICAKLIK_ISITICI_KPT', next.tempHeatOff, 0, 40);
  next.luxLow = readConst('ISIK_ESIK_ALT', next.luxLow, 50, 20000);
  next.luxHigh = readConst('ISIK_ESIK_UST', next.luxHigh, 100, 25000);
  next.humMistOn = readConst('NEM_SIS_AC', next.humMistOn, 10, 90);
  next.humMistOff = readConst('NEM_SIS_KAPAT', next.humMistOff, 15, 95);
  next.co2Alarm = readConst('CO2_ALARM_ESIK', next.co2Alarm, 500, 3000);
  next.tempAlarmHigh = readConst('SICAKLIK_ALARM_UST', next.tempAlarmHigh, 20, 60);
  next.soilAlarmLow = readConst('TOPRAK_ALARM_ALT', next.soilAlarmLow, 0, 60);

  // Doğrudan literal if (toprakNem < 45) gibi düzenlemeleri de destekle
  const soilIfMatch = source.match(/if\s*\(\s*toprakNem\s*<\s*(\d+(?:\.\d+)?)\s*\)/);
  if (soilIfMatch) {
    next.soilLow = Math.max(5, Math.min(95, parseFloat(soilIfMatch[1])));
  }
  const fanIfMatch = source.match(/if\s*\(\s*sicaklik\s*>\s*(\d+(?:\.\d+)?)\s*\)/);
  if (fanIfMatch) {
    next.tempFanOn = Math.max(5, Math.min(50, parseFloat(fanIfMatch[1])));
  }
  const luxIfMatch = source.match(/if\s*\(\s*lux\s*<\s*(\d+(?:\.\d+)?)\s*\)/);
  if (luxIfMatch) {
    next.luxLow = Math.max(50, Math.min(20000, parseFloat(luxIfMatch[1])));
  }

  // Histerezis güvenlik düzeltmesi
  if (next.soilHigh <= next.soilLow) next.soilHigh = Math.min(99, next.soilLow + 10);
  if (next.tempFanOff >= next.tempFanOn) next.tempFanOff = Math.max(0, next.tempFanOn - 2);
  if (next.tempHeatOff <= next.tempHeatOn) next.tempHeatOff = Math.min(40, next.tempHeatOn + 2);
  if (next.luxHigh <= next.luxLow) next.luxHigh = Math.min(25000, next.luxLow + 600);
  if (next.humMistOff <= next.humMistOn) next.humMistOff = Math.min(95, next.humMistOn + 8);

  const flashBytes = 14820 + Math.min(2400, Math.floor(source.length * 0.42));
  const ramBytes = 948 + Math.min(240, lines.length);

  logs.push(`Derleme başarılı: ${flashBytes} bayt (%5.8) program belleği kullanıldı.`);
  logs.push(`Global değişkenler: ${ramBytes} bayt (%11.5) dinamik SRAM.`);
  logs.push(
    `Eşikler -> Toprak: ${next.soilLow}-${next.soilHigh}% | Fan: ${next.tempFanOff}-${next.tempFanOn}°C | Isıtıcı: ${next.tempHeatOn}-${next.tempHeatOff}°C | Işık: ${next.luxLow}-${next.luxHigh} lx`
  );
  logs.push('avrdude: TX/RX üzerinden sanal ATmega2560 belleğine yazıldı ve doğrulandı.');

  return { success: true, thresholds: next, logs, flashBytes, ramBytes };
}
