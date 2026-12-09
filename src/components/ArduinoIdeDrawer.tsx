import { useEffect, useRef, useState } from 'react';
import { Download, Play, RotateCcw, Send, Terminal, X } from 'lucide-react';

interface ArduinoIdeDrawerProps {
  code: string;
  onChangeCode: (code: string) => void;
  onCompileAndUpload: () => void;
  onResetCode: () => void;
  onDownloadIno: () => void;
  compileLogs: string[];
  compileOk: boolean;
  serialLogs: string[];
  onSendSerial: (cmd: string) => void;
  onClearSerial: () => void;
  autoMode: boolean;
  onClose: () => void;
}

const QUICK_CMDS = ['POMPA_AC', 'POMPA_KAPAT', 'FAN_AC', 'ISIK_AC', 'ISITICI_AC', 'OTO_MOD', 'DURUM'];

export function ArduinoIdeDrawer({
  code,
  onChangeCode,
  onCompileAndUpload,
  onResetCode,
  onDownloadIno,
  compileLogs,
  compileOk,
  serialLogs,
  onSendSerial,
  onClearSerial,
  autoMode,
  onClose,
}: ArduinoIdeDrawerProps) {
  const [tab, setTab] = useState<'code' | 'serial'>('code');
  const [cmdInput, setCmdInput] = useState('');
  const serialEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (tab === 'serial') {
      serialEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [serialLogs, tab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cmdInput.trim()) return;
    onSendSerial(cmdInput);
    setCmdInput('');
  };

  return (
    <div className="fixed inset-x-0 top-14 bottom-24 z-30 pointer-events-none flex items-stretch justify-start px-4">
      <aside className="pointer-events-auto flex w-full max-w-2xl flex-col border border-slate-700/80 bg-[#0d131b] shadow-2xl">
        {/* Üst Başlık & Sekmeler */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5 bg-[#121923]">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-semibold text-amber-400 whitespace-nowrap">
              enes_akilli_sera.ino
            </span>
            <div className="flex items-center border border-slate-700 bg-[#0b1017] p-0.5">
              <button
                type="button"
                onClick={() => setTab('code')}
                className={`px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'code' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Arduino C++ Kodu
              </button>
              <button
                type="button"
                onClick={() => setTab('serial')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  tab === 'serial' ? 'bg-slate-800 text-slate-100' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                Seri Port (115200)
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onCompileAndUpload}
              className="inline-flex items-center gap-1.5 bg-amber-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="h-3.5 w-3.5" />
              Derle ve Yükle
            </button>
            <button
              type="button"
              onClick={onDownloadIno}
              title=".ino dosyasını indir"
              className="inline-flex items-center gap-1 border border-slate-700 bg-[#161f2c] px-2.5 py-1.5 text-xs text-slate-200 hover:border-slate-500 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              .ino İndir
            </button>
            <button
              type="button"
              onClick={onResetCode}
              title="Referans kodu geri yükle"
              className="p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="IDE kapat"
              className="p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {tab === 'code' ? (
          <>
            <div className="flex-1 min-h-0 flex flex-col">
              <textarea
                value={code}
                onChange={(e) => onChangeCode(e.target.value)}
                spellCheck={false}
                className="flex-1 w-full resize-none bg-[#0b1016] p-4 font-mono text-[12px] leading-[1.55] text-slate-200 outline-none lab-scroll selection:bg-amber-500/30"
              />
            </div>

            {/* Derleyici Çıktısı */}
            <div className="border-t border-slate-800 bg-[#090d12] px-4 py-2.5 max-h-32 overflow-y-auto lab-scroll">
              <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                <span className="text-slate-400">Derleyici Çıktısı (avr-g++)</span>
                <span className={compileOk ? 'text-emerald-400' : 'text-red-400'}>
                  {compileOk ? 'HAZIR' : 'DERLEME HATASI'}
                </span>
              </div>
              {compileLogs.map((l, i) => (
                <div
                  key={i}
                  className={`font-mono text-[11px] leading-snug ${
                    l.startsWith('HATA') ? 'text-red-400' : 'text-slate-300'
                  }`}
                >
                  {l}
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 bg-[#101620] px-4 py-2 text-[11px] font-mono text-slate-400">
              <span>
                ENES ÖZTÜRK LAB · Mod:{' '}
                <strong className={autoMode ? 'text-emerald-400' : 'text-amber-400'}>
                  {autoMode ? 'OTOMATİK' : 'MANUEL'}
                </strong>
              </span>
              <button
                type="button"
                onClick={onClearSerial}
                className="text-slate-400 hover:text-slate-100 underline cursor-pointer"
              >
                Temizle
              </button>
            </div>

            <div className="flex-1 overflow-y-auto lab-scroll bg-[#080c11] p-4 font-mono text-[11.5px] leading-relaxed space-y-1">
              {serialLogs.map((line, i) => (
                <div
                  key={i}
                  className={
                    line.includes('KRİTİK') || line.includes('HATA')
                      ? 'text-red-400'
                      : line.includes('UYARI')
                      ? 'text-amber-300'
                      : line.startsWith('>')
                      ? 'text-sky-400'
                      : line.includes('[OK]')
                      ? 'text-emerald-400'
                      : 'text-slate-300'
                  }
                >
                  {line}
                </div>
              ))}
              <div ref={serialEndRef} />
            </div>

            {/* Hızlı Komut Düğmeleri */}
            <div className="flex flex-wrap gap-1.5 border-t border-slate-800 bg-[#101620] px-3 py-2">
              {QUICK_CMDS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onSendSerial(c)}
                  className="border border-slate-700 bg-[#161f2c] px-2 py-1 font-mono text-[10.5px] text-slate-200 hover:border-amber-500 hover:text-amber-300 transition-colors cursor-pointer"
                >
                  {c}
                </button>
              ))}
            </div>

            {/* Komut Giriş Çubuğu */}
            <form onSubmit={handleSubmit} className="flex border-t border-slate-800 bg-[#0b1017]">
              <input
                type="text"
                value={cmdInput}
                onChange={(e) => setCmdInput(e.target.value)}
                placeholder="Komut yazın (ör. POMPA_AC, FAN_AC, OTO_MOD, DURUM)..."
                className="flex-1 bg-transparent px-4 py-2.5 font-mono text-xs text-slate-100 placeholder:text-slate-500 outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 bg-slate-800 px-4 text-xs font-medium text-slate-100 hover:bg-amber-500 hover:text-slate-950 transition-colors cursor-pointer"
              >
                <Send className="h-3.5 w-3.5" />
                Gönder
              </button>
            </form>
          </div>
        )}
      </aside>
    </div>
  );
}
