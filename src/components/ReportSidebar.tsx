import { Search, ThumbsUp, CheckCircle2, RotateCcw, Plus, MapPin } from 'lucide-react';
import {
  STATE_META,
  getReportVisualKey,
  type BacheReport,
  type FilterSeverity,
} from '../types/bache';
import { formatRelativeEs } from '../utils/storage';

interface ReportSidebarProps {
  allReports: BacheReport[];
  filteredReports: BacheReport[];
  selectedReportId: string | null;
  confirmedIds: string[];
  coloniaOptions: string[];
  selectedColonia: string;
  onColoniaChange: (colonia: string) => void;
  selectedSeverity: FilterSeverity;
  onSeverityChange: (severity: FilterSeverity) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSelectReport: (id: string) => void;
  onConfirm: (id: string) => void;
  onToggleRepaired: (id: string) => void;
  onOpenReportForm: () => void;
  onOpenPhoto: (src: string, alt: string) => void;
  onResetExamples: () => void;
  onClearAll: () => void;
}

const FILTER_OPTIONS: { value: FilterSeverity; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'peligroso', label: 'Peligroso' },
  { value: 'moderado', label: 'Moderado' },
  { value: 'leve', label: 'Leve' },
  { value: 'reparado', label: 'Reparado' },
];

export function ReportSidebar({
  allReports,
  filteredReports,
  selectedReportId,
  confirmedIds,
  coloniaOptions,
  selectedColonia,
  onColoniaChange,
  selectedSeverity,
  onSeverityChange,
  searchQuery,
  onSearchChange,
  onSelectReport,
  onConfirm,
  onToggleRepaired,
  onOpenReportForm,
  onOpenPhoto,
  onResetExamples,
  onClearAll,
}: ReportSidebarProps) {
  const counts = allReports.reduce(
    (acc, item) => {
      const key = getReportVisualKey(item);
      acc[key] += 1;
      return acc;
    },
    { leve: 0, moderado: 0, peligroso: 0, reparado: 0 }
  );

  const hasActiveFilters =
    selectedColonia !== 'todas' || selectedSeverity !== 'todos' || searchQuery.trim().length > 0;

  return (
    <section
      aria-label="Lista y filtros de reportes de baches"
      className="flex h-full w-full flex-col border-r border-slate-200 bg-white md:w-[390px] md:shrink-0 lg:w-[410px]"
    >
      {/* Resumen numérico */}
      <div className="grid grid-cols-4 divide-x divide-slate-100 border-b border-slate-200 px-2 py-2.5">
        <div className="px-2 text-center">
          <div className="font-mono text-base font-semibold tabular-nums text-red-700">{counts.peligroso}</div>
          <div className="text-[11px] text-slate-500">Peligrosos</div>
        </div>
        <div className="px-2 text-center">
          <div className="font-mono text-base font-semibold tabular-nums text-orange-700">{counts.moderado}</div>
          <div className="text-[11px] text-slate-500">Moderados</div>
        </div>
        <div className="px-2 text-center">
          <div className="font-mono text-base font-semibold tabular-nums text-amber-700">{counts.leve}</div>
          <div className="text-[11px] text-slate-500">Leves</div>
        </div>
        <div className="px-2 text-center">
          <div className="font-mono text-base font-semibold tabular-nums text-emerald-700">{counts.reparado}</div>
          <div className="text-[11px] text-slate-500">Reparados</div>
        </div>
      </div>

      {/* Filtros */}
      <div className="space-y-3 border-b border-slate-200 px-4 py-3.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar calle, colonia o nota..."
            aria-label="Buscar reportes"
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B4F6C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B4F6C]/15"
          />
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="filter-colonia" className="sr-only">
            Filtrar por colonia
          </label>
          <select
            id="filter-colonia"
            value={selectedColonia}
            onChange={(e) => onColoniaChange(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-[#0B4F6C] focus:outline-none focus:ring-2 focus:ring-[#0B4F6C]/15"
          >
            <option value="todas">Todas las colonias</option>
            {coloniaOptions.map((colonia) => (
              <option key={colonia} value={colonia}>
                {colonia}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                onColoniaChange('todas');
                onSeverityChange('todos');
                onSearchChange('');
              }}
              className="shrink-0 rounded-lg border border-slate-200 px-2.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 overflow-x-auto pb-0.5" role="group" aria-label="Filtrar por gravedad">
          {FILTER_OPTIONS.map((opt) => {
            const isActive = selectedSeverity === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onSeverityChange(opt.value)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#0B4F6C] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Lista de reportes */}
      <div className="custom-scrollbar flex-1 overflow-y-auto">
        {allReports.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
            <MapPin className="mb-3 h-7 w-7 text-slate-300" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-slate-900">Aún no hay baches reportados</h3>
            <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-slate-500">
              Agrega el primer reporte de prueba o carga los ejemplos de Ensenada desde la parte inferior.
            </p>
            <button
              type="button"
              onClick={onOpenReportForm}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#083A50] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Reportar bache
            </button>
          </div>
        ) : filteredReports.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center px-6 py-10 text-center">
            <h3 className="text-sm font-semibold text-slate-900">Sin coincidencias</h3>
            <p className="mt-1 text-xs text-slate-500">Prueba cambiando la colonia, la gravedad o el texto buscado.</p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredReports.map((report) => {
              const visualKey = getReportVisualKey(report);
              const meta = STATE_META[visualKey];
              const isSelected = report.id === selectedReportId;
              const isConfirmed = confirmedIds.includes(report.id);
              const isRepaired = report.status === 'reparado';

              return (
                <li
                  key={report.id}
                  className={`px-4 py-3.5 transition-colors ${isSelected ? 'bg-sky-50/70' : 'hover:bg-slate-50'}`}
                >
                  <div className="flex items-start gap-3">
                    {report.photoDataUrl && (
                      <button
                        type="button"
                        onClick={() => onOpenPhoto(report.photoDataUrl!, `Foto de bache en ${report.calle}`)}
                        className="mt-0.5 h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100 cursor-pointer"
                        aria-label={`Ampliar fotografía de ${report.calle}`}
                      >
                        <img
                          src={report.photoDataUrl}
                          alt={`Bache en ${report.calle}`}
                          className="h-full w-full object-cover"
                        />
                      </button>
                    )}

                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onSelectReport(report.id)}
                        className="w-full text-left cursor-pointer"
                      >
                        <div className="mb-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500">
                          <span className={`inline-flex items-center gap-1 font-semibold ${meta.textColor}`}>
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: meta.pinColor }}
                              aria-hidden="true"
                            />
                            {meta.label}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{report.colonia}</span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums whitespace-nowrap">{formatRelativeEs(report.createdAt)}</span>
                        </div>
                        <p className="text-sm font-semibold leading-snug text-slate-900">{report.calle}</p>
                        {report.comment && (
                          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-600">{report.comment}</p>
                        )}
                      </button>

                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onConfirm(report.id)}
                          disabled={isRepaired}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap disabled:opacity-45 cursor-pointer ${
                            isConfirmed
                              ? 'border-[#0B4F6C] bg-sky-50 text-[#0B4F6C]'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <ThumbsUp className="h-3 w-3" aria-hidden="true" />
                          <span>{isConfirmed ? 'Confirmado' : 'Confirmar que sigue ahí'}</span>
                          <span className="font-mono tabular-nums text-[11px]">{report.confirmations}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onToggleRepaired(report.id)}
                          className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                            isRepaired
                              ? 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          }`}
                        >
                          {isRepaired ? (
                            <>
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              Reabrir
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              Reparado
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Pie discreto para modo prueba local */}
      <footer className="flex items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[11px] text-slate-500">
        <span className="truncate">Guardado local · Prueba privada</span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onResetExamples}
            className="font-medium text-slate-600 underline-offset-2 hover:text-[#0B4F6C] hover:underline whitespace-nowrap cursor-pointer"
          >
            Ejemplos
          </button>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={onClearAll}
            disabled={allReports.length === 0}
            className="font-medium text-slate-600 underline-offset-2 hover:text-red-700 hover:underline disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            Vaciar
          </button>
        </div>
      </footer>
    </section>
  );
}
