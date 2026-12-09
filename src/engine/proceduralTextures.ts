/**
 * ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
 * Prosedürel Yüksek Çözünürlüklü Canvas2D PBR Dokuları (Sıfır Harici Dosya / 404)
 */

import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeColorTex(
  canvas: HTMLCanvasElement,
  maxAniso: number,
  repeat?: [number, number]
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat[0], repeat[1]);
  }
  tex.needsUpdate = true;
  return tex;
}

/** Zengin ceviz/meşe mühendis çalışma masası ahşap dokusu */
export function createWoodWorkbenchTexture(maxAniso: number): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const [c, ctx] = makeCanvas(1024, 1024);
  const [rc, rctx] = makeCanvas(512, 512);

  // Temel sıcak koyu ceviz tonu
  const baseGrad = ctx.createLinearGradient(0, 0, 1024, 0);
  baseGrad.addColorStop(0, '#3a271a');
  baseGrad.addColorStop(0.35, '#463020');
  baseGrad.addColorStop(0.7, '#382518');
  baseGrad.addColorStop(1, '#422c1d');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  rctx.fillStyle = '#9c9c9c';
  rctx.fillRect(0, 0, 512, 512);

  // Ahşap tahta birleşim çizgileri ve damarlar
  const planks = 6;
  const plankH = 1024 / planks;
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    const toneShift = (p % 3 - 1) * 9;
    ctx.fillStyle = `rgba(${68 + toneShift}, ${44 + toneShift}, ${28 + toneShift}, 0.28)`;
    ctx.fillRect(0, y0, 1024, plankH);

    // İnce yatay lifler
    for (let i = 0; i < 65; i++) {
      const ly = y0 + (i / 65) * plankH;
      const alpha = 0.04 + ((i * 19 + p * 7) % 11) * 0.009;
      ctx.strokeStyle = i % 2 === 0 ? `rgba(22, 12, 6, ${alpha})` : `rgba(110, 74, 46, ${alpha * 0.65})`;
      ctx.lineWidth = 1 + (i % 3) * 0.7;
      ctx.beginPath();
      ctx.moveTo(0, ly);
      for (let x = 0; x <= 1024; x += 64) {
        const wave = Math.sin(x * 0.008 + p * 2.1 + i * 0.14) * 3.2;
        ctx.lineTo(x, ly + wave);
      }
      ctx.stroke();

      rctx.strokeStyle = i % 2 === 0 ? 'rgba(190,190,190,0.08)' : 'rgba(115,115,115,0.08)';
      rctx.beginPath();
      rctx.moveTo(0, ly / 2);
      rctx.lineTo(512, ly / 2);
      rctx.stroke();
    }

    // Tahta derz çizgisi
    ctx.fillStyle = 'rgba(16, 9, 5, 0.55)';
    ctx.fillRect(0, y0, 1024, 2);
  }

  const map = finalizeColorTex(c, maxAniso, [2, 2]);
  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 2);
  roughnessMap.anisotropy = maxAniso;
  return { map, roughnessMap };
}

/** Anti-statik koyu ESD kesim matı + Enes Öztürk bakır/altın baskı imzası */
export function createEsdMatTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1600, 1024);

  // Koyu mat petrol-slate ESD yüzey
  ctx.fillStyle = '#111b24';
  ctx.fillRect(0, 0, 1600, 1024);

  // İnce metrik ızgara
  ctx.strokeStyle = 'rgba(110, 175, 165, 0.09)';
  ctx.lineWidth = 1;
  for (let x = 40; x <= 1560; x += 20) {
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x, 960);
    ctx.stroke();
  }
  for (let y = 40; y <= 960; y += 20) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(1560, y);
    ctx.stroke();
  }

  // Ana 100px ızgara
  ctx.strokeStyle = 'rgba(120, 200, 185, 0.2)';
  ctx.lineWidth = 1.5;
  for (let x = 40; x <= 1560; x += 100) {
    ctx.beginPath();
    ctx.moveTo(x, 40);
    ctx.lineTo(x, 960);
    ctx.stroke();
  }
  for (let y = 40; y <= 960; y += 100) {
    ctx.beginPath();
    ctx.moveTo(40, y);
    ctx.lineTo(1560, y);
    ctx.stroke();
  }

  // Dış çerçeve
  ctx.strokeStyle = 'rgba(217, 155, 67, 0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(36, 36, 1528, 952);

  // Cetvel işaretleri (alt kenar)
  ctx.fillStyle = 'rgba(180, 220, 212, 0.6)';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  for (let cm = 0; cm <= 30; cm++) {
    const x = 60 + cm * 49.3;
    ctx.fillRect(x, 950, 2, cm % 5 === 0 ? 18 : 10);
    if (cm % 5 === 0) ctx.fillText(`${cm}`, x - 6, 944);
  }

  // Bölge etiketleri (silkscreen)
  const zoneLabel = (text: string, x: number, y: number) => {
    ctx.fillStyle = 'rgba(180, 215, 210, 0.42)';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText(text, x, y);
  };
  zoneLabel('SMPS 12V 5A + LM2596', 110, 130);
  zoneLabel('4-KANAL OPTOKUPLOR ROLE (5V/12V)', 520, 130);
  zoneLabel('MIKRO-SERA & AKTUATORLER', 1100, 130);
  zoneLabel('ARDUINO KONTROLCU', 170, 885);
  zoneLabel('830-PIN BREADBOARD / BAKIR BUS', 640, 885);
  zoneLabel('20x4 I2C LCD', 1200, 885);

  // Bakır renkli Enes Öztürk imza şeridi
  ctx.fillStyle = '#d99b43';
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0', 800, 922);
  ctx.textAlign = 'left';

  return finalizeColorTex(c, maxAniso);
}

/** Arduino Mega 2560 / Uno R3 PCB Silkscreen dokusu */
export function createArduinoPcbTexture(
  boardType: 'mega' | 'uno',
  maxAniso: number
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 560);

  // Klasik Arduino turkuaz-mavi solder mask
  const grad = ctx.createLinearGradient(0, 0, 1024, 560);
  grad.addColorStop(0, '#0b5c6e');
  grad.addColorStop(0.5, '#0d6f82');
  grad.addColorStop(1, '#084b59');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 560);

  // PCB bakır izleri (ince açık turkuaz)
  ctx.strokeStyle = 'rgba(85, 200, 215, 0.16)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 24; i++) {
    const x = 180 + i * 28;
    ctx.beginPath();
    ctx.moveTo(x, 60);
    ctx.lineTo(x, 190);
    ctx.lineTo(x + (i % 2 === 0 ? 18 : -18), 230);
    ctx.lineTo(x + (i % 2 === 0 ? 18 : -18), 490);
    ctx.stroke();
  }

  // Beyaz silkscreen çerçeve
  ctx.strokeStyle = 'rgba(255,255,255,0.82)';
  ctx.lineWidth = 4;
  ctx.strokeRect(18, 18, 988, 524);

  // Başlık & Enes Öztürk bakır baskı
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 42px "Barlow Condensed", sans-serif';
  ctx.fillText(boardType === 'mega' ? 'ARDUINO MEGA 2560 R3' : 'ARDUINO UNO R3', 280, 155);

  ctx.fillStyle = '#f5c26b';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('ENES ÖZTÜRK — AKILLI SERA LAB v1.0', 280, 188);

  // Pin etiketleri (Üst dijital)
  const dLabels = ['D11', 'D10', 'D9', 'D8', 'D7', 'D6', 'D5', 'D4', 'D3', 'D2'];
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 17px "JetBrains Mono", monospace';
  dLabels.forEach((lbl, i) => {
    ctx.fillText(lbl, 128 + i * 74, 86);
  });

  // Pin etiketleri (Alt güç & analog)
  const aLabels = ['3V3', '5V', 'GND', 'A0', 'A1', 'A4/SDA', 'A5/SCL'];
  const aPos = [195, 275, 355, 495, 575, 695, 795];
  aLabels.forEach((lbl, i) => {
    ctx.fillText(lbl, aPos[i], 492);
  });

  // LED etiketleri
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('ON', 835, 365);
  ctx.fillText('L(13)', 825, 225);
  ctx.fillText('TX', 330, 290);
  ctx.fillText('RX', 330, 330);
  ctx.fillText('AMS1117-5V', 148, 392);

  // Montaj delikleri (altın pad)
  const holes: Array<[number, number]> = [
    [54, 54],
    [970, 54],
    [54, 506],
    [970, 506],
  ];
  holes.forEach(([hx, hy]) => {
    ctx.fillStyle = '#d4af37';
    ctx.beginPath();
    ctx.arc(hx, hy, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#08252d';
    ctx.beginPath();
    ctx.arc(hx, hy, 10, 0, Math.PI * 2);
    ctx.fill();
  });

  return finalizeColorTex(c, maxAniso);
}

/** 830-Pin Breadboard üst yüzey dokusu */
export function createBreadboardTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1280, 512);

  ctx.fillStyle = '#ebe8df';
  ctx.fillRect(0, 0, 1280, 512);

  // Üst ve alt kırmızı (+5V) / mavi (GND) şerit çizgileri
  ctx.fillStyle = '#c82828';
  ctx.fillRect(48, 22, 1184, 6);
  ctx.fillRect(48, 484, 1184, 6);

  ctx.fillStyle = '#1f56b5';
  ctx.fillRect(48, 86, 1184, 6);
  ctx.fillRect(48, 420, 1184, 6);

  // + / - işaretleri
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillStyle = '#c82828';
  ctx.fillText('+', 18, 34);
  ctx.fillText('+', 1244, 34);
  ctx.fillText('+', 18, 494);
  ctx.fillText('+', 1244, 494);
  ctx.fillStyle = '#1f56b5';
  ctx.fillText('−', 18, 96);
  ctx.fillText('−', 1244, 96);
  ctx.fillText('−', 18, 430);
  ctx.fillText('−', 1244, 430);

  // Orta oluk gölgesi
  const groove = ctx.createLinearGradient(0, 236, 0, 276);
  groove.addColorStop(0, '#c6c1b4');
  groove.addColorStop(0.5, '#dcd8cc');
  groove.addColorStop(1, '#c6c1b4');
  ctx.fillStyle = groove;
  ctx.fillRect(0, 236, 1280, 40);

  // Orta olukta Enes Öztürk imzası
  ctx.fillStyle = '#6b6557';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.fillText('ENES ÖZTÜRK — 830 PIN LAB BREADBOARD v1.0', 640, 261);
  ctx.textAlign = 'left';

  // Pin delikleri matrisi
  ctx.fillStyle = '#1b1d21';
  const cols = 60;
  for (let col = 0; col < cols; col++) {
    const x = 58 + col * 19.6;
    // Güç rayları (5'li gruplar)
    if (col % 6 !== 5) {
      ctx.fillRect(x, 42, 7, 7);
      ctx.fillRect(x, 66, 7, 7);
      ctx.fillRect(x, 438, 7, 7);
      ctx.fillRect(x, 462, 7, 7);
    }
    // Üst a-e
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(x, 118 + r * 22, 7, 7);
    }
    // Alt f-j
    for (let r = 0; r < 5; r++) {
      ctx.fillRect(x, 294 + r * 22, 7, 7);
    }
    if (col % 5 === 0) {
      ctx.fillStyle = '#5e5a50';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.fillText(String(col + 1), x - 2, 110);
      ctx.fillText(String(col + 1), x - 2, 408);
      ctx.fillStyle = '#1b1d21';
    }
  }

  return finalizeColorTex(c, maxAniso);
}

/** Bakır imza plaketi */
export function createCopperPlaqueTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 160);
  const grad = ctx.createLinearGradient(0, 0, 1024, 160);
  grad.addColorStop(0, '#8f5525');
  grad.addColorStop(0.3, '#c9823f');
  grad.addColorStop(0.5, '#e2a35c');
  grad.addColorStop(0.8, '#b66e30');
  grad.addColorStop(1, '#7a451c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 160);

  // Koyu oyma çerçeve
  ctx.strokeStyle = '#2a1608';
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, 996, 132);

  // Köşe perçinleri
  [
    [36, 36],
    [988, 36],
    [36, 124],
    [988, 124],
  ].forEach(([x, y]) => {
    ctx.fillStyle = '#3b200c';
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = '#1d0e04';
  ctx.textAlign = 'center';
  ctx.font = '700 34px "Barlow Condensed", sans-serif';
  ctx.fillText('ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0', 512, 82);
  ctx.font = '600 17px "JetBrains Mono", monospace';
  ctx.fillText('ARDUINO OTOMASYON · DÜĞÜM VOLTAJ ANALİZİ · 12V SMPS İZOLASYON', 512, 118);

  return finalizeColorTex(c, maxAniso);
}

/** Endüstriyel 12V 5A SMPS metal ızgara dokusu */
export function createSmpsTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#9aa3ad';
  ctx.fillRect(0, 0, 512, 512);

  // Fırçalanmış metal çizgileri
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  for (let y = 0; y < 512; y += 3) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  // Altıgen / oval havalandırma delikleri
  ctx.fillStyle = '#1b2027';
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 10; col++) {
      if (row >= 3 && row <= 6 && col >= 2 && col <= 7) continue; // Etiket alanı
      ctx.beginPath();
      ctx.arc(46 + col * 46, 46 + row * 46, 12, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Sarı/Siyah teknik etiket
  ctx.fillStyle = '#f5f5f4';
  ctx.fillRect(112, 162, 288, 178);
  ctx.fillStyle = '#18181b';
  ctx.fillRect(112, 162, 288, 38);
  ctx.fillStyle = '#f59e0b';
  ctx.font = '700 20px "JetBrains Mono", monospace';
  ctx.fillText('SMPS S-60-12  60W', 142, 188);

  ctx.fillStyle = '#18181b';
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText('INPUT : 220V AC 50Hz', 132, 232);
  ctx.fillText('OUTPUT: +12V DC 5.0A', 132, 264);
  ctx.fillStyle = '#b91c1c';
  ctx.font = '700 15px "JetBrains Mono", monospace';
  ctx.fillText('ENES OZTURK LAB PSU', 132, 304);
  ctx.fillStyle = '#3f3f46';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('OCP / SCP PROTECTED', 132, 326);

  return finalizeColorTex(c, maxAniso);
}

/** Canlı 20×4 Mavi I2C Karakter LCD ekran güncelleyici */
export class LiveLcdCanvas {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public texture: THREE.CanvasTexture;
  private lastKey = '';

  constructor(maxAniso: number) {
    [this.canvas, this.ctx] = makeCanvas(640, 224);
    this.texture = finalizeColorTex(this.canvas, maxAniso);
    this.update(
      ['ENES OZTURK LAB v1.0', 'BASLATILIYOR...     ', '                    ', '                    '],
      true
    );
  }

  public update(lines: [string, string, string, string], powered: boolean): void {
    const key = `${powered ? 1 : 0}|${lines.join('|')}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const { ctx } = this;
    if (!powered) {
      ctx.fillStyle = '#09182e';
      ctx.fillRect(0, 0, 640, 224);
      this.texture.needsUpdate = true;
      return;
    }

    // Mavi LED arka aydınlatma gradyanı
    const g = ctx.createRadialGradient(320, 112, 30, 320, 112, 360);
    g.addColorStop(0, '#0f62fe');
    g.addColorStop(0.75, '#0742b5');
    g.addColorStop(1, '#042a7a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 640, 224);

    // 20×4 karakter hücre ızgarası (HD44780 görünümü)
    const padX = 20;
    const padY = 18;
    const cellW = (640 - padX * 2) / 20;
    const cellH = (224 - padY * 2) / 4;

    for (let r = 0; r < 4; r++) {
      for (let col = 0; col < 20; col++) {
        const x = padX + col * cellW;
        const y = padY + r * cellH;
        ctx.fillStyle = 'rgba(0, 18, 64, 0.24)';
        ctx.fillRect(x + 2, y + 3, cellW - 4, cellH - 6);

        const ch = lines[r]?.[col] ?? ' ';
        if (ch === '#') {
          ctx.fillStyle = 'rgba(218, 240, 255, 0.85)';
          ctx.fillRect(x + 3, y + 5, cellW - 6, cellH - 10);
        } else if (ch !== ' ') {
          ctx.fillStyle = '#eef8ff';
          ctx.font = '700 28px "JetBrains Mono", monospace';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch, x + cellW * 0.5, y + cellH * 0.52);
        }
      }
    }

    // İnce piksel tarama çizgileri
    ctx.fillStyle = 'rgba(0, 25, 90, 0.14)';
    for (let y = padY; y < 224 - padY; y += 4) {
      ctx.fillRect(padX, y, 640 - padX * 2, 1);
    }

    this.texture.needsUpdate = true;
  }
}

/** Canlı Dijital Multimetre LCD ekran güncelleyici */
export class LiveMultimeterCanvas {
  public canvas: HTMLCanvasElement;
  public ctx: CanvasRenderingContext2D;
  public texture: THREE.CanvasTexture;
  private lastKey = '';

  constructor(maxAniso: number) {
    [this.canvas, this.ctx] = makeCanvas(384, 192);
    this.texture = finalizeColorTex(this.canvas, maxAniso);
    this.update('5.00', 'V DC', 'DCV');
  }

  public update(value: string, unit: string, mode: string): void {
    const key = `${value}|${unit}|${mode}`;
    if (key === this.lastKey) return;
    this.lastKey = key;

    const { ctx } = this;
    ctx.fillStyle = '#9cab8f';
    ctx.fillRect(0, 0, 384, 192);

    // İç çerçeve gölgesi
    ctx.strokeStyle = 'rgba(25, 35, 20, 0.3)';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, 376, 184);

    // Üst mod göstergesi
    ctx.fillStyle = '#1b2416';
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`AUTO  ${mode}`, 22, 38);
    ctx.textAlign = 'right';
    ctx.fillText('EO-890D', 362, 38);

    // Ana büyük okuma
    ctx.font = '700 84px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText(value, 354, 132);

    // Birim
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(unit, 354, 170);

    this.texture.needsUpdate = true;
  }
}

/** Organik toprak dokusu (renk dinamik olarak ıslaklığa göre material.color ile koyulaşır) */
export function createSoilTexture(maxAniso: number): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#a8896c';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = (i * 97.3) % 512;
    const y = (i * 53.7 + Math.sin(i) * 40 + 512) % 512;
    const r = 1 + (i % 5) * 1.1;
    const dark = i % 3 === 0;
    ctx.fillStyle = dark ? 'rgba(55, 36, 22, 0.42)' : 'rgba(195, 165, 132, 0.28)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return finalizeColorTex(c, maxAniso);
}
