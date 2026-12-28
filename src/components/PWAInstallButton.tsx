import { useState } from 'react';
import { Download, Share, PlusSquare, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#0B4F6C]/30 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-[#0B4F6C] transition-colors hover:bg-sky-100 whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0B4F6C]/30 bg-sky-50 px-3 py-2 text-sm font-semibold text-[#0B4F6C] transition-colors hover:bg-sky-100 whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        <Download className={compact ? 'h-3 w-3 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
        <span>{compact ? 'Instalar' : 'Instalar app'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[#0B4F6C]/30 bg-sky-50 px-2 py-1 text-[11px] font-semibold text-[#0B4F6C] transition-colors hover:bg-sky-100 whitespace-nowrap shrink-0 cursor-pointer'
              : 'inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#0B4F6C]/30 bg-sky-50 px-3 py-2 text-sm font-semibold text-[#0B4F6C] transition-colors hover:bg-sky-100 whitespace-nowrap shrink-0 cursor-pointer'
          }
        >
          <Download className={compact ? 'h-3 w-3 shrink-0' : 'h-4 w-4 shrink-0'} aria-hidden="true" />
          <span>{compact ? 'Instalar' : 'Instalar app'}</span>
        </button>

        {showIOSGuide && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Instalar Bacheo Ensenada en iPhone"
            onClick={() => setShowIOSGuide(false)}
            className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-slate-900">
                    Instalar en iPhone
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Agrégala a tu pantalla de inicio para abrirla como aplicación.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Cerrar instrucciones"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <ol className="mt-4 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4F6C] text-[11px] font-bold text-white">
                    1
                  </span>
                  <span className="leading-snug">
                    Toca el botón{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-slate-900">
                      <Share className="inline h-3.5 w-3.5 text-[#0B4F6C]" aria-hidden="true" />
                      Compartir
                    </strong>{' '}
                    en la barra de Safari.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4F6C] text-[11px] font-bold text-white">
                    2
                  </span>
                  <span className="leading-snug">
                    Desplázate hacia abajo y selecciona{' '}
                    <strong className="inline-flex items-center gap-1 font-semibold text-slate-900">
                      <PlusSquare className="inline h-3.5 w-3.5 text-[#0B4F6C]" aria-hidden="true" />
                      Agregar a inicio
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B4F6C] text-[11px] font-bold text-white">
                    3
                  </span>
                  <span className="leading-snug">
                    Confirma tocando <strong className="font-semibold text-slate-900">Agregar</strong>.
                  </span>
                </li>
              </ol>

              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center rounded-lg bg-[#0B4F6C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#083A50] cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
