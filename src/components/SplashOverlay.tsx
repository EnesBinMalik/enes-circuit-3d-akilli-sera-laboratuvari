import { ArrowRight } from 'lucide-react';

interface SplashOverlayProps {
  onEnter: () => void;
}

export function SplashOverlay({ onEnter }: SplashOverlayProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d12]/92 px-6">
      <div className="w-full max-w-xl border border-slate-700/80 bg-[#10161f] p-8 sm:p-10 shadow-2xl">
        <p className="font-mono text-xs tracking-wider text-amber-400">
          ENES ÖZTÜRK — AKILLI SERA 3D DEVRE LABORATUVARI v1.0
        </p>

        <h1 className="mt-3 font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-100 leading-[1.06]">
          Enes-Circuit 3D
        </h1>

        <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
          Gerçek zamanlı düğüm voltaj analizi, kısa devre ve 12V SMPS izolasyon fiziği,
          canlı 3D jumper kablolama, dahili Arduino C++ derleyici ve sanal dijital multimetre
          içeren akıllı sera mühendislik stüdyosu.
        </p>

        <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-b border-slate-800 py-3 font-mono text-xs text-slate-400 tabular-nums">
          <span>Baş Mimar: Enes Öztürk</span>
          <span aria-hidden="true">·</span>
          <span>16 Adet 3D Bileşen</span>
          <span aria-hidden="true">·</span>
          <span>5V / 12V Gerçek Fizik</span>
          <span aria-hidden="true">·</span>
          <span>.ino Dışa Aktarım</span>
        </div>

        <div className="mt-7 flex items-center justify-between gap-4">
          <span className="text-xs text-slate-400">
            Sol tık: Döndür · Kaydır: Yakınlaş · H: Kontrolleri gizle
          </span>
          <button
            type="button"
            onClick={onEnter}
            className="inline-flex items-center gap-2 bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Laboratuvara Gir
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
