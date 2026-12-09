/**
 * ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
 * Ana Stüdyo Arayüzü (React + Three.js WebGL)
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  ChevronDown,
  ChevronUp,
  Code2,
  Cpu,
  Eye,
  FileText,
  Gauge,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Volume2,
  VolumeX,
  Zap,
  ZapOff,
} from 'lucide-react';
import {
  compileArduinoCode,
  DEFAULT_ARDUINO_INO,
} from './engine/arduinoCode';
import { labAudio } from './engine/audio';
import {
  CircuitSimulationEngine,
  CircuitState,
  DEFAULT_ENV,
  EnvironmentInput,
  MultimeterMode,
  PIN_MAP,
  WIRE_COLORS,
  WireColorKey,
} from './engine/circuitEngine';
import { COMPONENT_DATASHEETS } from './engine/datasheets';
import {
  CameraPresetKey,
  EnesCircuit3DScene,
  HoverInfo,
  InteractionMode,
} from './engine/scene3d';
import { ArduinoIdeDrawer } from './components/ArduinoIdeDrawer';
import { DatasheetModal } from './components/DatasheetModal';
import { EnvironmentDrawer } from './components/EnvironmentDrawer';
import { SplashOverlay } from './components/SplashOverlay';

const CAMERA_LABELS: Array<{ key: CameraPresetKey; label: string }> = [
  { key: 'overview', label: 'Genel' },
  { key: 'arduino', label: 'Arduino' },
  { key: 'sensors', label: 'Sensörler' },
  { key: 'relay', label: 'Röle 12V' },
  { key: 'greenhouse', label: 'Sera' },
  { key: 'lcd', label: 'LCD' },
];

const WIRE_COLOR_KEYS: WireColorKey[] = [
  'red',
  'black',
  'yellow',
  'green',
  'blue',
  'orange',
  'purple',
  'white',
];

function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<CircuitSimulationEngine | null>(null);
  const sceneRef = useRef<EnesCircuit3DScene | null>(null);

  // Ref tabanlı anlık etkileşim durumu (WebGL canvas yeniden kurulmaz)
  const modeRef = useRef<InteractionMode>('inspect');
  const wireStartRef = useRef<string | null>(null);
  const wireColorRef = useRef<WireColorKey>('yellow');
  const probeTargetRef = useRef<'red' | 'black'>('red');

  const [showSplash, setShowSplash] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const [mode, setMode] = useState<InteractionMode>('inspect');
  const [cameraPreset, setCameraPreset] = useState<CameraPresetKey>('overview');
  const [wireColor, setWireColor] = useState<WireColorKey>('yellow');
  const [wireStartPin, setWireStartPin] = useState<string | null>(null);
  const [probeTarget, setProbeTarget] = useState<'red' | 'black'>('red');
  const [dmmMode, setDmmMode] = useState<MultimeterMode>('DCV');
  const [xray, setXray] = useState(false);
  const [boardType, setBoardType] = useState<'mega' | 'uno'>('mega');
  const [muted, setMuted] = useState(false);
  const [paused, setPaused] = useState(false);

  const [activeDrawer, setActiveDrawer] = useState<'none' | 'env' | 'ide'>('none');
  const [selectedComponentId, setSelectedComponentId] = useState<string | null>(null);
  const [hoverInfo, setHoverInfo] = useState<HoverInfo | null>(null);

  const [envState, setEnvState] = useState<EnvironmentInput>({ ...DEFAULT_ENV });
  const [simState, setSimState] = useState<CircuitState>(() => {
    const tmp = new CircuitSimulationEngine();
    return tmp.state;
  });

  // Arduino IDE & Seri Port
  const [inoCode, setInoCode] = useState(DEFAULT_ARDUINO_INO);
  const [compileLogs, setCompileLogs] = useState<string[]>([
    'ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0',
    'Referans enes_akilli_sera.ino yüklü ve sanal ATmega2560 üzerinde çalışıyor.',
  ]);
  const [compileOk, setCompileOk] = useState(true);
  const [serialLogs, setSerialLogs] = useState<string[]>([
    '================================================',
    'ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0',
    'Seri Port Hazır (115200 baud). Komutlar için YARDIM yazın.',
    '================================================',
  ]);

  const appendSerial = useCallback((line: string) => {
    setSerialLogs((prev) => {
      const next = [...prev, line];
      return next.length > 140 ? next.slice(next.length - 140) : next;
    });
  }, []);

  // Tek seferlik WebGL & Simülasyon Motoru kurulumu
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new CircuitSimulationEngine();
    engineRef.current = engine;

    engine.onRelayChanged = (_ch, engaged) => {
      labAudio.playRelayClick(engaged);
    };
    engine.onShortCircuit = () => {
      labAudio.playShortCircuitSpark();
    };
    engine.onBuzzerPulse = () => {
      labAudio.playBuzzerBeep(0.14, 2400);
    };
    engine.onSerialLog = (line) => {
      appendSerial(line);
    };

    const scene = new EnesCircuit3DScene(mount, engine, {
      onSelectComponent: (id) => {
        if (COMPONENT_DATASHEETS[id]) {
          setSelectedComponentId(id);
          setActiveDrawer('none');
        }
      },
      onResetButtonClicked: () => {
        engine.resetFuse();
        labAudio.playUploadComplete();
      },
      onPinClicked: (pinId) => {
        if (modeRef.current === 'wire') {
          const start = wireStartRef.current;
          if (!start) {
            wireStartRef.current = pinId;
            setWireStartPin(pinId);
            scene.setWireStartPin(pinId);
            labAudio.playWireSnap(true);
          } else if (start === pinId) {
            wireStartRef.current = null;
            setWireStartPin(null);
            scene.setWireStartPin(null);
          } else {
            const added = engine.addWire(start, pinId, wireColorRef.current);
            wireStartRef.current = null;
            setWireStartPin(null);
            scene.setWireStartPin(null);
            if (added) {
              scene.rebuildAllWires();
              labAudio.playWireSnap(true);
              appendSerial(
                `[KABLO] Bağlandı: ${PIN_MAP[added.from]?.label} ↔ ${PIN_MAP[added.to]?.label} (${WIRE_COLORS[added.color].label})`
              );
            }
          }
        } else if (modeRef.current === 'multimeter') {
          if (probeTargetRef.current === 'red') {
            engine.redProbePin = pinId;
            probeTargetRef.current = 'black';
            setProbeTarget('black');
          } else {
            engine.blackProbePin = pinId;
            probeTargetRef.current = 'red';
            setProbeTarget('red');
          }
          scene.updateMultimeterProbesVisual();
          labAudio.playWireSnap(true);
          if (engine.multimeterMode === 'OHM') {
            const updated = engine.step(0.001);
            if (updated.multimeter.continuityBeep) {
              labAudio.playBuzzerBeep(0.18, 3100);
            }
          }
        }
      },
      onWireClicked: (wireId) => {
        if (modeRef.current !== 'wire') return;
        const target = engine.wires.find((w) => w.id === wireId);
        if (engine.removeWire(wireId)) {
          scene.rebuildAllWires();
          labAudio.playWireSnap(false);
          if (target) {
            appendSerial(
              `[KABLO] Söküldü: ${target.label ?? `${target.from} ↔ ${target.to}`}`
            );
          }
        }
      },
      onHoverChange: (info) => {
        setHoverInfo(info);
      },
      onStateSnapshot: (snapshot) => {
        setSimState(snapshot);
        if (engine.env.autoDayNight) {
          setEnvState({ ...engine.env });
        }
      },
      onContextLost: (lost) => {
        setContextLost(lost);
      },
    });
    sceneRef.current = scene;

    return () => {
      scene.dispose();
      sceneRef.current = null;
      engineRef.current = null;
    };
  }, [appendSerial]);

  // Klavye kısayolu: H (HUD gizle/göster), Escape (kablo/çekmece iptal)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'TEXTAREA' || tag === 'INPUT') return;
      if (e.key === 'h' || e.key === 'H') {
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (wireStartRef.current) {
          wireStartRef.current = null;
          setWireStartPin(null);
          sceneRef.current?.setWireStartPin(null);
        } else {
          setSelectedComponentId(null);
          setActiveDrawer('none');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Mod değişimi
  const handleModeChange = (next: InteractionMode) => {
    modeRef.current = next;
    setMode(next);
    wireStartRef.current = null;
    setWireStartPin(null);
    sceneRef.current?.setMode(next);
    if (next !== 'inspect') setSelectedComponentId(null);
  };

  const handleCameraPreset = (preset: CameraPresetKey) => {
    setCameraPreset(preset);
    sceneRef.current?.focusCamera(preset);
  };

  const handleWireColorChange = (c: WireColorKey) => {
    wireColorRef.current = c;
    setWireColor(c);
    sceneRef.current?.setActiveWireColor(c);
  };

  const handleDmmModeChange = (m: MultimeterMode) => {
    setDmmMode(m);
    if (engineRef.current) {
      engineRef.current.multimeterMode = m;
      sceneRef.current?.updateMultimeterProbesVisual();
    }
  };

  const handleToggleXray = () => {
    const next = !xray;
    setXray(next);
    sceneRef.current?.setXrayMode(next);
  };

  const handleToggleBoard = () => {
    const next = boardType === 'mega' ? 'uno' : 'mega';
    setBoardType(next);
    sceneRef.current?.setBoardType(next);
    appendSerial(`[KART] Hedef kart değiştirildi: Arduino ${next === 'mega' ? 'Mega 2560 R3' : 'Uno R3'}`);
  };

  const handleToggleMute = () => {
    const next = !muted;
    setMuted(next);
    labAudio.muted = next;
  };

  const handleTogglePause = () => {
    const next = !paused;
    setPaused(next);
    if (sceneRef.current) sceneRef.current.paused = next;
  };

  const handleChangeEnv = (patch: Partial<EnvironmentInput>) => {
    if (!engineRef.current) return;
    engineRef.current.env = { ...engineRef.current.env, ...patch };
    setEnvState({ ...engineRef.current.env });
  };

  const handleApplySoil = (val: number) => {
    if (!engineRef.current) return;
    engineRef.current.actualSoilMoisture = val;
  };

  const handleResetEnv = () => {
    if (!engineRef.current) return;
    engineRef.current.env = { ...DEFAULT_ENV };
    engineRef.current.actualTemp = 24.8;
    engineRef.current.actualHumidity = 55;
    engineRef.current.actualSoilMoisture = 46;
    setEnvState({ ...DEFAULT_ENV });
  };

  const handleCompileAndUpload = () => {
    const result = compileArduinoCode(inoCode);
    setCompileLogs(result.logs);
    setCompileOk(result.success);
    if (result.success && engineRef.current) {
      engineRef.current.thresholds = result.thresholds;
      engineRef.current.triggerUploadBlink();
      labAudio.playUploadComplete();
      appendSerial(
        `[DERLEYİCİ] Yeni yazılım yüklendi (${result.flashBytes} B). Toprak<${result.thresholds.soilLow}% | Fan>${result.thresholds.tempFanOn}°C | Işık<${result.thresholds.luxLow}lx`
      );
    } else {
      labAudio.playBuzzerBeep(0.22, 620);
    }
  };

  const handleSendSerial = (cmd: string) => {
    if (!engineRef.current) return;
    appendSerial(`> ${cmd}`);
    const resp = engineRef.current.sendSerialCommand(cmd);
    if (resp) appendSerial(resp);
  };

  const handleDownloadIno = () => {
    downloadTextFile('enes_akilli_sera.ino', inoCode, 'text/x-c++src;charset=utf-8');
  };

  const handleDownloadReport = () => {
    if (!engineRef.current) return;
    const report = engineRef.current.generateTechnicalReport();
    downloadTextFile('enes_ozturk_akilli_sera_rapor.txt', report);
  };

  const handleToggleSmps = () => {
    if (!engineRef.current || !sceneRef.current) return;
    const attached = engineRef.current.toggleSmps12V();
    sceneRef.current.rebuildAllWires();
    labAudio.playWireSnap(attached);
  };

  const handleShortTest = () => {
    if (!engineRef.current || !sceneRef.current) return;
    engineRef.current.triggerTestShortCircuit();
    sceneRef.current.rebuildAllWires();
  };

  const handleClearShort = () => {
    if (!engineRef.current || !sceneRef.current) return;
    engineRef.current.clearShortCircuitWires();
    sceneRef.current.rebuildAllWires();
    labAudio.playUploadComplete();
  };

  const handleResetWires = () => {
    if (!engineRef.current || !sceneRef.current) return;
    engineRef.current.resetWires();
    sceneRef.current.rebuildAllWires();
    labAudio.playUploadComplete();
    appendSerial('[KABLO] Fabrika çıkışlı 39 jumper kablo bağlantısı geri yüklendi.');
  };

  const selectedSheet = selectedComponentId ? COMPONENT_DATASHEETS[selectedComponentId] : null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#0b0f14] text-slate-100">
      {/* İzole Tam Ekran 3D WebGL Viewport */}
      <div ref={canvasMountRef} className="absolute inset-0 h-full w-full" />

      {/* WebGL Context Lost Yedek Ekranı */}
      {contextLost && (
        <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#0b0f14]/95 p-6 text-center">
          <div className="max-w-sm border border-slate-700 bg-[#121923] p-6">
            <h2 className="font-display text-xl font-bold text-amber-400">
              WebGL Bağlamı Askıya Alındı
            </h2>
            <p className="mt-2 text-xs text-slate-300">
              Grafik bağlamı geri yükleniyor. Sorun sürerse sayfayı yenileyin.
            </p>
          </div>
        </div>
      )}

      {/* Minimal Üst Şerit (Tek Satır, 3 Bölge) */}
      <header className="pointer-events-none fixed inset-x-0 top-0 z-20 flex h-12 items-center justify-between gap-6 border-b border-slate-800/90 bg-[#0c1118]/94 px-5">
        <div className="pointer-events-auto font-display text-lg font-bold tracking-wide text-slate-100 whitespace-nowrap shrink-0">
          Enes-Circuit 3D
        </div>

        <div className="hidden lg:flex items-center gap-3 font-mono text-[11.5px] text-slate-400 tabular-nums whitespace-nowrap overflow-hidden">
          <span className="text-amber-400 font-semibold">
            ENES ÖZTÜRK LAB v1.0
          </span>
          <span aria-hidden="true">·</span>
          <span>
            5V: <strong className="text-slate-200">{simState.rail5V.toFixed(2)}V</strong> ({simState.current5VmA}mA)
          </span>
          <span aria-hidden="true">·</span>
          <span>
            12V:{' '}
            <strong className={simState.smpsConnectedToRelay ? 'text-slate-200' : 'text-amber-400'}>
              {simState.smpsConnectedToRelay ? `${simState.rail12V.toFixed(2)}V` : 'KESİK'}
            </strong>{' '}
            ({simState.current12VmA}mA)
          </span>
          <span aria-hidden="true">·</span>
          <span>
            T: <strong className="text-slate-200">{simState.readTemp !== null ? `${simState.readTemp.toFixed(1)}°C` : 'NaN'}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Toprak: <strong className="text-emerald-400">%{simState.readSoilMoisture}</strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Işık: <strong className="text-slate-200">{simState.readLux !== null ? `${simState.readLux} lx` : 'ERR'}</strong>
          </span>
        </div>

        <div className="pointer-events-auto flex items-center shrink-0">
          <button
            type="button"
            onClick={handleDownloadReport}
            className="inline-flex items-center gap-1.5 border border-slate-700 bg-[#141c27] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-amber-500 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="h-3.5 w-3.5" />
            Rapor İndir
          </button>
        </div>
      </header>

      {/* Kısa Devre / Atmış Sigorta Uyarı Bandı (Yalnızca gerçek arızada görünür) */}
      {(simState.shortCircuit || simState.fuseTripped) && (
        <div className="fixed left-1/2 top-14 z-30 -translate-x-1/2 w-[min(680px,94vw)] border border-red-500/80 bg-[#240c0e] px-4 py-2.5 shadow-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-red-100">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0" />
            <span className="font-mono">
              {simState.shortCircuit
                ? `${simState.shortType} · AMS1117: ${simState.regulatorTemp.toFixed(0)}°C`
                : `500mA Polyfuse Sigortası Atmış · AMS1117: ${simState.regulatorTemp.toFixed(0)}°C`}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClearShort}
            className="bg-red-500 px-3 py-1 text-xs font-semibold text-white hover:bg-red-400 transition-colors whitespace-nowrap cursor-pointer"
          >
            {simState.shortCircuit ? 'Kısa Devreyi Temizle & Sıfırla' : 'Sigortayı Sıfırla'}
          </button>
        </div>
      )}

      {/* 3D Hover Bilgi Etiketi */}
      {hoverInfo && !showSplash && (
        <div
          className="pointer-events-none fixed z-40 border border-slate-600/90 bg-[#0d131b]/95 px-2.5 py-1.5 shadow-lg"
          style={{
            left: Math.min(window.innerWidth - 240, hoverInfo.x + 14),
            top: Math.max(54, hoverInfo.y - 42),
          }}
        >
          <div className="text-xs font-semibold text-slate-100 whitespace-nowrap">
            {hoverInfo.title}
          </div>
          <div className="font-mono text-[10.5px] text-amber-400 whitespace-nowrap">
            {hoverInfo.subtitle}
          </div>
        </div>
      )}

      {/* Bileşen Veri Sayfası (Datasheet) */}
      {selectedSheet && (
        <DatasheetModal
          sheet={selectedSheet}
          state={simState}
          onClose={() => setSelectedComponentId(null)}
        />
      )}

      {/* Ortam Simülatörü Çekmecesi */}
      {activeDrawer === 'env' && (
        <EnvironmentDrawer
          env={envState}
          state={simState}
          onChangeEnv={handleChangeEnv}
          onApplySoilMoisture={handleApplySoil}
          onResetEnv={handleResetEnv}
          onClose={() => setActiveDrawer('none')}
        />
      )}

      {/* Dahili Arduino IDE & Seri Port Çekmecesi */}
      {activeDrawer === 'ide' && (
        <ArduinoIdeDrawer
          code={inoCode}
          onChangeCode={setInoCode}
          onCompileAndUpload={handleCompileAndUpload}
          onResetCode={() => setInoCode(DEFAULT_ARDUINO_INO)}
          onDownloadIno={handleDownloadIno}
          compileLogs={compileLogs}
          compileOk={compileOk}
          serialLogs={serialLogs}
          onSendSerial={handleSendSerial}
          onClearSerial={() => setSerialLogs([])}
          autoMode={simState.autoMode}
          onClose={() => setActiveDrawer('none')}
        />
      )}

      {/* Birleşik Katlanabilir Alt Kontrol Rıhtımı (Zero Viewport Occlusion) */}
      <div
        className={`fixed bottom-4 left-1/2 z-20 -translate-x-1/2 w-[min(1060px,96vw)] transition-transform duration-200 ${
          dockCollapsed ? 'translate-y-[calc(100%-22px)]' : 'translate-y-0'
        }`}
      >
        {/* Katlama Tutamacı */}
        <div className="flex justify-center">
          <button
            type="button"
            onClick={() => setDockCollapsed((prev) => !prev)}
            className="inline-flex items-center gap-1 border border-b-0 border-slate-700/80 bg-[#0f151e] px-3 py-0.5 text-[11px] font-medium text-slate-300 hover:text-amber-400 transition-colors cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" />
                Kontrolleri Göster (H)
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" />
                Gizle (H)
              </>
            )}
          </button>
        </div>

        {/* Bağlamsal Alt Şerit: Kablolama Modu */}
        {!dockCollapsed && mode === 'wire' && (
          <div className="flex flex-wrap items-center justify-between gap-2 border border-b-0 border-slate-700/80 bg-[#121a25] px-3 py-2 text-xs">
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 mr-1">Kablo Rengi:</span>
              {WIRE_COLOR_KEYS.map((ck) => (
                <button
                  key={ck}
                  type="button"
                  onClick={() => handleWireColorChange(ck)}
                  title={WIRE_COLORS[ck].label}
                  className={`h-5 w-5 border cursor-pointer transition-transform ${
                    wireColor === ck
                      ? 'border-white scale-110'
                      : 'border-slate-600 opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: WIRE_COLORS[ck].hex }}
                />
              ))}
              <span className="ml-2 font-mono text-[11px] text-amber-300 hidden md:inline">
                {wireStartPin
                  ? `Başlangıç: ${PIN_MAP[wireStartPin]?.label} → Hedef pini tıklayın`
                  : 'Pinlere tıklayıp bağlayın · Kabloya tıklayıp sökün'}
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleToggleSmps}
                className={`inline-flex items-center gap-1 border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                  simState.smpsConnectedToRelay
                    ? 'border-slate-600 bg-[#182230] text-slate-200 hover:border-amber-500'
                    : 'border-amber-500 bg-amber-500/20 text-amber-300'
                }`}
              >
                {simState.smpsConnectedToRelay ? (
                  <>
                    <ZapOff className="h-3 w-3" /> 12V SMPS Kes
                  </>
                ) : (
                  <>
                    <Zap className="h-3 w-3" /> 12V SMPS Bağla
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={handleShortTest}
                className="inline-flex items-center gap-1 border border-red-700/80 bg-red-950/60 px-2 py-1 text-[11px] font-medium text-red-200 hover:bg-red-900/70 cursor-pointer"
              >
                <AlertTriangle className="h-3 w-3" />
                5V–GND Kısa Devre Testi
              </button>
              <button
                type="button"
                onClick={handleResetWires}
                className="inline-flex items-center gap-1 border border-slate-600 bg-[#182230] px-2 py-1 text-[11px] text-slate-200 hover:border-slate-400 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                Sıfırla
              </button>
            </div>
          </div>
        )}

        {/* Bağlamsal Alt Şerit: Sanal Dijital Multimetre */}
        {!dockCollapsed && mode === 'multimeter' && (
          <div className="flex flex-wrap items-center justify-between gap-3 border border-b-0 border-slate-700/80 bg-[#121a25] px-4 py-2 text-xs">
            <div className="flex items-center gap-3">
              <div className="border border-slate-600 bg-[#9cab8f] px-3 py-1 font-mono text-base font-bold text-[#141d10] tabular-nums">
                {simState.multimeter.displayText}{' '}
                <span className="text-xs">{simState.multimeter.unit}</span>
              </div>
              <div className="flex items-center border border-slate-700 bg-[#0c121a] p-0.5">
                {(['DCV', 'mA', 'OHM'] as MultimeterMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => handleDmmModeChange(m)}
                    className={`px-2.5 py-1 font-mono text-[11px] font-semibold cursor-pointer ${
                      dmmMode === m
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {m === 'DCV' ? 'DC V' : m === 'mA' ? 'Akım mA' : 'Direnç Ω'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
              <button
                type="button"
                onClick={() => {
                  probeTargetRef.current = 'red';
                  setProbeTarget('red');
                  sceneRef.current?.setActiveProbeTarget('red');
                }}
                className={`border px-2 py-1 cursor-pointer ${
                  probeTarget === 'red'
                    ? 'border-red-500 bg-red-600/25 text-red-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                + Kırmızı: {PIN_MAP[simState.multimeter.redPin]?.label}
              </button>
              <button
                type="button"
                onClick={() => {
                  probeTargetRef.current = 'black';
                  setProbeTarget('black');
                  sceneRef.current?.setActiveProbeTarget('black');
                }}
                className={`border px-2 py-1 cursor-pointer ${
                  probeTarget === 'black'
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-900 text-slate-300'
                }`}
              >
                − Siyah: {PIN_MAP[simState.multimeter.blackPin]?.label}
              </button>
            </div>
          </div>
        )}

        {/* Ana Alt Kontrol Rıhtımı */}
        <div className="flex flex-wrap items-center justify-between gap-2 border border-slate-700/80 bg-[#0e141d] px-3 py-2 shadow-2xl">
          {/* Etkileşim Modları */}
          <div className="flex items-center border border-slate-800 bg-[#090e15] p-0.5">
            <button
              type="button"
              onClick={() => handleModeChange('inspect')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                mode === 'inspect'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              İncele
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('wire')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                mode === 'wire'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Cable className="h-3.5 w-3.5" />
              Kablola
            </button>
            <button
              type="button"
              onClick={() => handleModeChange('multimeter')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                mode === 'multimeter'
                  ? 'bg-amber-500 text-slate-950 font-semibold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Gauge className="h-3.5 w-3.5" />
              Multimetre
            </button>
          </div>

          {/* Kamera Açıları */}
          <div className="hidden md:flex items-center gap-0.5 border-l border-r border-slate-800 px-2">
            {CAMERA_LABELS.map((cp) => (
              <button
                key={cp.key}
                type="button"
                onClick={() => handleCameraPreset(cp.key)}
                className={`px-2 py-1.5 text-xs whitespace-nowrap transition-colors cursor-pointer ${
                  cameraPreset === cp.key
                    ? 'bg-slate-800 text-amber-400 font-medium'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {cp.label}
              </button>
            ))}
          </div>

          {/* Çekmeceler & Atölye Araçları */}
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setSelectedComponentId(null);
                setActiveDrawer((d) => (d === 'env' ? 'none' : 'env'));
              }}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeDrawer === 'env'
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                  : 'border-slate-700 bg-[#141c27] text-slate-200 hover:border-slate-500'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              Ortam
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedComponentId(null);
                setActiveDrawer((d) => (d === 'ide' ? 'none' : 'ide'));
              }}
              className={`inline-flex items-center gap-1.5 border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap cursor-pointer ${
                activeDrawer === 'ide'
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                  : 'border-slate-700 bg-[#141c27] text-slate-200 hover:border-slate-500'
              }`}
            >
              <Code2 className="h-3.5 w-3.5" />
              Arduino IDE
            </button>
            <button
              type="button"
              onClick={handleToggleXray}
              title="Breadboard iç bakır yollarını şeffaf göster"
              className={`inline-flex items-center gap-1 border px-2 py-1.5 text-xs whitespace-nowrap cursor-pointer ${
                xray
                  ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                  : 'border-slate-700 bg-[#141c27] text-slate-300 hover:text-white'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              X-Ray
            </button>
            <button
              type="button"
              onClick={handleToggleBoard}
              title="Arduino Mega 2560 / Uno R3 değiştir"
              className="hidden sm:inline-flex items-center gap-1 border border-slate-700 bg-[#141c27] px-2 py-1.5 font-mono text-[11px] text-slate-300 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <Cpu className="h-3.5 w-3.5" />
              {boardType === 'mega' ? 'Mega' : 'Uno'}
            </button>
            <button
              type="button"
              onClick={handleToggleMute}
              aria-label={muted ? 'Sesi aç' : 'Sesi kapat'}
              className="border border-slate-700 bg-[#141c27] p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleTogglePause}
              aria-label={paused ? 'Simülasyonu devam ettir' : 'Simülasyonu duraklat'}
              className="border border-slate-700 bg-[#141c27] p-1.5 text-slate-300 hover:text-white cursor-pointer"
            >
              {paused ? <Play className="h-3.5 w-3.5 text-amber-400" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </div>

      {/* Açılış İmza Ekranı */}
      {showSplash && <SplashOverlay onEnter={() => setShowSplash(false)} />}
    </div>
  );
}
