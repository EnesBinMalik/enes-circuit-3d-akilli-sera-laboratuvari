/*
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

// --- HİSTEREZİS EŞİK DEĞERLERİ ---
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
    if (c == '\n' || c == '\r') {
      seriKomut.trim();
      seriKomut.toUpperCase();
      if (seriKomut == "POMPA_AC")         { otoMod = false; pompaDurum = true;   }
      else if (seriKomut == "POMPA_KAPAT") { otoMod = false; pompaDurum = false;  }
      else if (seriKomut == "FAN_AC")      { otoMod = false; fanDurum = true;     }
      else if (seriKomut == "FAN_KAPAT")   { otoMod = false; fanDurum = false;    }
      else if (seriKomut == "ISIK_AC")     { otoMod = false; isikDurum = true;    }
      else if (seriKomut == "ISIK_KAPAT")  { otoMod = false; isikDurum = false;   }
      else if (seriKomut == "ISITICI_AC")  { otoMod = false; isitmaDurum = true;  }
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

    Serial.print(F("[DATA] T:")); Serial.print(sicaklik, 1);
    Serial.print(F("C H:")); Serial.print(nem, 0);
    Serial.print(F("% TOP:")); Serial.print(toprakNem);
    Serial.print(F("% L:")); Serial.print((int)lux);
    Serial.print(F("lx CO2:")); Serial.print(co2ppm);
    Serial.print(F("ppm DS:")); Serial.print(toprakSicaklik, 1);
    Serial.println(F("C"));
  }
}
