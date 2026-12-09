import { X, Sun, Moon, RotateCcw } from 'lucide-react';
import { CircuitState, EnvironmentInput } from '../engine/circuitEngine';

interface EnvironmentDrawerProps {
  env: EnvironmentInput;
  state: CircuitState;
  onChangeEnv: (patch: Partial<EnvironmentInput>) => void;
  onApplySoilMoisture: (value: number) => void;
  onResetEnv: () => void;
  onClose: () => void;
}

export function EnvironmentDrawer({
  env,
  state,
  onChangeEnv,
  onApplySoilMoisture,
  onResetEnv,
  onClose,
}: EnvironmentDrawerProps) {
  return (
    <div className="fixed inset-x-0 top-14 bottom-24 z-30 pointer-events-none flex items-start justify-end px-4">
      <aside className="pointer-events-auto w-full max-w-sm max-h-full overflow-y-auto lab-scroll border border-slate-700/80 bg-[#0f151e] p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <h2 className="font-display text-xl font-bold text-slate-100">
              Ortam Simülatörü
            </h2>
            <p className="text-xs text-slate-400">
              Sensörler değişimi gerçek zamanlı algılar
            </p>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onResetEnv}
              title="Varsayılan ortama dön"
              className="p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Kapat"
              className="p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hızlı Test Senaryoları */}
        <div className="mt-3">
          <div className="text-xs text-slate-400 mb-2">Hızlı Test Senaryoları</div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => {
                onChangeEnv({ ambientTemp: 34.5, ambientHumidity: 36, sunlightLux: 11200, autoDayNight: false });
                onApplySoilMoisture(26);
              }}
              className="border border-slate-700 bg-[#151e2b] px-2 py-1.5 text-xs text-slate-200 hover:border-amber-500 hover:text-amber-300 transition-colors cursor-pointer"
            >
              Sıcak & Kurak
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeEnv({ ambientTemp: 8.0, ambientHumidity: 42, sunlightLux: 120, autoDayNight: false });
              }}
              className="border border-slate-700 bg-[#151e2b] px-2 py-1.5 text-xs text-slate-200 hover:border-amber-500 hover:text-amber-300 transition-colors cursor-pointer"
            >
              Gece Soğuğu
            </button>
            <button
              type="button"
              onClick={() => {
                onChangeEnv({ ambientTemp: 38.5, ambientHumidity: 32, ambientCo2: 1480, autoDayNight: false });
                onApplySoilMoisture(18);
              }}
              className="border border-slate-700 bg-[#151e2b] px-2 py-1.5 text-xs text-red-300 hover:border-red-500 transition-colors cursor-pointer"
            >
              Kritik Alarm
            </button>
          </div>
        </div>

        {/* Kaydırıcılar */}
        <div className="mt-4 space-y-4 border-t border-slate-800 pt-4">
          {/* Dış Sıcaklık */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">Dış Sıcaklık</span>
              <span className="font-mono text-amber-400 tabular-nums">
                {env.ambientTemp.toFixed(1)} °C · İç: {state.actualTemp.toFixed(1)} °C
              </span>
            </div>
            <input
              type="range"
              min={-5}
              max={45}
              step={0.5}
              value={env.ambientTemp}
              onChange={(e) => onChangeEnv({ ambientTemp: parseFloat(e.target.value), autoDayNight: false })}
              className="lab-slider w-full"
            />
          </div>

          {/* Güneş Işığı (Lux) */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300 inline-flex items-center gap-1.5">
                {env.sunlightLux < 1500 ? <Moon className="h-3.5 w-3.5 text-sky-400" /> : <Sun className="h-3.5 w-3.5 text-amber-400" />}
                Güneş Işığı (BH1750)
              </span>
              <span className="font-mono text-amber-400 tabular-nums">
                {Math.round(env.sunlightLux)} lx
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={25000}
              step={100}
              value={env.sunlightLux}
              onChange={(e) => onChangeEnv({ sunlightLux: parseFloat(e.target.value), autoDayNight: false })}
              className="lab-slider w-full"
            />
            <div className="mt-1.5 flex items-center justify-between">
              <span className="text-[11px] text-slate-500">Gece / Gündüz Döngüsü</span>
              <button
                type="button"
                onClick={() => onChangeEnv({ autoDayNight: !env.autoDayNight })}
                className={`px-2 py-0.5 text-[11px] font-mono border transition-colors cursor-pointer ${
                  env.autoDayNight
                    ? 'border-amber-500 bg-amber-500/20 text-amber-300'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                }`}
              >
                {env.autoDayNight ? `Otomatik (${Math.floor(env.dayTimeHours)}:00)` : 'Kapalı'}
              </button>
            </div>
          </div>

          {/* Ortam Bağıl Nemi */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">Dış Bağıl Nem</span>
              <span className="font-mono text-amber-400 tabular-nums">
                %{Math.round(env.ambientHumidity)} · İç: %{Math.round(state.actualHumidity)}
              </span>
            </div>
            <input
              type="range"
              min={15}
              max={95}
              step={1}
              value={env.ambientHumidity}
              onChange={(e) => onChangeEnv({ ambientHumidity: parseFloat(e.target.value) })}
              className="lab-slider w-full"
            />
          </div>

          {/* Toprak Nemi Doğrudan Müdahale */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">Toprak Nemi (Saksı)</span>
              <span className="font-mono text-emerald-400 tabular-nums">
                %{Math.round(state.actualSoilMoisture)} ({state.readSoilVoltage.toFixed(2)}V)
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={1}
              value={Math.round(state.actualSoilMoisture)}
              onChange={(e) => onApplySoilMoisture(parseFloat(e.target.value))}
              className="lab-slider w-full"
            />
          </div>

          {/* Toprak Kuruma Hızı */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">Toprak Kuruma Hızı</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {env.soilDryRate.toFixed(1)}×
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={3.0}
              step={0.1}
              value={env.soilDryRate}
              onChange={(e) => onChangeEnv({ soilDryRate: parseFloat(e.target.value) })}
              className="lab-slider w-full"
            />
          </div>

          {/* CO2 Yoğunluğu */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-slate-300">CO₂ Yoğunluğu (MQ-135)</span>
              <span className="font-mono text-slate-200 tabular-nums">
                {Math.round(env.ambientCo2)} ppm
              </span>
            </div>
            <input
              type="range"
              min={380}
              max={2200}
              step={20}
              value={env.ambientCo2}
              onChange={(e) => onChangeEnv({ ambientCo2: parseFloat(e.target.value) })}
              className="lab-slider w-full"
            />
          </div>
        </div>

        {/* Aktüatör Özet Tablosu */}
        <div className="mt-4 border-t border-slate-800 pt-3">
          <div className="text-xs text-slate-400 mb-2">
            Aktüatör Durumu · {state.smpsConnectedToRelay ? '12V SMPS Aktif' : '12V SMPS KESİK'}
          </div>
          <div className="grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
            <div className="flex items-center justify-between border border-slate-800 bg-[#141c27] px-2.5 py-1.5">
              <span className="text-slate-400">K1 Pompa</span>
              <span className={state.actuators.pumpRunning ? 'text-sky-400' : 'text-slate-500'}>
                {state.actuators.pumpRunning ? 'AÇIK' : state.relayCmd.pump ? '12V YOK' : 'KAPALI'}
              </span>
            </div>
            <div className="flex items-center justify-between border border-slate-800 bg-[#141c27] px-2.5 py-1.5">
              <span className="text-slate-400">K2 Fan</span>
              <span className={state.actuators.fanRunning ? 'text-emerald-400' : 'text-slate-500'}>
                {state.actuators.fanRunning ? 'AÇIK' : state.relayCmd.fan ? '12V YOK' : 'KAPALI'}
              </span>
            </div>
            <div className="flex items-center justify-between border border-slate-800 bg-[#141c27] px-2.5 py-1.5">
              <span className="text-slate-400">K3 LED</span>
              <span className={state.actuators.growLightOn ? 'text-fuchsia-400' : 'text-slate-500'}>
                {state.actuators.growLightOn ? 'AÇIK' : state.relayCmd.growLight ? '12V YOK' : 'KAPALI'}
              </span>
            </div>
            <div className="flex items-center justify-between border border-slate-800 bg-[#141c27] px-2.5 py-1.5">
              <span className="text-slate-400">K4 Isıt/Sis</span>
              <span className={state.actuators.heaterOn || state.actuators.mistOn ? 'text-amber-400' : 'text-slate-500'}>
                {state.actuators.heaterOn || state.actuators.mistOn ? 'AÇIK' : state.relayCmd.heaterMist ? '12V YOK' : 'KAPALI'}
              </span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
