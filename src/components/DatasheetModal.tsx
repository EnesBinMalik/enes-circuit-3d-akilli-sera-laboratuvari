import { X } from 'lucide-react';
import { ComponentDatasheet } from '../engine/datasheets';
import { CircuitState } from '../engine/circuitEngine';

interface DatasheetModalProps {
  sheet: ComponentDatasheet;
  state: CircuitState;
  onClose: () => void;
}

export function DatasheetModal({ sheet, state, onClose }: DatasheetModalProps) {
  const getLiveStatus = (): string => {
    switch (sheet.id) {
      case 'arduino':
        if (state.shortCircuit) return `Arıza: ${state.shortType}`;
        if (state.fuseTripped) return 'Polyfuse Sigorta Atmış (Reset Gerekli)';
        return `Aktif · 5V: ${state.rail5V.toFixed(2)}V · ${state.current5VmA} mA · Regülatör: ${state.regulatorTemp.toFixed(1)}°C`;
      case 'dht22':
        return state.connected.dht22
          ? `Bağlı · ${state.readTemp?.toFixed(1)}°C · %${state.readHumidity?.toFixed(0)} Nem`
          : 'Bağlantı Kesik (NaN)';
      case 'soil':
        return state.connected.soil
          ? `Bağlı · %${state.readSoilMoisture} Nem · ${state.readSoilVoltage.toFixed(2)} V`
          : 'Bağlantı Kesik (0.00 V)';
      case 'bh1750':
        return state.connected.bh1750
          ? `I2C 0x23 Bağlı · ${state.readLux} Lux`
          : 'I2C Hatası (Kablo Eksik)';
      case 'mq135':
        return state.connected.mq135
          ? `Isıtıcı Aktif (148 mA) · ${state.readCo2} ppm CO₂`
          : 'Bağlantı Kesik';
      case 'ds18b20':
        return state.connected.ds18b20
          ? `1-Wire Bağlı · Toprak: ${state.readSoilTemp.toFixed(1)}°C`
          : 'Bağlı Değil (-127.0°C)';
      case 'relay':
        return `Lojik 5V: ${state.connected.relayLogic ? 'Var' : 'Yok'} · Harici 12V SMPS: ${state.connected.relay12V ? 'Bağlı' : 'KESİK'}`;
      case 'smps':
        return `12V Bara: ${state.rail12V.toFixed(2)}V · Yük Akımı: ${state.current12VmA} mA`;
      case 'lcd':
        if (!state.connected.lcdPower) return 'Güç Yok (Ekran Kapalı)';
        if (!state.connected.lcdData) return 'Güç Var · I2C Veri Kablosu Eksik';
        return 'Aktif (I2C 0x27 · 20×4 HD44780)';
      case 'pump':
        return state.actuators.pumpRunning
          ? 'Çalışıyor (12V · 350 mA)'
          : state.relayCmd.pump && !state.connected.relay12V
          ? 'Röle Çekili — 12V SMPS Bağlı Değil'
          : 'Beklemede';
      case 'fan':
        return state.actuators.fanRunning
          ? 'Dönüyor (2800 RPM · 250 mA)'
          : state.relayCmd.fan && !state.connected.relay12V
          ? 'Röle Çekili — 12V SMPS Bağlı Değil'
          : 'Durgun';
      case 'growlight':
        return state.actuators.growLightOn
          ? 'Açık (+4500 Lux · 850 mA)'
          : state.relayCmd.growLight && !state.connected.relay12V
          ? 'Röle Çekili — 12V SMPS Bağlı Değil'
          : 'Kapalı';
      case 'heater':
        return state.actuators.heaterOn || state.actuators.mistOn
          ? `Aktif (${state.actuators.heaterOn ? 'Isıtıcı' : ''}${state.actuators.heaterOn && state.actuators.mistOn ? ' + ' : ''}${state.actuators.mistOn ? 'Sis' : ''})`
          : 'Beklemede';
      case 'multimeter':
        return `${state.multimeter.displayText} ${state.multimeter.unit} (${state.multimeter.note})`;
      default:
        return `Sera: ${state.actualTemp.toFixed(1)}°C · Toprak %${state.actualSoilMoisture.toFixed(0)} · ${state.actualLux} Lux`;
    }
  };

  return (
    <div className="fixed inset-x-0 top-14 bottom-24 z-30 pointer-events-none flex items-start justify-center sm:justify-end px-4">
      <aside className="pointer-events-auto w-full max-w-md max-h-full overflow-y-auto lab-scroll border border-slate-700/80 bg-[#0f151e] p-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-3">
          <div>
            <p className="text-xs text-amber-400 font-mono">
              {sheet.category} · {sheet.model}
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-slate-100 leading-tight">
              {sheet.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Veri sayfasını kapat"
            className="p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-3 border border-slate-800 bg-[#141c27] px-3 py-2 font-mono text-xs text-slate-200 tabular-nums">
          Canlı Durum: <span className="text-emerald-400">{getLiveStatus()}</span>
        </div>

        <p className="mt-3 text-xs sm:text-sm text-slate-300 leading-relaxed">
          {sheet.summary}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-slate-800 pt-3 text-xs">
          <div>
            <div className="text-slate-500">Çalışma Voltajı</div>
            <div className="font-mono text-slate-200 tabular-nums">{sheet.voltage}</div>
          </div>
          <div>
            <div className="text-slate-500">Akım Tüketimi</div>
            <div className="font-mono text-slate-200 tabular-nums">{sheet.current}</div>
          </div>
          {sheet.specs.map((sp) => (
            <div key={sp.label}>
              <div className="text-slate-500">{sp.label}</div>
              <div className="font-mono text-slate-200 tabular-nums">{sp.value}</div>
            </div>
          ))}
        </div>

        {sheet.pinout.length > 0 && (
          <div className="mt-4 border-t border-slate-800 pt-3">
            <h3 className="text-xs font-semibold text-slate-300 mb-2">
              Pin Bağlantı Tablosu
            </h3>
            <table className="w-full text-left font-mono text-[11px] border-collapse">
              <thead>
                <tr className="border-b border-slate-800 text-slate-500">
                  <th className="py-1 pr-2 font-medium">Pin</th>
                  <th className="py-1 pr-2 font-medium">Hedef</th>
                  <th className="py-1 font-medium">Not</th>
                </tr>
              </thead>
              <tbody>
                {sheet.pinout.map((p) => (
                  <tr key={p.pin} className="border-b border-slate-800/60 text-slate-200">
                    <td className="py-1.5 pr-2 text-amber-400 whitespace-nowrap">{p.pin}</td>
                    <td className="py-1.5 pr-2">{p.target}</td>
                    <td className="py-1.5 text-slate-400">{p.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </aside>
    </div>
  );
}
