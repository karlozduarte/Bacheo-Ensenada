import { X, ThumbsUp, Check, CheckCircle2, RotateCcw, Expand } from 'lucide-react';
import { STATE_META, getReportVisualKey, type BacheReport } from '../types/bache';
import { formatCoords, formatRelativeEs } from '../utils/storage';

interface ReportDetailCardProps {
  report: BacheReport;
  isConfirmedByMe: boolean;
  onClose: () => void;
  onConfirm: (id: string) => void;
  onToggleRepaired: (id: string) => void;
  onOpenPhoto: (src: string, alt: string) => void;
}

export function ReportDetailCard({
  report,
  isConfirmedByMe,
  onClose,
  onConfirm,
  onToggleRepaired,
  onOpenPhoto,
}: ReportDetailCardProps) {
  const visualKey = getReportVisualKey(report);
  const meta = STATE_META[visualKey];
  const isRepaired = report.status === 'reparado';

  return (
    <article
      aria-label={`Detalle de bache en ${report.calle}`}
      className="custom-scrollbar absolute right-3 bottom-3 z-[450] max-h-[calc(100%-24px)] w-[calc(100%-24px)] max-w-[360px] overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl md:bottom-6 md:right-4"
    >
      {report.photoDataUrl && (
        <button
          type="button"
          onClick={() => onOpenPhoto(report.photoDataUrl!, `Foto de bache en ${report.calle}`)}
          className="group relative block h-36 w-full overflow-hidden bg-slate-100 cursor-pointer"
        >
          <img
            src={report.photoDataUrl}
            alt={`Foto de bache en ${report.calle}`}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
          <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white">
            <Expand className="h-3 w-3" aria-hidden="true" />
            Ampliar
          </span>
        </button>
      )}

      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500">
              <span className={`inline-flex items-center gap-1.5 font-semibold ${meta.textColor}`}>
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.pinColor }} aria-hidden="true" />
                {meta.label}
              </span>
              <span aria-hidden="true">·</span>
              <span>{report.colonia}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatRelativeEs(report.createdAt)}</span>
            </div>
            <h3 className="text-sm font-semibold leading-snug text-slate-900">{report.calle}</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar detalle"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {report.comment && (
          <p className="mt-2 text-xs leading-relaxed text-slate-600">{report.comment}</p>
        )}

        <p className="mt-2 font-mono text-[11px] tabular-nums text-slate-400">
          {formatCoords(report.lat, report.lng)}
        </p>

        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => {
              onConfirm(report.id);
              if (!isConfirmedByMe) {
                onClose();
              }
            }}
            disabled={isRepaired}
            aria-disabled={isRepaired || isConfirmedByMe}
            className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
              isConfirmedByMe
                ? 'border-sky-200 bg-sky-50 text-[#0B4F6C] hover:bg-sky-100/80 cursor-pointer'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer'
            }`}
          >
            {isConfirmedByMe ? (
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{isConfirmedByMe ? 'Confirmado' : 'Confirmar'}</span>
            <span className="font-mono tabular-nums text-[11px]">({report.confirmations})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleRepaired(report.id);
              onClose();
            }}
            className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              isRepaired
                ? 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
            }`}
          >
            {isRepaired ? (
              <>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reabrir
              </>
            ) : (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Reparado
              </>
            )}
          </button>
        </div>

        {isConfirmedByMe && !isRepaired && (
          <p className="mt-2 text-[11px] leading-snug text-slate-500">
            Tu confirmación ya está registrada (1 por dispositivo).
          </p>
        )}
      </div>
    </article>
  );
}
