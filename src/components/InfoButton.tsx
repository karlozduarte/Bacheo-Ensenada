import { useEffect, useState } from 'react';
import { Info, X, Share, PlusSquare, MoreVertical, Download, CheckCircle2 } from 'lucide-react';
import { STATE_META } from '../types/bache';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function InfoButton() {
  const [isOpen, setIsOpen] = useState(false);
  const { isInstallable, isInstalled, install } = usePWAInstall();

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label="Información de la aplicación"
        title="¿Qué hace, cómo funciona y cómo instalarla?"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[#0B4F6C]/25 bg-sky-50/80 text-[#0B4F6C] transition-colors hover:bg-sky-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B4F6C] md:h-8 md:w-8 cursor-pointer"
      >
        <Info className="h-[17px] w-[17px] md:h-[18px] md:w-[18px]" aria-hidden="true" />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Información sobre Bacheo Ensenada"
          onClick={() => setIsOpen(false)}
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/50 p-3.5 backdrop-blur-xs md:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
          >
            {/* Encabezado fijo */}
            <div className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-slate-900">
                  Bacheo Ensenada
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Guía rápida de uso e instalación
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Cerrar información"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Contenido desplazable */}
            <div className="custom-scrollbar flex-1 space-y-5 overflow-y-auto px-5 py-4 text-sm text-slate-700">
              {/* Qué hace */}
              <section>
                <h3 className="font-display text-sm font-bold text-slate-900">
                  ¿Qué hace esta app?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  Permite registrar, localizar en el mapa, confirmar y dar seguimiento a baches en
                  Ensenada, Baja California, indicando su gravedad y cuando ya fueron reparados.
                  Por ahora los reportes se guardan solo en tu propio dispositivo.
                </p>
              </section>

              {/* Cómo funciona */}
              <section className="border-t border-slate-100 pt-4">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  ¿Cómo funciona?
                </h3>
                <ol className="mt-2 space-y-2.5 text-xs leading-relaxed text-slate-600">
                  <li className="flex gap-2.5">
                    <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#0B4F6C] text-[10px] font-bold text-white">
                      1
                    </span>
                    <span>
                      Toca <strong className="font-semibold text-slate-800">Reportar Bache</strong>{' '}
                      y marca el lugar usando tu GPS, tocando el mapa o arrastrando el{' '}
                      <strong className="font-semibold text-slate-800">pin azul</strong>.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#0B4F6C] text-[10px] font-bold text-white">
                      2
                    </span>
                    <span>
                      La app identifica automáticamente la{' '}
                      <strong className="font-semibold text-slate-800">colonia</strong> (y la calle
                      cuando está disponible), aunque puedes editarlas si lo necesitas.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#0B4F6C] text-[10px] font-bold text-white">
                      3
                    </span>
                    <span>
                      Elige la gravedad del bache, agrega foto o nota opcional y oprime{' '}
                      <strong className="font-semibold text-slate-800">Guardar reporte</strong>.
                    </span>
                  </li>
                  <li className="flex gap-2.5">
                    <span className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-[#0B4F6C] text-[10px] font-bold text-white">
                      4
                    </span>
                    <span>
                      Toca cualquier pin en el mapa o abre{' '}
                      <strong className="font-semibold text-slate-800">Reporte de baches</strong>{' '}
                      para confirmar que sigue ahí (1 vez por dispositivo) o marcarlo como{' '}
                      <strong className="font-semibold text-slate-800">Reparado</strong>.
                    </span>
                  </li>
                </ol>

                <div className="mt-3 grid grid-cols-2 gap-1.5 rounded-lg bg-slate-50 p-2.5 text-[11px] text-slate-700">
                  {(['leve', 'moderado', 'peligroso', 'reparado'] as const).map((key) => (
                    <span key={key} className="inline-flex items-center gap-1.5">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-900/15"
                        style={{ backgroundColor: STATE_META[key].pinColor }}
                        aria-hidden="true"
                      />
                      {STATE_META[key].shortLabel}
                    </span>
                  ))}
                </div>
              </section>

              {/* Cómo se instala */}
              <section className="border-t border-slate-100 pt-4">
                <h3 className="font-display text-sm font-bold text-slate-900">
                  ¿Cómo instalarla en tu teléfono?
                </h3>

                {isInstalled ? (
                  <p className="mt-2 inline-flex w-full items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    Ya está instalada en este dispositivo.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2.5 text-xs leading-relaxed text-slate-600">
                    {isInstallable && (
                      <button
                        type="button"
                        onClick={() => {
                          void install();
                          setIsOpen(false);
                        }}
                        className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B4F6C] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#083A50] cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        Instalar app ahora
                      </button>
                    )}

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="font-semibold text-slate-900">En iPhone (Safari)</p>
                      <p className="mt-1">
                        1. Toca{' '}
                        <strong className="inline-flex items-center gap-0.5 font-semibold text-slate-800">
                          <Share className="inline h-3 w-3 text-[#0B4F6C]" aria-hidden="true" />
                          Compartir
                        </strong>{' '}
                        en la barra inferior.
                        <br />
                        2. Elige{' '}
                        <strong className="inline-flex items-center gap-0.5 font-semibold text-slate-800">
                          <PlusSquare className="inline h-3 w-3 text-[#0B4F6C]" aria-hidden="true" />
                          Agregar a inicio
                        </strong>{' '}
                        y luego <strong className="font-semibold text-slate-800">Agregar</strong>.
                      </p>
                    </div>

                    <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                      <p className="font-semibold text-slate-900">En Android (Chrome)</p>
                      <p className="mt-1">
                        Toca el botón <strong className="font-semibold text-slate-800">Instalar</strong>{' '}
                        arriba, o abre el menú{' '}
                        <strong className="inline-flex items-center font-semibold text-slate-800">
                          <MoreVertical className="inline h-3 w-3 text-[#0B4F6C]" aria-hidden="true" />
                        </strong>{' '}
                        y elige{' '}
                        <strong className="font-semibold text-slate-800">
                          Instalar aplicación
                        </strong>
                        .
                      </p>
                    </div>
                  </div>
                )}
              </section>
            </div>

            {/* Pie fijo */}
            <div className="shrink-0 border-t border-slate-200 bg-slate-50 px-5 py-3">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg bg-[#0B4F6C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#083A50] cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
