import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { X, LocateFixed, MapPin, Camera, Trash2, Upload, AlertCircle, Loader2 } from 'lucide-react';
import { ENSENADA_COLONIAS, STATE_META, type Severity } from '../types/bache';
import { compressImageFile, formatCoords } from '../utils/storage';
import { reverseGeocodeEnsenada } from '../utils/geocode';

interface ReportDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  draftCoords: { lat: number; lng: number } | null;
  draftSeverity: Severity | null;
  onDraftSeverityChange: (severity: Severity) => void;
  onRequestGps: () => void;
  isLocating: boolean;
  gpsAccuracyMeters: number | null;
  gpsError: string | null;
  isMapExpanded: boolean;
  onToggleMapExpanded: () => void;
  onSwitchToMapPick: () => void;
  onSubmitReport: (payload: {
    lat: number;
    lng: number;
    calle: string;
    colonia: string;
    severity: Severity;
    comment: string;
    photoDataUrl: string | null;
  }) => void;
}

export function ReportDrawer({
  isOpen,
  onClose,
  draftCoords,
  draftSeverity,
  onDraftSeverityChange,
  onRequestGps,
  isLocating,
  gpsAccuracyMeters,
  gpsError,
  isMapExpanded,
  onToggleMapExpanded,
  onSwitchToMapPick,
  onSubmitReport,
}: ReportDrawerProps) {
  const [calle, setCalle] = useState('');
  const [colonia, setColonia] = useState('');
  const [comment, setComment] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [severityError, setSeverityError] = useState(false);
  const [isGeocoding, setIsGeocoding] = useState(false);
  const [geocodeStatus, setGeocodeStatus] = useState<'idle' | 'found' | 'not_found' | 'error'>('idle');
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const streetSectionRef = useRef<HTMLElement | null>(null);
  const severitySectionRef = useRef<HTMLElement | null>(null);
  const calleAutoFilledRef = useRef(false);
  const lastGeocodedCoordsRef = useRef<string | null>(null);

  const draftLat = draftCoords?.lat ?? null;
  const draftLng = draftCoords?.lng ?? null;

  useEffect(() => {
    if (!isOpen || draftLat === null || draftLng === null) {
      setIsGeocoding(false);
      return;
    }

    const coordKey = `${draftLat.toFixed(5)},${draftLng.toFixed(5)}`;
    if (lastGeocodedCoordsRef.current === coordKey) {
      return;
    }

    const controller = new AbortController();
    const timerId = window.setTimeout(async () => {
      setIsGeocoding(true);
      setGeocodeStatus('idle');
      try {
        const result = await reverseGeocodeEnsenada(draftLat, draftLng, controller.signal);
        if (controller.signal.aborted) return;
        lastGeocodedCoordsRef.current = coordKey;

        if (result?.colonia) {
          setColonia(result.colonia);
          setGeocodeStatus('found');
        } else {
          setGeocodeStatus('not_found');
        }

        if (result?.calle) {
          setCalle((prev) => {
            if (!prev.trim() || calleAutoFilledRef.current) {
              calleAutoFilledRef.current = true;
              return result.calle;
            }
            return prev;
          });
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setGeocodeStatus('error');
      } finally {
        if (!controller.signal.aborted) {
          setIsGeocoding(false);
        }
      }
    }, 350);

    return () => {
      window.clearTimeout(timerId);
      controller.abort();
    };
  }, [isOpen, draftLat, draftLng]);

  if (!isOpen) return null;

  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setFormError(null);
    setIsProcessingPhoto(true);
    try {
      const compressed = await compressImageFile(file);
      setPhotoDataUrl(compressed);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'No se pudo cargar la fotografía.');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  const resetFields = () => {
    setCalle('');
    setColonia('');
    setComment('');
    setPhotoDataUrl(null);
    setFormError(null);
    setSeverityError(false);
    setGeocodeStatus('idle');
    calleAutoFilledRef.current = false;
    lastGeocodedCoordsRef.current = null;
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSeverityError(false);

    if (!draftCoords) {
      setFormError('Selecciona una ubicación con GPS o haciendo clic en el mapa.');
      return;
    }

    const cleanCalle = calle.trim();
    const cleanColonia = colonia.trim();
    if (!cleanCalle && !cleanColonia) {
      setFormError('Escribe al menos la calle o la colonia del bache.');
      streetSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (!draftSeverity) {
      setSeverityError(true);
      setFormError('Califica la gravedad del bache (Leve, Moderado o Peligroso) antes de guardar.');
      severitySectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    onSubmitReport({
      lat: draftCoords.lat,
      lng: draftCoords.lng,
      calle: cleanCalle || cleanColonia,
      colonia: cleanColonia || 'Sin colonia especificada',
      severity: draftSeverity,
      comment: comment.trim(),
      photoDataUrl,
    });

    resetFields();
  };

  const handleClose = () => {
    setFormError(null);
    setSeverityError(false);
    onClose();
  };

  return (
    <aside
      role="region"
      aria-label="Formulario para reportar bache"
      className="flex min-h-0 w-full flex-1 flex-col border-t border-slate-200 bg-white md:h-full md:w-[370px] md:flex-none md:shrink-0 md:border-t-0 md:border-l lg:w-[390px]"
    >
      {/* Encabezado */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 md:px-5 md:py-3.5">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Reportar bache</h2>
          <p className="truncate text-xs text-slate-500">Ensenada, Baja California</p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleMapExpanded}
            className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap md:hidden cursor-pointer"
          >
            {isMapExpanded ? 'Más formulario' : 'Más mapa'}
          </button>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Cerrar formulario"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Cuerpo con pie fijo para que Guardar reporte siempre sea visible */}
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="custom-scrollbar flex flex-1 flex-col gap-5 overflow-y-auto px-4 py-4 md:px-5">
        {/* a) Ubicación */}
        <section className="space-y-2.5">
          <div className="flex items-baseline justify-between">
            <label className="text-xs font-semibold text-slate-800">1. Ubicación del bache</label>
            {draftCoords && (
              <span className="font-mono text-[11px] tabular-nums text-slate-500">
                {formatCoords(draftCoords.lat, draftCoords.lng)}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onRequestGps}
              disabled={isLocating}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:border-[#0B4F6C] hover:bg-sky-50/50 hover:text-[#0B4F6C] disabled:opacity-60 whitespace-nowrap cursor-pointer"
            >
              <LocateFixed className={`h-3.5 w-3.5 ${isLocating ? 'animate-spin' : ''}`} aria-hidden="true" />
              {isLocating ? 'Buscando GPS...' : 'Usar mi GPS'}
            </button>

            <button
              type="button"
              onClick={onSwitchToMapPick}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-800 transition-colors hover:border-[#0B4F6C] hover:bg-sky-50/50 hover:text-[#0B4F6C] whitespace-nowrap cursor-pointer"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              Elegir en mapa
            </button>
          </div>

          <p className="text-[11px] leading-relaxed text-slate-500">
            {draftCoords
              ? gpsAccuracyMeters !== null
                ? `Precisión estimada de tu dispositivo: ±${
                    gpsAccuracyMeters >= 1000
                      ? `${(gpsAccuracyMeters / 1000).toFixed(1)} km`
                      : `${Math.round(gpsAccuracyMeters)} m`
                  }. Arrastra el pin azul o toca el mapa si necesitas ajustarlo.`
                : 'Punto fijado. Puedes hacer clic en otro lugar del mapa o arrastrar el pin azul para afinar la posición.'
              : 'Pulsa "Usar mi GPS" o toca directamente sobre el mapa de Ensenada para colocar el pin.'}
          </p>

          {gpsError && (
            <p className="flex items-start gap-1.5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{gpsError}</span>
            </p>
          )}
        </section>

        {/* b) Calle y colonia */}
        <section ref={streetSectionRef} className="space-y-3 border-t border-slate-100 pt-4">
          <div className="space-y-1.5">
            <label htmlFor="report-calle" className="block text-xs font-semibold text-slate-800">
              2. Calle o referencia
            </label>
            <input
              id="report-calle"
              type="text"
              value={calle}
              onChange={(e) => {
                calleAutoFilledRef.current = false;
                setCalle(e.target.value);
              }}
              placeholder="Ej. Av. Reforma y calle 10"
              maxLength={120}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B4F6C] focus:outline-none focus:ring-2 focus:ring-[#0B4F6C]/15"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="report-colonia" className="block text-xs font-semibold text-slate-800">
                Colonia
              </label>
              {isGeocoding ? (
                <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 whitespace-nowrap">
                  <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
                  Identificando...
                </span>
              ) : geocodeStatus === 'found' ? (
                <span className="text-[11px] text-emerald-700 whitespace-nowrap">Detectada del mapa</span>
              ) : geocodeStatus === 'not_found' ? (
                <span className="text-[11px] text-slate-400 whitespace-nowrap">Escríbela manualmente</span>
              ) : geocodeStatus === 'error' ? (
                <span className="text-[11px] text-amber-700 whitespace-nowrap">Sin conexión · escríbela</span>
              ) : null}
            </div>
            <input
              id="report-colonia"
              type="text"
              list="ensenada-colonias-list"
              value={colonia}
              onChange={(e) => {
                setGeocodeStatus('idle');
                setColonia(e.target.value);
              }}
              placeholder="Ej. Zona Centro, Valle Dorado, El Sauzal"
              maxLength={80}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B4F6C] focus:outline-none focus:ring-2 focus:ring-[#0B4F6C]/15"
            />
            <datalist id="ensenada-colonias-list">
              {ENSENADA_COLONIAS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
        </section>

        {/* c) Gravedad */}
        <section
          ref={severitySectionRef}
          className={`space-y-2 border-t border-slate-100 pt-4 transition-colors ${
            severityError ? 'rounded-lg bg-red-50/70 p-3 ring-1 ring-red-300' : ''
          }`}
        >
          <span className="block text-xs font-semibold text-slate-800">
            3. Gravedad del bache <span className="text-red-600">*</span>
          </span>
          <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Gravedad del bache" aria-required="true">
            {(['leve', 'moderado', 'peligroso'] as Severity[]).map((sev) => {
              const meta = STATE_META[sev];
              const isActive = draftSeverity === sev;
              return (
                <button
                  key={sev}
                  type="button"
                  role="radio"
                  aria-checked={isActive}
                  onClick={() => {
                    onDraftSeverityChange(sev);
                    setSeverityError(false);
                    setFormError((prev) =>
                      prev && prev.includes('gravedad') ? null : prev
                    );
                  }}
                  className={`flex flex-col items-start gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    isActive
                      ? `${meta.softBgClass} ${meta.borderClass} ring-1 ring-slate-900/10`
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 whitespace-nowrap">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: meta.pinColor }} aria-hidden="true" />
                    {meta.label}
                  </span>
                </button>
              );
            })}
          </div>
          <p className={`text-[11px] ${severityError ? 'font-medium text-red-700' : 'text-slate-500'}`}>
            {severityError
              ? 'Califica la gravedad del bache antes de guardar el reporte.'
              : draftSeverity
                ? STATE_META[draftSeverity].description
                : 'Selecciona Leve, Moderado o Peligroso antes de guardar.'}
          </p>
        </section>

        {/* d) Fotografía */}
        <section className="space-y-2 border-t border-slate-100 pt-4">
          <span className="block text-xs font-semibold text-slate-800">4. Fotografía (opcional)</span>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handlePhotoChange}
            className="hidden"
          />

          {photoDataUrl ? (
            <div className="relative overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <img
                src={photoDataUrl}
                alt="Vista previa del bache reportado"
                className="h-36 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => setPhotoDataUrl(null)}
                aria-label="Quitar fotografía"
                className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-slate-900 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Quitar
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isProcessingPhoto}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-[#0B4F6C] hover:bg-sky-50/40 hover:text-[#0B4F6C] cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                Tomar foto
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessingPhoto}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-[#0B4F6C] hover:bg-sky-50/40 hover:text-[#0B4F6C] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Subir imagen
              </button>
            </div>
          )}

          {isProcessingPhoto && <p className="text-[11px] text-slate-500">Optimizando imagen...</p>}
        </section>

        {/* e) Comentario opcional */}
        <section className="space-y-1.5 border-t border-slate-100 pt-4">
          <label htmlFor="report-comment" className="block text-xs font-semibold text-slate-800">
            5. Comentario adicional (opcional)
          </label>
          <textarea
            id="report-comment"
            rows={3}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            maxLength={320}
            placeholder="Ej. Está en el carril central, se llena de agua cuando llueve."
            className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0B4F6C] focus:outline-none focus:ring-2 focus:ring-[#0B4F6C]/15"
          />
        </section>

        </div>

        {/* Acciones fijas abajo */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgba(15,23,42,0.06)] md:px-5 md:py-3.5">
          {formError && (
            <p
              role="alert"
              className="mb-2.5 flex items-start gap-1.5 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
              <span>{formError}</span>
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="min-h-[42px] flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isProcessingPhoto}
              className="min-h-[42px] flex-[1.6] rounded-lg bg-[#0B4F6C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#083A50] disabled:opacity-60 cursor-pointer"
            >
              Guardar reporte
            </button>
          </div>
        </div>
      </form>
    </aside>
  );
}
