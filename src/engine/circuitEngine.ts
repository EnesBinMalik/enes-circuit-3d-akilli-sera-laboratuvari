/**
 * ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
 * Gerçek Zamanlı Düğüm Voltaj Analizi (SPICE-benzeri), Kısa Devre Fiziği,
 * Röle/Güç İzolasyonu ve Sera Termodinamik Motoru
 */

import { DEFAULT_THRESHOLDS, FirmwareThresholds } from './arduinoCode';

export type WireColorKey = 'red' | 'black' | 'yellow' | 'blue' | 'green' | 'orange' | 'purple' | 'white';

export const WIRE_COLORS: Record<WireColorKey, { label: string; hex: string; num: number }> = {
  red:    { label: 'Kırmızı (VCC)',   hex: '#dc2626', num: 0xdc2626 },
  black:  { label: 'Siyah (GND)',     hex: '#1e242c', num: 0x1e242c },
  yellow: { label: 'Sarı (Sinyal)',   hex: '#eab308', num: 0xeab308 },
  blue:   { label: 'Mavi (SCL/Veri)', hex: '#2563eb', num: 0x2563eb },
  green:  { label: 'Yeşil (SDA/PWM)', hex: '#16a34a', num: 0x16a34a },
  orange: { label: 'Turuncu (Röle)',  hex: '#ea580c', num: 0xea580c },
  purple: { label: 'Mor (Analog)',    hex: '#9333ea', num: 0x9333ea },
  white:  { label: 'Beyaz (Yard.)',   hex: '#e2e8f0', num: 0xe2e8f0 },
};

export type PinRole = 'pwr5' | 'pwr3' | 'pwr12' | 'gnd' | 'digital' | 'analog' | 'i2c' | 'bus' | 'actuator';

export interface PinDef {
  id: string;
  componentId: string;
  label: string;
  role: PinRole;
  /** Dünya koordinatları (3D sahne tarafından birebir yerleştirilir) */
  pos: [number, number, number];
  /** Dahili iletken grup (ör. Breadboard +5V rayı veya GND rayı) */
  internalGroup?: string;
}

export interface WireDef {
  id: string;
  from: string;
  to: string;
  color: WireColorKey;
  arch?: number;
  label?: string;
  thick?: boolean;
}

export interface EnvironmentInput {
  ambientTemp: number;     // -5 .. +45 °C
  ambientHumidity: number; // 15 .. 95 %
  sunlightLux: number;     // 0 .. 25000 Lux (Gece/Gündüz)
  soilDryRate: number;     // 0.1 .. 3.0 x
  ambientCo2: number;      // 380 .. 2200 ppm
  autoDayNight: boolean;
  dayTimeHours: number;    // 0 .. 24
}

export type MultimeterMode = 'DCV' | 'mA' | 'OHM';

export interface MultimeterReading {
  mode: MultimeterMode;
  redPin: string;
  blackPin: string;
  displayText: string;
  unit: string;
  numericValue: number;
  continuityBeep: boolean;
  note: string;
}

export interface CircuitState {
  // Elektrik & Arıza
  shortCircuit: boolean;
  shortType: string | null;
  fuseTripped: boolean;
  regulatorTemp: number; // °C (28 normal -> 135 aşırı ısınma)
  rail5V: number;        // Gerçek yüklü 5V barası (ör. 4.94V)
  rail3V3: number;       // 3.3V barası
  rail12V: number;       // Harici SMPS 12V barası
  smpsConnectedToRelay: boolean;
  current5VmA: number;
  current12VmA: number;
  nodeVoltages: Record<string, number>;
  nodeCurrentsMa: Record<string, number>;
  netOfPin: Record<string, string>;

  // Bağlantı Doğrulamaları (Sıfır sahte bağlantı!)
  connected: {
    dht22: boolean;
    soil: boolean;
    bh1750: boolean;
    mq135: boolean;
    ds18b20: boolean;
    lcdPower: boolean;
    lcdData: boolean;
    relayLogic: boolean;
    relay12V: boolean;
    buzzer: boolean;
    rgb: boolean;
    pumpWire: boolean;
    fanWire: boolean;
    growWire: boolean;
    heaterWire: boolean;
  };

  // Gerçek Sera Fiziksel Değerleri
  actualTemp: number;
  actualHumidity: number;
  actualSoilMoisture: number; // 0..100 %
  actualSoilTemp: number;
  actualLux: number;
  actualCo2: number;

  // Sensör Okumaları (Kablo sökülürse NaN / -127 / 0 olur!)
  readTemp: number | null;
  readHumidity: number | null;
  readSoilMoisture: number;
  readSoilVoltage: number;
  readLux: number | null;
  readCo2: number;
  readSoilTemp: number; // Bağlı değilse -127.0

  // Otomasyon & Röle Durumu
  autoMode: boolean;
  relayCmd: {
    pump: boolean;
    fan: boolean;
    growLight: boolean;
    heaterMist: boolean;
  };
  /** Gerçekten çalışan 12V aktüatörler (röle + 12V SMPS + kablo gerekli) */
  actuators: {
    pumpRunning: boolean;
    fanRunning: boolean;
    growLightOn: boolean;
    heaterOn: boolean;
    mistOn: boolean;
  };

  // Alarm & Uyarı
  alarmActive: boolean;
  alarmReason: string;
  rgbColor: [number, number, number];
  buzzerOn: boolean;
  ledLOn: boolean;
  txBlink: number;
  rxBlink: number;

  // 20x4 LCD Satırları
  lcdLines: [string, string, string, string];

  // Multimetre
  multimeter: MultimeterReading;
}

/**
 * 1:1 ölçekli 3D sahnedeki tüm pinlerin kesin dünya koordinatları.
 * Masa üstü Y = 0.00 seviyesindedir.
 */
export const CIRCUIT_PINS: PinDef[] = [
  // --- ARDUINO MEGA 2560 (Merkez sol: x=-4.4, z=2.2) ---
  { id: 'ard_5v',  componentId: 'arduino', label: 'Arduino 5V',  role: 'pwr5',    pos: [-4.95, 0.42, 3.12] },
  { id: 'ard_3v3', componentId: 'arduino', label: 'Arduino 3.3V',role: 'pwr3',    pos: [-5.28, 0.42, 3.12] },
  { id: 'ard_gnd', componentId: 'arduino', label: 'Arduino GND', role: 'gnd',     pos: [-4.62, 0.42, 3.12] },
  { id: 'ard_a0',  componentId: 'arduino', label: 'Arduino A0',  role: 'analog',  pos: [-3.95, 0.42, 3.12] },
  { id: 'ard_a1',  componentId: 'arduino', label: 'Arduino A1',  role: 'analog',  pos: [-3.62, 0.42, 3.12] },
  { id: 'ard_a4',  componentId: 'arduino', label: 'Arduino A4 (SDA)', role: 'i2c', pos: [-3.10, 0.42, 3.12] },
  { id: 'ard_a5',  componentId: 'arduino', label: 'Arduino A5 (SCL)', role: 'i2c', pos: [-2.77, 0.42, 3.12] },

  { id: 'ard_d2',  componentId: 'arduino', label: 'Arduino D2',  role: 'digital', pos: [-2.70, 0.42, 1.28] },
  { id: 'ard_d3',  componentId: 'arduino', label: 'Arduino D3',  role: 'digital', pos: [-3.02, 0.42, 1.28] },
  { id: 'ard_d4',  componentId: 'arduino', label: 'Arduino D4',  role: 'digital', pos: [-3.34, 0.42, 1.28] },
  { id: 'ard_d5',  componentId: 'arduino', label: 'Arduino D5',  role: 'digital', pos: [-3.66, 0.42, 1.28] },
  { id: 'ard_d6',  componentId: 'arduino', label: 'Arduino D6',  role: 'digital', pos: [-3.98, 0.42, 1.28] },
  { id: 'ard_d7',  componentId: 'arduino', label: 'Arduino D7',  role: 'digital', pos: [-4.30, 0.42, 1.28] },
  { id: 'ard_d8',  componentId: 'arduino', label: 'Arduino D8',  role: 'digital', pos: [-4.72, 0.42, 1.28] },
  { id: 'ard_d9',  componentId: 'arduino', label: 'Arduino D9 (PWM)', role: 'digital', pos: [-5.04, 0.42, 1.28] },
  { id: 'ard_d10', componentId: 'arduino', label: 'Arduino D10 (PWM)',role: 'digital', pos: [-5.36, 0.42, 1.28] },
  { id: 'ard_d11', componentId: 'arduino', label: 'Arduino D11 (PWM)',role: 'digital', pos: [-5.68, 0.42, 1.28] },

  // --- 830 PİNLİ BREADBOARD (Merkez: x=0.5, z=2.1) ---
  // Alt +5V rayı (tümü dahili bakır şeritle bağlı!)
  { id: 'bb_5v_1', componentId: 'breadboard', label: 'BB +5V (A)', role: 'bus', pos: [-1.55, 0.30, 2.98], internalGroup: 'bb_rail_5v' },
  { id: 'bb_5v_2', componentId: 'breadboard', label: 'BB +5V (B)', role: 'bus', pos: [-0.35, 0.30, 2.98], internalGroup: 'bb_rail_5v' },
  { id: 'bb_5v_3', componentId: 'breadboard', label: 'BB +5V (C)', role: 'bus', pos: [ 0.85, 0.30, 2.98], internalGroup: 'bb_rail_5v' },
  { id: 'bb_5v_4', componentId: 'breadboard', label: 'BB +5V (D)', role: 'bus', pos: [ 2.05, 0.30, 2.98], internalGroup: 'bb_rail_5v' },
  { id: 'bb_5v_5', componentId: 'breadboard', label: 'BB +5V (Üst)',role: 'bus', pos: [ 1.45, 0.30, 1.22], internalGroup: 'bb_rail_5v' },

  // Alt GND rayı (tümü dahili bakır şeritle bağlı!)
  { id: 'bb_gnd_1', componentId: 'breadboard', label: 'BB GND (A)', role: 'bus', pos: [-1.55, 0.30, 2.74], internalGroup: 'bb_rail_gnd' },
  { id: 'bb_gnd_2', componentId: 'breadboard', label: 'BB GND (B)', role: 'bus', pos: [-0.35, 0.30, 2.74], internalGroup: 'bb_rail_gnd' },
  { id: 'bb_gnd_3', componentId: 'breadboard', label: 'BB GND (C)', role: 'bus', pos: [ 0.85, 0.30, 2.74], internalGroup: 'bb_rail_gnd' },
  { id: 'bb_gnd_4', componentId: 'breadboard', label: 'BB GND (D)', role: 'bus', pos: [ 2.05, 0.30, 2.74], internalGroup: 'bb_rail_gnd' },
  { id: 'bb_gnd_5', componentId: 'breadboard', label: 'BB GND (Üst)',role: 'bus', pos: [ 1.45, 0.30, 1.46], internalGroup: 'bb_rail_gnd' },

  // I2C Ortak Şeritleri (SDA / SCL)
  { id: 'bb_sda_1', componentId: 'breadboard', label: 'BB SDA-1', role: 'bus', pos: [-0.95, 0.30, 1.95], internalGroup: 'bb_strip_sda' },
  { id: 'bb_sda_2', componentId: 'breadboard', label: 'BB SDA-2', role: 'bus', pos: [-0.95, 0.30, 1.72], internalGroup: 'bb_strip_sda' },
  { id: 'bb_sda_3', componentId: 'breadboard', label: 'BB SDA-3', role: 'bus', pos: [-0.95, 0.30, 2.18], internalGroup: 'bb_strip_sda' },
  { id: 'bb_scl_1', componentId: 'breadboard', label: 'BB SCL-1', role: 'bus', pos: [-0.62, 0.30, 1.95], internalGroup: 'bb_strip_scl' },
  { id: 'bb_scl_2', componentId: 'breadboard', label: 'BB SCL-2', role: 'bus', pos: [-0.62, 0.30, 1.72], internalGroup: 'bb_strip_scl' },
  { id: 'bb_scl_3', componentId: 'breadboard', label: 'BB SCL-3', role: 'bus', pos: [-0.62, 0.30, 2.18], internalGroup: 'bb_strip_scl' },

  // --- SENSÖR GRUBU ---
  // DHT22 (x=-1.1, z=-0.2)
  { id: 'dht_vcc',  componentId: 'dht22', label: 'DHT22 VCC',  role: 'pwr5',    pos: [-1.32, 0.36, 0.12] },
  { id: 'dht_data', componentId: 'dht22', label: 'DHT22 DATA', role: 'digital', pos: [-1.10, 0.36, 0.12] },
  { id: 'dht_gnd',  componentId: 'dht22', label: 'DHT22 GND',  role: 'gnd',     pos: [-0.88, 0.36, 0.12] },

  // BH1750 I2C Lux Sensörü (x=0.35, z=-0.2)
  { id: 'bh_vcc', componentId: 'bh1750', label: 'BH1750 VCC', role: 'pwr5', pos: [0.05, 0.34, 0.12] },
  { id: 'bh_gnd', componentId: 'bh1750', label: 'BH1750 GND', role: 'gnd',  pos: [0.25, 0.34, 0.12] },
  { id: 'bh_scl', componentId: 'bh1750', label: 'BH1750 SCL', role: 'i2c',  pos: [0.45, 0.34, 0.12] },
  { id: 'bh_sda', componentId: 'bh1750', label: 'BH1750 SDA', role: 'i2c',  pos: [0.65, 0.34, 0.12] },

  // MQ-135 CO2 Sensörü (x=1.85, z=-0.2)
  { id: 'mq_vcc',  componentId: 'mq135', label: 'MQ-135 VCC',  role: 'pwr5',   pos: [1.60, 0.36, 0.15] },
  { id: 'mq_gnd',  componentId: 'mq135', label: 'MQ-135 GND',  role: 'gnd',    pos: [1.85, 0.36, 0.15] },
  { id: 'mq_aout', componentId: 'mq135', label: 'MQ-135 AOUT', role: 'analog', pos: [2.10, 0.36, 0.15] },

  // Kapasitif Toprak Nem Sensörü v1.2 (Saksıda: x=5.0, z=-1.1)
  { id: 'soil_vcc',  componentId: 'soil', label: 'Toprak Nem VCC',  role: 'pwr5',   pos: [4.62, 1.55, -0.78] },
  { id: 'soil_gnd',  componentId: 'soil', label: 'Toprak Nem GND',  role: 'gnd',    pos: [4.80, 1.55, -0.78] },
  { id: 'soil_aout', componentId: 'soil', label: 'Toprak Nem AOUT', role: 'analog', pos: [4.98, 1.55, -0.78] },

  // DS18B20 Sıcaklık Probu Terminali (x=3.15, z=-0.15)
  { id: 'ds_vcc',  componentId: 'ds18b20', label: 'DS18B20 VCC',  role: 'pwr5',    pos: [2.95, 0.34, 0.10] },
  { id: 'ds_data', componentId: 'ds18b20', label: 'DS18B20 DATA', role: 'digital', pos: [3.15, 0.34, 0.10] },
  { id: 'ds_gnd',  componentId: 'ds18b20', label: 'DS18B20 GND',  role: 'gnd',     pos: [3.35, 0.34, 0.10] },

  // --- 4 KANALLI RÖLE MODÜLÜ (x=-0.5, z=-2.65) ---
  { id: 'rel_vcc', componentId: 'relay', label: 'Röle VCC (5V)', role: 'pwr5',    pos: [-1.85, 0.42, -1.92] },
  { id: 'rel_gnd', componentId: 'relay', label: 'Röle GND',      role: 'gnd',     pos: [-1.52, 0.42, -1.92] },
  { id: 'rel_in1', componentId: 'relay', label: 'Röle IN1 (Pompa)', role: 'digital', pos: [-1.05, 0.42, -1.92] },
  { id: 'rel_in2', componentId: 'relay', label: 'Röle IN2 (Fan)',   role: 'digital', pos: [-0.65, 0.42, -1.92] },
  { id: 'rel_in3', componentId: 'relay', label: 'Röle IN3 (Işık)',  role: 'digital', pos: [-0.25, 0.42, -1.92] },
  { id: 'rel_in4', componentId: 'relay', label: 'Röle IN4 (Isıtma)',role: 'digital', pos: [ 0.15, 0.42, -1.92] },

  // Röle 12V Yüksek Akım Terminalleri (arka/üst taraf)
  { id: 'rel_com12', componentId: 'relay', label: 'Röle COM (+12V)', role: 'pwr12',    pos: [-1.65, 0.56, -3.38] },
  { id: 'rel_no1',   componentId: 'relay', label: 'Röle K1 NO (Pompa)', role: 'actuator', pos: [-1.02, 0.56, -3.38] },
  { id: 'rel_no2',   componentId: 'relay', label: 'Röle K2 NO (Fan)',   role: 'actuator', pos: [-0.30, 0.56, -3.38] },
  { id: 'rel_no3',   componentId: 'relay', label: 'Röle K3 NO (LED)',   role: 'actuator', pos: [ 0.42, 0.56, -3.38] },
  { id: 'rel_no4',   componentId: 'relay', label: 'Röle K4 NO (Isıt.)', role: 'actuator', pos: [ 1.12, 0.56, -3.38] },

  // --- 12V 5A SMPS & LM2596 BUCK (Sol arka: x=-5.1, z=-2.85) ---
  { id: 'smps_12v', componentId: 'smps', label: 'SMPS +12V Çıkış', role: 'pwr12', pos: [-3.55, 0.65, -2.55] },
  { id: 'smps_gnd', componentId: 'smps', label: 'SMPS GND (0V)',   role: 'gnd',   pos: [-3.55, 0.65, -2.98] },

  // --- AKTÜATÖR 12V GİRİŞLERİ ---
  { id: 'pump_in',   componentId: 'pump',      label: 'Su Pompası +12V',  role: 'actuator', pos: [3.15, 0.95, -2.85] },
  { id: 'fan_in',    componentId: 'fan',       label: 'Egzos Fan +12V',   role: 'actuator', pos: [3.85, 2.25, -2.25] },
  { id: 'grow_in',   componentId: 'growlight', label: 'Grow LED +12V',    role: 'actuator', pos: [4.20, 3.85, -1.75] },
  { id: 'heater_in', componentId: 'heater',    label: 'Isıtıcı/Sis +12V', role: 'actuator', pos: [4.35, 1.38, -2.10] },

  // --- 20x4 I2C LCD EKRAN (Sağ ön: x=4.75, z=2.35) ---
  { id: 'lcd_gnd', componentId: 'lcd', label: 'LCD GND', role: 'gnd',  pos: [3.48, 0.98, 2.05] },
  { id: 'lcd_vcc', componentId: 'lcd', label: 'LCD VCC', role: 'pwr5', pos: [3.48, 1.18, 2.05] },
  { id: 'lcd_sda', componentId: 'lcd', label: 'LCD SDA', role: 'i2c',  pos: [3.48, 1.38, 2.05] },
  { id: 'lcd_scl', componentId: 'lcd', label: 'LCD SCL', role: 'i2c',  pos: [3.48, 1.58, 2.05] },

  // --- AKTİF BUZZER & RGB LED (Breadboard sol üst: x=-2.75, z=-0.2) ---
  { id: 'buz_sig', componentId: 'buzzer_rgb', label: 'Buzzer Sinyal', role: 'digital', pos: [-3.15, 0.36, 0.12] },
  { id: 'rgb_r',   componentId: 'buzzer_rgb', label: 'RGB Kırmızı',   role: 'digital', pos: [-2.82, 0.36, 0.12] },
  { id: 'rgb_g',   componentId: 'buzzer_rgb', label: 'RGB Yeşil',     role: 'digital', pos: [-2.58, 0.36, 0.12] },
  { id: 'rgb_b',   componentId: 'buzzer_rgb', label: 'RGB Mavi',      role: 'digital', pos: [-2.34, 0.36, 0.12] },
  { id: 'rgb_gnd', componentId: 'buzzer_rgb', label: 'Buzzer/RGB GND',role: 'gnd',     pos: [-2.10, 0.36, 0.12] },
];

export const PIN_MAP: Record<string, PinDef> = Object.fromEntries(
  CIRCUIT_PINS.map((p) => [p.id, p])
);

export const DEFAULT_WIRES: WireDef[] = [
  // Ana 5V & GND besleme (Arduino -> Breadboard)
  { id: 'w_ard_5v',  from: 'ard_5v',  to: 'bb_5v_1',  color: 'red',   arch: 0.72, label: 'Arduino 5V → BB +5V', thick: true },
  { id: 'w_ard_gnd', from: 'ard_gnd', to: 'bb_gnd_1', color: 'black', arch: 0.65, label: 'Arduino GND → BB GND', thick: true },

  // I2C Bus (Arduino A4/A5 -> Breadboard SDA/SCL)
  { id: 'w_i2c_sda', from: 'ard_a4', to: 'bb_sda_3', color: 'green', arch: 0.85, label: 'I2C SDA (A4)' },
  { id: 'w_i2c_scl', from: 'ard_a5', to: 'bb_scl_3', color: 'blue',  arch: 0.92, label: 'I2C SCL (A5)' },

  // DHT22
  { id: 'w_dht_vcc',  from: 'dht_vcc',  to: 'bb_5v_2',  color: 'red',    arch: 0.68, label: 'DHT22 VCC' },
  { id: 'w_dht_gnd',  from: 'dht_gnd',  to: 'bb_gnd_2', color: 'black',  arch: 0.60, label: 'DHT22 GND' },
  { id: 'w_dht_data', from: 'dht_data', to: 'ard_d2',   color: 'yellow', arch: 0.82, label: 'DHT22 DATA → D2' },

  // BH1750 I2C
  { id: 'w_bh_vcc', from: 'bh_vcc', to: 'bb_5v_2',  color: 'red',   arch: 0.56, label: 'BH1750 VCC' },
  { id: 'w_bh_gnd', from: 'bh_gnd', to: 'bb_gnd_2', color: 'black', arch: 0.50, label: 'BH1750 GND' },
  { id: 'w_bh_sda', from: 'bh_sda', to: 'bb_sda_2', color: 'green', arch: 0.65, label: 'BH1750 SDA' },
  { id: 'w_bh_scl', from: 'bh_scl', to: 'bb_scl_2', color: 'blue',  arch: 0.72, label: 'BH1750 SCL' },

  // MQ-135 CO2
  { id: 'w_mq_vcc',  from: 'mq_vcc',  to: 'bb_5v_5',  color: 'red',    arch: 0.48, label: 'MQ-135 VCC' },
  { id: 'w_mq_gnd',  from: 'mq_gnd',  to: 'bb_gnd_5', color: 'black',  arch: 0.42, label: 'MQ-135 GND' },
  { id: 'w_mq_aout', from: 'mq_aout', to: 'ard_a1',   color: 'purple', arch: 1.18, label: 'MQ-135 AOUT → A1' },

  // DS18B20 Sıcaklık Probu
  { id: 'w_ds_vcc',  from: 'ds_vcc',  to: 'bb_5v_4',  color: 'red',   arch: 0.55, label: 'DS18B20 VCC' },
  { id: 'w_ds_gnd',  from: 'ds_gnd',  to: 'bb_gnd_4', color: 'black', arch: 0.48, label: 'DS18B20 GND' },
  { id: 'w_ds_data', from: 'ds_data', to: 'ard_d3',   color: 'white', arch: 1.28, label: 'DS18B20 DATA → D3' },

  // Kapasitif Toprak Nem Sensörü
  { id: 'w_soil_vcc',  from: 'soil_vcc',  to: 'bb_5v_4',  color: 'red',    arch: 0.92, label: 'Toprak Nem VCC' },
  { id: 'w_soil_gnd',  from: 'soil_gnd',  to: 'bb_gnd_4', color: 'black',  arch: 0.84, label: 'Toprak Nem GND' },
  { id: 'w_soil_aout', from: 'soil_aout', to: 'ard_a0',   color: 'yellow', arch: 1.45, label: 'Toprak Nem AOUT → A0' },

  // 20x4 I2C LCD
  { id: 'w_lcd_vcc', from: 'lcd_vcc', to: 'bb_5v_3',  color: 'red',   arch: 0.62, label: 'LCD VCC' },
  { id: 'w_lcd_gnd', from: 'lcd_gnd', to: 'bb_gnd_3', color: 'black', arch: 0.54, label: 'LCD GND' },
  { id: 'w_lcd_sda', from: 'lcd_sda', to: 'bb_sda_1', color: 'green', arch: 0.88, label: 'LCD SDA' },
  { id: 'w_lcd_scl', from: 'lcd_scl', to: 'bb_scl_1', color: 'blue',  arch: 0.96, label: 'LCD SCL' },

  // Aktif Buzzer & RGB LED
  { id: 'w_buz_sig', from: 'buz_sig', to: 'ard_d8',   color: 'orange', arch: 0.62, label: 'Buzzer → D8' },
  { id: 'w_rgb_r',   from: 'rgb_r',   to: 'ard_d9',   color: 'red',    arch: 0.72, label: 'RGB R → D9' },
  { id: 'w_rgb_g',   from: 'rgb_g',   to: 'ard_d10',  color: 'green',  arch: 0.80, label: 'RGB G → D10' },
  { id: 'w_rgb_b',   from: 'rgb_b',   to: 'ard_d11',  color: 'blue',   arch: 0.88, label: 'RGB B → D11' },
  { id: 'w_rgb_gnd', from: 'rgb_gnd', to: 'bb_gnd_1', color: 'black',  arch: 0.55, label: 'Buzzer/RGB GND' },

  // 4-Kanal Röle Lojik Bağlantıları
  { id: 'w_rel_vcc', from: 'rel_vcc', to: 'bb_5v_5',  color: 'red',    arch: 0.82, label: 'Röle 5V' },
  { id: 'w_rel_gnd', from: 'rel_gnd', to: 'bb_gnd_5', color: 'black',  arch: 0.76, label: 'Röle GND' },
  { id: 'w_rel_in1', from: 'rel_in1', to: 'ard_d4',   color: 'orange', arch: 1.05, label: 'Röle IN1 → D4 (Pompa)' },
  { id: 'w_rel_in2', from: 'rel_in2', to: 'ard_d5',   color: 'yellow', arch: 1.12, label: 'Röle IN2 → D5 (Fan)' },
  { id: 'w_rel_in3', from: 'rel_in3', to: 'ard_d6',   color: 'purple', arch: 1.19, label: 'Röle IN3 → D6 (LED)' },
  { id: 'w_rel_in4', from: 'rel_in4', to: 'ard_d7',   color: 'white',  arch: 1.26, label: 'Röle IN4 → D7 (Isıt.)' },

  // Harici 12V SMPS Güç Hattı (Bu kablo sökülürse 12V pompa/fan/LED/ısıtıcı ÇALIŞMAZ!)
  { id: 'w_smps_12v', from: 'smps_12v', to: 'rel_com12', color: 'red',   arch: 0.70, label: 'SMPS +12V → Röle COM', thick: true },
  { id: 'w_smps_gnd', from: 'smps_gnd', to: 'bb_gnd_1',  color: 'black', arch: 0.90, label: 'SMPS Ortak GND', thick: true },

  // Röle NO -> 12V Aktüatörler
  { id: 'w_act_pump',   from: 'rel_no1', to: 'pump_in',   color: 'orange', arch: 0.85, label: 'K1 → 12V Su Pompası', thick: true },
  { id: 'w_act_fan',    from: 'rel_no2', to: 'fan_in',    color: 'blue',   arch: 1.15, label: 'K2 → 12V Egzos Fan', thick: true },
  { id: 'w_act_grow',   from: 'rel_no3', to: 'grow_in',   color: 'purple', arch: 1.35, label: 'K3 → Grow Light LED', thick: true },
  { id: 'w_act_heater', from: 'rel_no4', to: 'heater_in', color: 'red',    arch: 0.95, label: 'K4 → Isıtıcı / Sis', thick: true },
];

export const DEFAULT_ENV: EnvironmentInput = {
  ambientTemp: 24.5,
  ambientHumidity: 54,
  sunlightLux: 4200,
  soilDryRate: 0.7,
  ambientCo2: 490,
  autoDayNight: false,
  dayTimeHours: 11.5,
};

/** Union-Find (Disjoint Set) ile gerçek elektriksel düğüm (net) çözücüsü */
class UnionFind {
  private parent = new Map<string, string>();
  public find(x: string): string {
    const p = this.parent.get(x);
    if (!p || p === x) {
      this.parent.set(x, x);
      return x;
    }
    const root = this.find(p);
    this.parent.set(x, root);
    return root;
  }
  public union(a: string, b: string): void {
    const ra = this.find(a);
    const rb = this.find(b);
    if (ra !== rb) this.parent.set(ra, rb);
  }
  public same(a: string, b: string): boolean {
    return this.find(a) === this.find(b);
  }
}

export class CircuitSimulationEngine {
  public wires: WireDef[] = DEFAULT_WIRES.map((w) => ({ ...w }));
  public env: EnvironmentInput = { ...DEFAULT_ENV };
  public thresholds: FirmwareThresholds = { ...DEFAULT_THRESHOLDS };
  public autoMode = true;

  public manualCmd = {
    pump: false,
    fan: false,
    growLight: false,
    heaterMist: false,
  };

  public relayCmd = {
    pump: false,
    fan: false,
    growLight: false,
    heaterMist: false,
  };

  public fuseTripped = false;
  public regulatorTemp = 28.4;

  // Fiziksel sera durumları
  public actualTemp = 24.8;
  public actualHumidity = 55.0;
  public actualSoilMoisture = 46.0;
  public actualSoilTemp = 21.5;
  public actualLux = 4200;
  public actualCo2 = 490;

  // Zamanlayıcılar & LED efektleri
  private elapsed = 0;
  private logicAccum = 0;
  private txTimer = 0;
  private rxTimer = 0;
  private buzzerTimer = 0;

  // Multimetre durumu
  public multimeterMode: MultimeterMode = 'DCV';
  public redProbePin = 'ard_5v';
  public blackProbePin = 'ard_gnd';

  // Olay geri bildirimleri
  public onRelayChanged?: (channel: string, engaged: boolean) => void;
  public onShortCircuit?: (reason: string) => void;
  public onSerialLog?: (line: string) => void;
  public onBuzzerPulse?: () => void;

  private prevShort = false;
  private prevRelay = { pump: false, fan: false, growLight: false, heaterMist: false };
  private serialAccum = 0;

  public state: CircuitState;

  constructor() {
    this.state = this.evaluate(0.016);
  }

  public resetWires(): void {
    this.wires = DEFAULT_WIRES.map((w) => ({ ...w }));
    this.resetFuse();
  }

  public addWire(from: string, to: string, color: WireColorKey): WireDef | null {
    if (from === to) return null;
    if (!PIN_MAP[from] || !PIN_MAP[to]) return null;
    const exists = this.wires.some(
      (w) => (w.from === from && w.to === to) || (w.from === to && w.to === from)
    );
    if (exists) return null;
    const w: WireDef = {
      id: `w_usr_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      from,
      to,
      color,
      arch: 0.78 + Math.random() * 0.25,
      label: `${PIN_MAP[from].label} → ${PIN_MAP[to].label}`,
    };
    this.wires.push(w);
    return w;
  }

  public removeWire(id: string): boolean {
    const idx = this.wires.findIndex((w) => w.id === id);
    if (idx === -1) return false;
    this.wires.splice(idx, 1);
    return true;
  }

  public toggleSmps12V(): boolean {
    const existing = this.wires.find(
      (w) =>
        (w.from === 'smps_12v' && w.to === 'rel_com12') ||
        (w.from === 'rel_com12' && w.to === 'smps_12v')
    );
    if (existing) {
      this.removeWire(existing.id);
      this.onSerialLog?.('[GÜÇ] Harici 12V SMPS → Röle COM kablosu SÖKÜLDÜ. 12V aktüatörler beslemesiz!');
      return false;
    } else {
      this.wires.push({
        id: 'w_smps_12v',
        from: 'smps_12v',
        to: 'rel_com12',
        color: 'red',
        arch: 0.70,
        label: 'SMPS +12V → Röle COM',
        thick: true,
      });
      this.onSerialLog?.('[GÜÇ] Harici 12V SMPS → Röle COM hattı bağlandı (12.0V aktif).');
      return true;
    }
  }

  public triggerTestShortCircuit(): void {
    const existing = this.wires.find((w) => w.id === 'w_short_test');
    if (existing) return;
    this.wires.push({
      id: 'w_short_test',
      from: 'bb_5v_2',
      to: 'bb_gnd_2',
      color: 'red',
      arch: 0.45,
      label: 'KISA DEVRE TESTİ (+5V → GND)',
    });
  }

  public clearShortCircuitWires(): void {
    // 5V-GND, 3V3-GND veya 12V-GND kısa devresi yapan kullanıcı kablolarını temizle
    this.wires = this.wires.filter((w) => w.id !== 'w_short_test');
    // Hala kısa devre varsa varsayılan dışı kabloları kontrol et
    const checkShort = () => {
      const uf = this.buildNetGraph();
      return (
        uf.same('ard_5v', 'ard_gnd') ||
        uf.same('ard_3v3', 'ard_gnd') ||
        uf.same('smps_12v', 'smps_gnd') ||
        uf.same('ard_5v', 'smps_12v')
      );
    };
    while (checkShort()) {
      const userWireIdx = this.wires.findIndex((w) => w.id.startsWith('w_usr_'));
      if (userWireIdx === -1) break;
      this.wires.splice(userWireIdx, 1);
    }
    this.resetFuse();
  }

  public resetFuse(): void {
    this.fuseTripped = false;
    this.prevShort = false;
    this.onSerialLog?.('[ARDUINO] Reset / Polyfuse sigortası sıfırlandı.');
  }

  public triggerUploadBlink(): void {
    this.txTimer = 1.6;
    this.rxTimer = 1.6;
  }

  public sendSerialCommand(raw: string): string {
    const cmd = raw.trim().toUpperCase();
    this.rxTimer = 0.35;
    this.txTimer = 0.45;
    if (!cmd) return '';

    if (this.fuseTripped || this.state.shortCircuit) {
      return '[HATA] Kart enerjisiz (Kısa devre / sigorta atmış)! Önce arızayı giderin.';
    }

    switch (cmd) {
      case 'POMPA_AC':
        this.autoMode = false;
        this.manualCmd.pump = true;
        return '[OK] MANUEL MOD -> Su Pompası (K1 / D4) AÇILDI';
      case 'POMPA_KAPAT':
        this.autoMode = false;
        this.manualCmd.pump = false;
        return '[OK] MANUEL MOD -> Su Pompası (K1 / D4) KAPATILDI';
      case 'FAN_AC':
        this.autoMode = false;
        this.manualCmd.fan = true;
        return '[OK] MANUEL MOD -> Egzos Fan (K2 / D5) AÇILDI';
      case 'FAN_KAPAT':
        this.autoMode = false;
        this.manualCmd.fan = false;
        return '[OK] MANUEL MOD -> Egzos Fan (K2 / D5) KAPATILDI';
      case 'ISIK_AC':
        this.autoMode = false;
        this.manualCmd.growLight = true;
        return '[OK] MANUEL MOD -> Grow Light LED (K3 / D6) AÇILDI';
      case 'ISIK_KAPAT':
        this.autoMode = false;
        this.manualCmd.growLight = false;
        return '[OK] MANUEL MOD -> Grow Light LED (K3 / D6) KAPATILDI';
      case 'ISITICI_AC':
      case 'SIS_AC':
        this.autoMode = false;
        this.manualCmd.heaterMist = true;
        return '[OK] MANUEL MOD -> Isıtıcı/Sis (K4 / D7) AÇILDI';
      case 'ISITICI_KAPAT':
      case 'SIS_KAPAT':
        this.autoMode = false;
        this.manualCmd.heaterMist = false;
        return '[OK] MANUEL MOD -> Isıtıcı/Sis (K4 / D7) KAPATILDI';
      case 'OTO_MOD':
        this.autoMode = true;
        return '[OK] OTOMATİK HİSTEREZİS MODU AKTİF';
      case 'DURUM':
        return `[TELEMETRİ] T:${this.state.readTemp?.toFixed(1) ?? 'NaN'}°C | H:${this.state.readHumidity?.toFixed(0) ?? 'NaN'}% | Toprak:${this.state.readSoilMoisture.toFixed(0)}% | Lux:${this.state.readLux?.toFixed(0) ?? 'ERR'} | CO2:${this.state.readCo2}ppm | 5V:${this.state.rail5V.toFixed(2)}V | 12V:${this.state.smpsConnectedToRelay ? this.state.rail12V.toFixed(2) + 'V' : 'KESİK'}`;
      case 'YARDIM':
      case 'HELP':
        return 'Komutlar: POMPA_AC, POMPA_KAPAT, FAN_AC, FAN_KAPAT, ISIK_AC, ISIK_KAPAT, ISITICI_AC, ISITICI_KAPAT, OTO_MOD, DURUM';
      default:
        return `[UYARI] Bilinmeyen komut: "${cmd}". YARDIM yazabilirsiniz.`;
    }
  }

  private buildNetGraph(): UnionFind {
    const uf = new UnionFind();
    // Breadboard iç bakır şeritlerini birleştir
    const groups = new Map<string, string>();
    for (const pin of CIRCUIT_PINS) {
      uf.find(pin.id);
      if (pin.internalGroup) {
        const first = groups.get(pin.internalGroup);
        if (first) uf.union(first, pin.id);
        else groups.set(pin.internalGroup, pin.id);
      }
    }
    // Jumper kabloları birleştir
    for (const w of this.wires) {
      if (PIN_MAP[w.from] && PIN_MAP[w.to]) {
        uf.union(w.from, w.to);
      }
    }
    return uf;
  }

  public step(dt: number): CircuitState {
    const clampedDt = Math.min(dt, 0.08);
    this.elapsed += clampedDt;
    this.txTimer = Math.max(0, this.txTimer - clampedDt);
    this.rxTimer = Math.max(0, this.rxTimer - clampedDt);

    // Otomatik gece/gündüz döngüsü
    if (this.env.autoDayNight) {
      this.env.dayTimeHours = (this.env.dayTimeHours + clampedDt * 0.45) % 24;
      const sunAngle = Math.sin(((this.env.dayTimeHours - 6) / 12) * Math.PI);
      this.env.sunlightLux = Math.max(0, Math.round(sunAngle * 14500));
      this.env.ambientTemp = Number((17.5 + Math.max(-0.35, sunAngle) * 14.5).toFixed(1));
    }

    this.state = this.evaluate(clampedDt);
    return this.state;
  }

  private evaluate(dt: number): CircuitState {
    const uf = this.buildNetGraph();

    // 1. Kısa devre analizi
    const short5Gnd = uf.same('ard_5v', 'ard_gnd') || uf.same('ard_5v', 'smps_gnd');
    const short3Gnd = uf.same('ard_3v3', 'ard_gnd');
    const short12Gnd = uf.same('smps_12v', 'smps_gnd') || uf.same('smps_12v', 'ard_gnd');
    const short12to5 = uf.same('smps_12v', 'ard_5v');

    const shortCircuit = short5Gnd || short3Gnd || short12Gnd || short12to5;
    let shortType: string | null = null;
    if (short5Gnd) shortType = '5V ↔ GND Doğrudan Kısa Devre! AMS1117 aşırı ısınıyor.';
    else if (short12Gnd) shortType = '12V SMPS ↔ GND Kısa Devre! Aşırı akım koruması devrede.';
    else if (short12to5) shortType = '12V ↔ 5V Çarpışması! Arduino voltaj regülatörü aşırı yüklendi.';
    else if (short3Gnd) shortType = '3.3V ↔ GND Kısa Devre! LDO regülatör korumada.';

    if (shortCircuit) {
      this.regulatorTemp = Math.min(142, this.regulatorTemp + dt * 58);
      if (this.regulatorTemp > 82) {
        this.fuseTripped = true;
      }
      if (!this.prevShort) {
        this.prevShort = true;
        this.onShortCircuit?.(shortType || 'Kısa devre!');
        this.onSerialLog?.(`[KRİTİK ARIZA] ${shortType} (500mA Polyfuse devrede)`);
      }
    } else {
      this.prevShort = false;
      this.regulatorTemp = Math.max(28.4, this.regulatorTemp - dt * 18);
    }

    const power5Ok = !shortCircuit && !this.fuseTripped;
    const power12Ok = !short12Gnd && !short12to5;

    const has5V = (pin: string) => power5Ok && uf.same(pin, 'ard_5v');
    const hasGND = (pin: string) => uf.same(pin, 'ard_gnd') || uf.same(pin, 'smps_gnd');
    const has12V = (pin: string) => power12Ok && uf.same(pin, 'smps_12v');

    // 2. Bileşen bağlantı doğrulamaları (Sıfır sahte bağlantı)
    const connected = {
      dht22: has5V('dht_vcc') && hasGND('dht_gnd') && uf.same('dht_data', 'ard_d2'),
      soil: has5V('soil_vcc') && hasGND('soil_gnd') && uf.same('soil_aout', 'ard_a0'),
      bh1750:
        has5V('bh_vcc') &&
        hasGND('bh_gnd') &&
        uf.same('bh_sda', 'ard_a4') &&
        uf.same('bh_scl', 'ard_a5'),
      mq135: has5V('mq_vcc') && hasGND('mq_gnd') && uf.same('mq_aout', 'ard_a1'),
      ds18b20: has5V('ds_vcc') && hasGND('ds_gnd') && uf.same('ds_data', 'ard_d3'),
      lcdPower: has5V('lcd_vcc') && hasGND('lcd_gnd'),
      lcdData: uf.same('lcd_sda', 'ard_a4') && uf.same('lcd_scl', 'ard_a5'),
      relayLogic: has5V('rel_vcc') && hasGND('rel_gnd'),
      relay12V: has12V('rel_com12'),
      buzzer: power5Ok && uf.same('buz_sig', 'ard_d8') && hasGND('rgb_gnd'),
      rgb:
        power5Ok &&
        hasGND('rgb_gnd') &&
        (uf.same('rgb_r', 'ard_d9') || uf.same('rgb_g', 'ard_d10') || uf.same('rgb_b', 'ard_d11')),
      pumpWire: uf.same('rel_no1', 'pump_in'),
      fanWire: uf.same('rel_no2', 'fan_in'),
      growWire: uf.same('rel_no3', 'grow_in'),
      heaterWire: uf.same('rel_no4', 'heater_in'),
    };

    // 3. Sensör okumaları (Fiziksel değer -> Elektriksel okuma)
    const readTemp = connected.dht22 ? Number(this.actualTemp.toFixed(1)) : null;
    const readHumidity = connected.dht22 ? Number(this.actualHumidity.toFixed(1)) : null;
    const readSoilMoisture = connected.soil ? Math.round(this.actualSoilMoisture) : 0;
    const readSoilVoltage = connected.soil
      ? Number((3.1 - (this.actualSoilMoisture / 100) * 1.85).toFixed(2))
      : 0;
    const readLux = connected.bh1750 ? Math.round(this.actualLux) : null;
    const readCo2 = connected.mq135 ? Math.round(this.actualCo2) : 0;
    const readSoilTemp = connected.ds18b20 ? Number(this.actualSoilTemp.toFixed(1)) : -127.0;

    // 4. Arduino Histerezis Otomasyon Kararı
    this.logicAccum += dt;
    if (power5Ok) {
      if (!this.autoMode) {
        this.relayCmd = { ...this.manualCmd };
      } else if (this.logicAccum >= 0.2) {
        this.logicAccum = 0;
        const th = this.thresholds;

        if (connected.soil) {
          if (readSoilMoisture < th.soilLow) this.relayCmd.pump = true;
          else if (readSoilMoisture > th.soilHigh) this.relayCmd.pump = false;
        } else {
          this.relayCmd.pump = false;
        }

        if (readTemp !== null) {
          if (readTemp > th.tempFanOn) this.relayCmd.fan = true;
          else if (readTemp < th.tempFanOff) this.relayCmd.fan = false;
        } else {
          this.relayCmd.fan = false;
        }

        if (readLux !== null) {
          if (readLux < th.luxLow) this.relayCmd.growLight = true;
          else if (readLux > th.luxHigh) this.relayCmd.growLight = false;
        } else {
          this.relayCmd.growLight = false;
        }

        if (readTemp !== null && readHumidity !== null) {
          if (readTemp < th.tempHeatOn || readHumidity < th.humMistOn) {
            this.relayCmd.heaterMist = true;
          } else if (readTemp > th.tempHeatOff && readHumidity > th.humMistOff) {
            this.relayCmd.heaterMist = false;
          }
        } else {
          this.relayCmd.heaterMist = false;
        }
      }
    } else {
      this.relayCmd = { pump: false, fan: false, growLight: false, heaterMist: false };
    }

    // Röle bobinleri gerçekten sinyal + 5V alıyorsa mekanik çeker
    const coilEngaged = {
      pump: connected.relayLogic && uf.same('rel_in1', 'ard_d4') && this.relayCmd.pump,
      fan: connected.relayLogic && uf.same('rel_in2', 'ard_d5') && this.relayCmd.fan,
      growLight: connected.relayLogic && uf.same('rel_in3', 'ard_d6') && this.relayCmd.growLight,
      heaterMist: connected.relayLogic && uf.same('rel_in4', 'ard_d7') && this.relayCmd.heaterMist,
    };

    // Röle çekme/bırakma ses ve seri port logu
    (['pump', 'fan', 'growLight', 'heaterMist'] as const).forEach((key) => {
      if (coilEngaged[key] !== this.prevRelay[key]) {
        this.prevRelay[key] = coilEngaged[key];
        this.onRelayChanged?.(key, coilEngaged[key]);
        const labels = {
          pump: 'K1 Su Pompası',
          fan: 'K2 Egzos Fan',
          growLight: 'K3 Grow LED',
          heaterMist: 'K4 Isıtıcı/Sis',
        };
        const warn12 = coilEngaged[key] && !connected.relay12V ? ' (UYARI: 12V SMPS yok!)' : '';
        this.onSerialLog?.(`[RÖLE] ${labels[key]} -> ${coilEngaged[key] ? 'ÇEKTİ' : 'BIRAKTI'}${warn12}`);
      }
    });

    // 5. Gerçek 12V Aktüatörler (Sadece röle + 12V SMPS + aktüatör kablosu varsa çalışır!)
    const actuators = {
      pumpRunning: coilEngaged.pump && connected.relay12V && connected.pumpWire,
      fanRunning: coilEngaged.fan && connected.relay12V && connected.fanWire,
      growLightOn: coilEngaged.growLight && connected.relay12V && connected.growWire,
      heaterOn:
        coilEngaged.heaterMist &&
        connected.relay12V &&
        connected.heaterWire &&
        (this.actualTemp < this.thresholds.tempHeatOff || !this.autoMode),
      mistOn:
        coilEngaged.heaterMist &&
        connected.relay12V &&
        connected.heaterWire &&
        (this.actualHumidity < this.thresholds.humMistOff || !this.autoMode),
    };

    // 6. Sera Termodinamik & Hidrolojik Güncelleme
    const tempTarget =
      this.env.ambientTemp +
      (actuators.heaterOn ? 7.5 : 0) +
      (actuators.growLightOn ? 1.4 : 0) -
      (actuators.fanRunning ? 5.2 : 0);
    this.actualTemp += (tempTarget - this.actualTemp) * Math.min(1, dt * 0.32);
    this.actualSoilTemp += (this.actualTemp - 2.6 - this.actualSoilTemp) * Math.min(1, dt * 0.14);

    const humTarget =
      this.env.ambientHumidity +
      (actuators.mistOn ? 24 : 0) +
      (actuators.pumpRunning ? 5 : 0) -
      (actuators.fanRunning ? 14 : 0);
    this.actualHumidity = Math.max(
      12,
      Math.min(98, this.actualHumidity + (humTarget - this.actualHumidity) * Math.min(1, dt * 0.26))
    );

    const dryLoss =
      dt * 0.42 * this.env.soilDryRate * (0.65 + Math.max(0, this.actualTemp - 10) / 35);
    const waterGain = actuators.pumpRunning ? dt * 6.8 : 0;
    this.actualSoilMoisture = Math.max(0, Math.min(100, this.actualSoilMoisture - dryLoss + waterGain));

    const targetLux = this.env.sunlightLux + (actuators.growLightOn ? 4500 : 0);
    this.actualLux += (targetLux - this.actualLux) * Math.min(1, dt * 4.5);

    const co2Target = this.env.ambientCo2 - (actuators.fanRunning ? 180 : 0);
    this.actualCo2 = Math.max(360, this.actualCo2 + (co2Target - this.actualCo2) * Math.min(1, dt * 0.3));

    // 7. Akım (mA) ve Bara Voltaj Düşümü Hesabı
    let current5VmA = 0;
    if (short5Gnd || short3Gnd || short12to5) {
      current5VmA = this.fuseTripped ? 0 : 1850;
    } else if (power5Ok) {
      current5VmA = 45; // Arduino ATmega2560
      if (connected.dht22) current5VmA += 1.5;
      if (connected.soil) current5VmA += 5;
      if (connected.bh1750) current5VmA += 0.2;
      if (connected.mq135) current5VmA += 148;
      if (connected.ds18b20) current5VmA += 1;
      if (connected.lcdPower) current5VmA += 24;
      if (coilEngaged.pump) current5VmA += 70;
      if (coilEngaged.fan) current5VmA += 70;
      if (coilEngaged.growLight) current5VmA += 70;
      if (coilEngaged.heaterMist) current5VmA += 70;
    }

    let current12VmA = 0;
    if (short12Gnd) {
      current12VmA = 5000;
    } else if (power12Ok) {
      if (actuators.pumpRunning) current12VmA += 350;
      if (actuators.fanRunning) current12VmA += 250;
      if (actuators.growLightOn) current12VmA += 850;
      if (actuators.heaterOn || actuators.mistOn) current12VmA += 1100;
    }

    // Alarm durumu
    const highTempAlarm = readTemp !== null && readTemp > this.thresholds.tempAlarmHigh;
    const lowSoilAlarm = connected.soil && readSoilMoisture < this.thresholds.soilAlarmLow;
    const highCo2Alarm = connected.mq135 && readCo2 > this.thresholds.co2Alarm;
    const alarmActive = power5Ok && (highTempAlarm || lowSoilAlarm || highCo2Alarm);
    const alarmReason = highTempAlarm
      ? 'Aşırı Sıcaklık!'
      : lowSoilAlarm
      ? 'Kritik Susuzluk!'
      : highCo2Alarm
      ? 'Yüksek CO₂!'
      : '';

    let buzzerOn = false;
    if (alarmActive && connected.buzzer) {
      this.buzzerTimer += dt;
      if (this.buzzerTimer > 1.4) {
        this.buzzerTimer = 0;
        this.onBuzzerPulse?.();
      }
      buzzerOn = this.buzzerTimer < 0.22;
      if (buzzerOn) current5VmA += 28;
    } else {
      this.buzzerTimer = 0.8;
    }

    let rgbColor: [number, number, number] = [0, 0, 0];
    if (connected.rgb) {
      if (alarmActive) {
        rgbColor = [255, 28, 18];
        current5VmA += 18;
      } else if (coilEngaged.pump || coilEngaged.fan || coilEngaged.heaterMist) {
        rgbColor = [245, 165, 10];
        current5VmA += 22;
      } else {
        rgbColor = [16, 220, 115];
        current5VmA += 15;
      }
    }

    const rail5V = !power5Ok
      ? 0
      : Number(Math.max(4.45, 5.02 - (current5VmA / 1000) * 0.22).toFixed(2));
    const rail3V3 = !power5Ok ? 0 : 3.31;
    const rail12V = !power12Ok
      ? 0
      : Number(Math.max(11.4, 12.04 - (current12VmA / 1000) * 0.11).toFixed(2));

    // 8. Düğüm voltajları ve net haritası (Multimetre için)
    const nodeVoltages: Record<string, number> = {};
    const nodeCurrentsMa: Record<string, number> = {};
    const netOfPin: Record<string, string> = {};

    const pinVoltageSource = (pinId: string): number => {
      if (hasGND(pinId)) return 0;
      if (has12V(pinId)) return rail12V;
      if (has5V(pinId)) return rail5V;
      if (power5Ok && uf.same(pinId, 'ard_3v3')) return rail3V3;
      if (!power5Ok) return 0;
      if (uf.same(pinId, 'ard_a0') && connected.soil) return readSoilVoltage;
      if (uf.same(pinId, 'ard_a1') && connected.mq135) {
        return Number((0.45 + ((readCo2 - 380) / 1820) * 3.8).toFixed(2));
      }
      if (uf.same(pinId, 'ard_d2')) return connected.dht22 ? 4.82 : 0.1;
      if (uf.same(pinId, 'ard_d3')) return connected.ds18b20 ? 4.88 : 0.05;
      if (uf.same(pinId, 'ard_d4')) return this.relayCmd.pump ? 0.08 : rail5V; // Aktif-LOW!
      if (uf.same(pinId, 'ard_d5')) return this.relayCmd.fan ? 0.08 : rail5V;
      if (uf.same(pinId, 'ard_d6')) return this.relayCmd.growLight ? 0.08 : rail5V;
      if (uf.same(pinId, 'ard_d7')) return this.relayCmd.heaterMist ? 0.08 : rail5V;
      if (uf.same(pinId, 'ard_d8')) return buzzerOn ? rail5V : 0;
      if (uf.same(pinId, 'ard_d9')) return Number(((rgbColor[0] / 255) * rail5V).toFixed(2));
      if (uf.same(pinId, 'ard_d10')) return Number(((rgbColor[1] / 255) * rail5V).toFixed(2));
      if (uf.same(pinId, 'ard_d11')) return Number(((rgbColor[2] / 255) * rail5V).toFixed(2));
      if (uf.same(pinId, 'ard_a4') || uf.same(pinId, 'ard_a5')) return 4.65; // I2C pull-up
      if (uf.same(pinId, 'rel_no1')) return coilEngaged.pump && connected.relay12V ? rail12V : 0;
      if (uf.same(pinId, 'rel_no2')) return coilEngaged.fan && connected.relay12V ? rail12V : 0;
      if (uf.same(pinId, 'rel_no3')) return coilEngaged.growLight && connected.relay12V ? rail12V : 0;
      if (uf.same(pinId, 'rel_no4')) return coilEngaged.heaterMist && connected.relay12V ? rail12V : 0;
      return 0;
    };

    const pinCurrentEst = (pinId: string): number => {
      if (has5V(pinId)) return current5VmA;
      if (has12V(pinId)) return current12VmA;
      if (pinId.startsWith('mq_')) return connected.mq135 ? 148 : 0;
      if (pinId.startsWith('lcd_')) return connected.lcdPower ? 24 : 0;
      if (pinId === 'pump_in' || pinId === 'rel_no1') return actuators.pumpRunning ? 350 : 0;
      if (pinId === 'fan_in' || pinId === 'rel_no2') return actuators.fanRunning ? 250 : 0;
      if (pinId === 'grow_in' || pinId === 'rel_no3') return actuators.growLightOn ? 850 : 0;
      if (pinId === 'heater_in' || pinId === 'rel_no4') {
        return actuators.heaterOn || actuators.mistOn ? 1100 : 0;
      }
      if (pinId.startsWith('rel_in')) return 4.5;
      if (pinId.startsWith('soil_')) return connected.soil ? 5 : 0;
      if (pinId.startsWith('dht_')) return connected.dht22 ? 1.5 : 0;
      return 0;
    };

    for (const p of CIRCUIT_PINS) {
      netOfPin[p.id] = uf.find(p.id);
      nodeVoltages[p.id] = pinVoltageSource(p.id);
      nodeCurrentsMa[p.id] = pinCurrentEst(p.id);
    }

    // 9. Periyodik seri port telemetrisi (4 saniyede bir)
    this.serialAccum += dt;
    if (power5Ok && this.serialAccum >= 4.0) {
      this.serialAccum = 0;
      this.txTimer = Math.max(this.txTimer, 0.14);
      const tStr = readTemp !== null ? `${readTemp.toFixed(1)}C` : 'NaN';
      const hStr = readHumidity !== null ? `${readHumidity.toFixed(0)}%` : 'NaN';
      const lStr = readLux !== null ? `${readLux}lx` : 'I2C_ERR';
      this.onSerialLog?.(
        `[DATA] T:${tStr} H:${hStr} TOP:${readSoilMoisture}% (${readSoilVoltage.toFixed(2)}V) L:${lStr} CO2:${readCo2}ppm DS:${readSoilTemp.toFixed(1)}C | I5:${current5VmA.toFixed(0)}mA I12:${current12VmA.toFixed(0)}mA`
      );
    }

    // 10. 20x4 I2C LCD Satırları
    const pad20 = (s: string) => s.slice(0, 20).padEnd(20, ' ');
    let lcdLines: [string, string, string, string];
    if (!connected.lcdPower) {
      lcdLines = ['                    ', '                    ', '                    ', '                    '];
    } else if (!connected.lcdData) {
      lcdLines = [
        '####################',
        '                    ',
        '####################',
        '                    ',
      ];
    } else {
      const modeTag = this.autoMode ? 'OTO' : 'MAN';
      const tTxt = readTemp !== null ? `${readTemp.toFixed(1)}C` : 'ERR! ';
      const hTxt = readHumidity !== null ? `${readHumidity.toFixed(0)}%` : 'ERR';
      const sTxt = connected.soil ? `${readSoilMoisture}%` : 'YOK';
      const lTxt = readLux !== null ? `${readLux}lx` : 'ERR';
      const l1 = alarmActive
        ? `ALARM: ${alarmReason}`
        : `ENES OZTURK LAB ${modeTag}`;
      const l2 = `T:${tTxt}  H:${hTxt}  CO2:${readCo2}`;
      const l3 = `TOP:${sTxt}  ISIK:${lTxt}`;
      const l4 = !connected.relay12V
        ? 'UYARI: 12V SMPS YOK!'
        : `P:${actuators.pumpRunning ? 'ON' : '--'} F:${actuators.fanRunning ? 'ON' : '--'} L:${actuators.growLightOn ? 'ON' : '--'} S:${actuators.heaterOn || actuators.mistOn ? 'ON' : '--'}`;
      lcdLines = [pad20(l1), pad20(l2), pad20(l3), pad20(l4)];
    }

    // 11. Multimetre Ölçümü
    const multimeter = this.computeMultimeter(uf, nodeVoltages, nodeCurrentsMa, power5Ok, power12Ok);

    return {
      shortCircuit,
      shortType,
      fuseTripped: this.fuseTripped,
      regulatorTemp: Number(this.regulatorTemp.toFixed(1)),
      rail5V,
      rail3V3,
      rail12V,
      smpsConnectedToRelay: connected.relay12V,
      current5VmA: Math.round(current5VmA),
      current12VmA: Math.round(current12VmA),
      nodeVoltages,
      nodeCurrentsMa,
      netOfPin,
      connected,
      actualTemp: Number(this.actualTemp.toFixed(1)),
      actualHumidity: Number(this.actualHumidity.toFixed(1)),
      actualSoilMoisture: Number(this.actualSoilMoisture.toFixed(1)),
      actualSoilTemp: Number(this.actualSoilTemp.toFixed(1)),
      actualLux: Math.round(this.actualLux),
      actualCo2: Math.round(this.actualCo2),
      readTemp,
      readHumidity,
      readSoilMoisture,
      readSoilVoltage,
      readLux,
      readCo2,
      readSoilTemp,
      autoMode: this.autoMode,
      relayCmd: coilEngaged,
      actuators,
      alarmActive,
      alarmReason,
      rgbColor,
      buzzerOn,
      ledLOn: power5Ok && Math.floor(this.elapsed * 2) % 2 === 0,
      txBlink: this.txTimer > 0 ? (Math.sin(this.elapsed * 48) > 0 ? 1 : 0.25) : 0,
      rxBlink: this.rxTimer > 0 ? (Math.cos(this.elapsed * 44) > 0 ? 1 : 0.25) : 0,
      lcdLines,
      multimeter,
    };
  }

  private computeMultimeter(
    uf: UnionFind,
    voltages: Record<string, number>,
    currents: Record<string, number>,
    power5Ok: boolean,
    power12Ok: boolean
  ): MultimeterReading {
    const r = this.redProbePin;
    const b = this.blackProbePin;
    const rLabel = PIN_MAP[r]?.label ?? r;
    const bLabel = PIN_MAP[b]?.label ?? b;

    if (this.multimeterMode === 'DCV') {
      const diff = (voltages[r] ?? 0) - (voltages[b] ?? 0);
      return {
        mode: 'DCV',
        redPin: r,
        blackPin: b,
        displayText: `${diff >= 0 ? '' : '-'}${Math.abs(diff).toFixed(2)}`,
        unit: 'V DC',
        numericValue: diff,
        continuityBeep: false,
        note: `${rLabel} ↔ ${bLabel}`,
      };
    }

    if (this.multimeterMode === 'mA') {
      const val = Math.max(currents[r] ?? 0, currents[b] ?? 0);
      return {
        mode: 'mA',
        redPin: r,
        blackPin: b,
        displayText: val >= 1000 ? (val / 1000).toFixed(2) : val.toFixed(1),
        unit: val >= 1000 ? 'A DC' : 'mA DC',
        numericValue: val,
        continuityBeep: false,
        note: `Hat akımı tahmini (${rLabel})`,
      };
    }

    // OHM / Süreklilik modu
    const sameNet = uf.same(r, b);
    if (sameNet) {
      return {
        mode: 'OHM',
        redPin: r,
        blackPin: b,
        displayText: '0.18',
        unit: 'Ω (BİP)',
        numericValue: 0.18,
        continuityBeep: true,
        note: 'İletken süreklilik var (< 1Ω)',
      };
    }
    // Pull-up direnç ölçümü
    if (
      (uf.same(r, 'dht_data') && uf.same(b, 'ard_5v')) ||
      (uf.same(b, 'dht_data') && uf.same(r, 'ard_5v'))
    ) {
      return {
        mode: 'OHM',
        redPin: r,
        blackPin: b,
        displayText: '10.0',
        unit: 'kΩ',
        numericValue: 10000,
        continuityBeep: false,
        note: 'DHT22 Pull-up direnci (R1)',
      };
    }
    if (
      (uf.same(r, 'ds_data') && uf.same(b, 'ard_5v')) ||
      (uf.same(b, 'ds_data') && uf.same(r, 'ard_5v'))
    ) {
      return {
        mode: 'OHM',
        redPin: r,
        blackPin: b,
        displayText: '4.70',
        unit: 'kΩ',
        numericValue: 4700,
        continuityBeep: false,
        note: 'DS18B20 Pull-up direnci (R2)',
      };
    }
    if ((power5Ok && (uf.same(r, 'ard_5v') || uf.same(b, 'ard_5v'))) || (power12Ok && (uf.same(r, 'smps_12v') || uf.same(b, 'smps_12v')))) {
      return {
        mode: 'OHM',
        redPin: r,
        blackPin: b,
        displayText: '33.4',
        unit: 'Ω (Yük)',
        numericValue: 33.4,
        continuityBeep: false,
        note: 'Paralel sensör / MQ-135 eşdeğeri',
      };
    }
    return {
      mode: 'OHM',
      redPin: r,
      blackPin: b,
      displayText: 'O.L',
      unit: 'MΩ',
      numericValue: Infinity,
      continuityBeep: false,
      note: 'Açık devre (yalıtkan)',
    };
  }

  /** Enes Öztürk imzalı teknik şema & netlist raporu üretir */
  public generateTechnicalReport(): string {
    const s = this.state;
    const now = new Date().toLocaleString('tr-TR');
    const lines = [
      '========================================================================',
      '  ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0',
      '  TEKNİK ŞEMA, NETLİST VE ANLIK DEVRE ANALİZ RAPORU',
      '========================================================================',
      `Baş Mimar & Tek Sahibi : Enes Öztürk`,
      `Rapor Tarihi           : ${now}`,
      `Çalışma Modu           : ${s.autoMode ? 'OTOMATİK (Histerezis)' : 'MANUEL (Seri Port)'}`,
      `Toplam Jumper Kablo    : ${this.wires.length} adet`,
      '',
      '--- 1. GÜÇ BARALARI VE ARIZA DURUMU ---',
      `5V Bara Voltajı        : ${s.rail5V.toFixed(2)} V (Çekilen Akım: ${s.current5VmA} mA)`,
      `3.3V Bara Voltajı      : ${s.rail3V3.toFixed(2)} V`,
      `12V SMPS Barası        : ${s.rail12V.toFixed(2)} V (Çekilen Akım: ${s.current12VmA} mA)`,
      `Röle 12V SMPS Bağlı mı?: ${s.smpsConnectedToRelay ? 'EVET' : 'HAYIR (Aktüatörler çalışmaz)'}`,
      `AMS1117 Regülatör Isısı: ${s.regulatorTemp.toFixed(1)} °C`,
      `Kısa Devre / Sigorta   : ${s.shortCircuit ? s.shortType : s.fuseTripped ? 'SİGORTA ATMIŞ' : 'NORMAL'}`,
      '',
      '--- 2. ANLIK SENSÖR OKUMALARI ---',
      `DHT22 Sıcaklık         : ${s.readTemp !== null ? s.readTemp.toFixed(1) + ' °C' : 'BAĞLI DEĞİL (NaN)'}`,
      `DHT22 Bağıl Nem        : ${s.readHumidity !== null ? s.readHumidity.toFixed(1) + ' %' : 'BAĞLI DEĞİL (NaN)'}`,
      `Kapasitif Toprak Nem   : ${s.connected.soil ? `${s.readSoilMoisture}% (${s.readSoilVoltage.toFixed(2)} V)` : 'BAĞLI DEĞİL'}`,
      `BH1750 Işık Şiddeti    : ${s.readLux !== null ? s.readLux + ' Lux' : 'I2C HATASI'}`,
      `MQ-135 CO2 / Gaz       : ${s.connected.mq135 ? s.readCo2 + ' ppm' : 'BAĞLI DEĞİL'}`,
      `DS18B20 Toprak Sıcaklık: ${s.readSoilTemp.toFixed(1)} °C${!s.connected.ds18b20 ? ' (BAĞLI DEĞİL)' : ''}`,
      '',
      '--- 3. AKTİF HİSTEREZİS EŞİKLERİ ---',
      `Toprak Nem (Pompa)     : < ${this.thresholds.soilLow}% AÇ  |  > ${this.thresholds.soilHigh}% KAPAT`,
      `Sıcaklık (Egzos Fan)   : > ${this.thresholds.tempFanOn}°C AÇ |  < ${this.thresholds.tempFanOff}°C KAPAT`,
      `Sıcaklık (Isıtıcı)     : < ${this.thresholds.tempHeatOn}°C AÇ |  > ${this.thresholds.tempHeatOff}°C KAPAT`,
      `Işık (Grow Light)      : < ${this.thresholds.luxLow} lx AÇ |  > ${this.thresholds.luxHigh} lx KAPAT`,
      `Nem (Ultrasonik Sis)   : < ${this.thresholds.humMistOn}% AÇ  |  > ${this.thresholds.humMistOff}% KAPAT`,
      '',
      '--- 4. BAĞLI KABLO NETLİST TABLOSU ---',
      ...this.wires.map(
        (w, i) =>
          `${String(i + 1).padStart(2, '0')}. [${w.color.toUpperCase().padEnd(6)}] ${PIN_MAP[w.from]?.label ?? w.from}  <--->  ${PIN_MAP[w.to]?.label ?? w.to}`
      ),
      '',
      '========================================================================',
      '© Enes Öztürk — Enes-Circuit 3D Akıllı Sera Otomasyon Laboratuvarı v1.0',
      '========================================================================',
    ];
    return lines.join('\n');
  }
}
