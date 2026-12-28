import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X, Map as MapIcon, List } from 'lucide-react';
import {
  ENSENADA_CENTER,
  ENSENADA_DEFAULT_ZOOM,
  getReportVisualKey,
  type BacheReport,
  type FilterSeverity,
  type Severity,
} from './types/bache';
import {
  buildExampleReports,
  generateReportId,
  loadConfirmedIds,
  loadReports,
  saveConfirmedIds,
  saveReports,
} from './utils/storage';
import { EnsenadaMap } from './components/EnsenadaMap';
import { ReportSidebar } from './components/ReportSidebar';
import { ReportDrawer } from './components/ReportDrawer';
import { ReportDetailCard } from './components/ReportDetailCard';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'neutral' | 'success' | 'error';
}

const MAX_ENSENADA_RADIUS_KM = 45;
const GOOD_GPS_ACCURACY_M = 25;
const COARSE_GPS_WARNING_M = 150;

function distanceKmFromEnsenada(lat: number, lng: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthKm = 6371;
  const dLat = toRad(lat - ENSENADA_CENTER[0]);
  const dLng = toRad(lng - ENSENADA_CENTER[1]);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(ENSENADA_CENTER[0])) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
  return earthKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatAccuracy(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

export default function App() {
  const [reports, setReports] = useState<BacheReport[]>(() => loadReports());
  const [confirmedIds, setConfirmedIds] = useState<string[]>(() => loadConfirmedIds());

  // Filtros
  const [selectedColonia, setSelectedColonia] = useState<string>('todas');
  const [selectedSeverity, setSelectedSeverity] = useState<FilterSeverity>('todos');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Selección y navegación del mapa
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    seq: number;
  } | null>(null);
  const focusSeqRef = useRef(0);

  // Vista móvil
  const [mobileView, setMobileView] = useState<'mapa' | 'lista'>('mapa');

  // Formulario de reporte
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isMapPickOverlay, setIsMapPickOverlay] = useState(false);
  const [isMapExpanded, setIsMapExpanded] = useState(false);
  const [draftCoords, setDraftCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [draftSeverity, setDraftSeverity] = useState<Severity>('moderado');
  const [isLocating, setIsLocating] = useState(false);
  const [gpsAccuracyMeters, setGpsAccuracyMeters] = useState<number | null>(null);
  const [userLocation, setUserLocation] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const geoWatchIdRef = useRef<number | null>(null);
  const geoStopTimerRef = useRef<number | null>(null);

  // Lightbox de foto
  const [lightboxPhoto, setLightboxPhoto] = useState<{ src: string; alt: string } | null>(null);

  // Notificación breve
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((text: string, tone: ToastMessage['tone'] = 'neutral') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), text, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3400);
  }, []);

  const clearGeoWatch = useCallback(() => {
    if (geoWatchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
    }
    if (geoStopTimerRef.current !== null) {
      window.clearTimeout(geoStopTimerRef.current);
      geoStopTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      clearGeoWatch();
    };
  }, [clearGeoWatch]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (lightboxPhoto) {
        setLightboxPhoto(null);
      } else if (isDrawerOpen) {
        setIsDrawerOpen(false);
        setIsMapPickOverlay(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxPhoto, isDrawerOpen]);

  const persistReports = useCallback(
    (next: BacheReport[]) => {
      const saved = saveReports(next);
      if (!saved) {
        showToast(
          'No se pudo guardar en el almacenamiento local (posiblemente por tamaño de fotos).',
          'error'
        );
      }
    },
    [showToast]
  );

  // Colonias disponibles (reales de los reportes ordenadas)
  const coloniaOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const report of reports) {
      if (report.colonia.trim()) {
        unique.add(report.colonia.trim());
      }
    }
    return Array.from(unique).sort((a, b) => a.localeCompare(b, 'es'));
  }, [reports]);

  // Reportes filtrados
  const filteredReports = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reports
      .filter((report) => {
        if (selectedColonia !== 'todas' && report.colonia !== selectedColonia) {
          return false;
        }
        if (selectedSeverity !== 'todos' && getReportVisualKey(report) !== selectedSeverity) {
          return false;
        }
        if (q) {
          const haystack = `${report.calle} ${report.colonia} ${report.comment}`.toLowerCase();
          return haystack.includes(q);
        }
        return true;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [reports, selectedColonia, selectedSeverity, searchQuery]);

  const selectedReport = useMemo(
    () => reports.find((item) => item.id === selectedReportId) ?? null,
    [reports, selectedReportId]
  );

  const flyToLocation = useCallback((lat: number, lng: number, zoom = 15) => {
    focusSeqRef.current += 1;
    setFocusRequest({ lat, lng, zoom, seq: focusSeqRef.current });
  }, []);

  const handleOpenReportForm = useCallback(() => {
    setSelectedReportId(null);
    setGpsError(null);
    setGpsAccuracyMeters(null);
    setIsMapPickOverlay(false);
    setIsMapExpanded(false);
    setIsDrawerOpen(true);
    setMobileView('mapa');
    const targetCoords = draftCoords ?? {
      lat: ENSENADA_CENTER[0],
      lng: ENSENADA_CENTER[1],
    };
    setDraftCoords(targetCoords);
    flyToLocation(targetCoords.lat, targetCoords.lng, 14);
  }, [draftCoords, flyToLocation]);

  const handleCloseDrawer = useCallback(() => {
    clearGeoWatch();
    setIsLocating(false);
    setIsDrawerOpen(false);
    setIsMapPickOverlay(false);
    setIsMapExpanded(false);
    setGpsAccuracyMeters(null);
    setGpsError(null);
  }, [clearGeoWatch]);

  const handlePickCoords = useCallback(
    (coords: { lat: number; lng: number }) => {
      clearGeoWatch();
      setIsLocating(false);
      setDraftCoords(coords);
      setGpsAccuracyMeters(null);
      setGpsError(null);
      if (isMapPickOverlay) {
        setIsMapPickOverlay(false);
        setIsDrawerOpen(true);
        showToast('Ubicación seleccionada en el mapa.', 'success');
      }
    },
    [clearGeoWatch, isMapPickOverlay, showToast]
  );

  const handleRequestGps = useCallback(
    (forForm: boolean) => {
      if (!navigator.geolocation) {
        const msg = 'Tu navegador no soporta geolocalización GPS.';
        if (forForm) setGpsError(msg);
        showToast(msg, 'error');
        return;
      }

      clearGeoWatch();
      setIsLocating(true);
      setGpsError(null);

      let bestPos: GeolocationPosition | null = null;
      let finished = false;

      const applyFinalPosition = (pos: GeolocationPosition) => {
        if (finished) return;
        finished = true;
        clearGeoWatch();
        setIsLocating(false);

        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const accuracy = Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : 9999;
        const distanceKm = distanceKmFromEnsenada(lat, lng);

        if (distanceKm > MAX_ENSENADA_RADIUS_KM) {
          const msg = `Tu navegador reportó una ubicación aproximada fuera de Ensenada (±${formatAccuracy(
            accuracy
          )}). En computadoras sin GPS real suele ser la dirección de tu proveedor de internet; coloca el pin manualmente en el mapa.`;
          if (forForm) {
            setGpsAccuracyMeters(null);
            setGpsError(msg);
          } else {
            setUserLocation(null);
          }
          showToast('Ubicación fuera de Ensenada; marca el punto en el mapa.', 'error');
          return;
        }

        if (forForm) {
          setGpsAccuracyMeters(accuracy);
          setDraftCoords({ lat, lng });
        } else {
          setUserLocation({ lat, lng, accuracy });
        }

        const zoomLevel = accuracy <= 100 ? 17 : accuracy <= 500 ? 15 : 13;
        flyToLocation(lat, lng, zoomLevel);
        setMobileView('mapa');

        if (accuracy > COARSE_GPS_WARNING_M) {
          if (forForm) {
            const warn = `Precisión aproximada (±${formatAccuracy(
              accuracy
            )}). Tu dispositivo puede estar usando Wi‑Fi/IP; arrastra el pin azul "Arrastra este pin" para ajustar la calle exacta.`;
            setGpsError(warn);
            showToast(`Ubicación aproximada (±${formatAccuracy(accuracy)}). Ajusta el pin azul.`, 'neutral');
          } else {
            showToast(`Mostrando tu ubicación aproximada (±${formatAccuracy(accuracy)}).`, 'neutral');
          }
        } else {
          showToast(`Ubicación GPS precisa (±${formatAccuracy(accuracy)}).`, 'success');
        }
      };

      const failWithMessage = (message: string) => {
        if (finished) return;
        finished = true;
        clearGeoWatch();
        setIsLocating(false);
        setGpsAccuracyMeters(null);
        if (forForm) setGpsError(message);
        showToast(message, 'error');
      };

      // Refinar durante hasta 7 s descartando lecturas en caché para lograr la mejor señal GPS
      geoStopTimerRef.current = window.setTimeout(() => {
        if (bestPos) {
          applyFinalPosition(bestPos);
        } else {
          failWithMessage(
            'Tiempo de espera agotado al consultar GPS. Puedes colocar el pin haciendo clic en el mapa.'
          );
        }
      }, 7000);

      geoWatchIdRef.current = navigator.geolocation.watchPosition(
        (position) => {
          if (!bestPos || position.coords.accuracy < bestPos.coords.accuracy) {
            bestPos = position;
          }
          if (position.coords.accuracy <= GOOD_GPS_ACCURACY_M) {
            applyFinalPosition(position);
          }
        },
        (error) => {
          if (bestPos) {
            applyFinalPosition(bestPos);
            return;
          }
          let message = 'No se pudo obtener tu ubicación actual.';
          if (error.code === error.PERMISSION_DENIED) {
            message = 'Permiso de ubicación denegado. Puedes elegir el punto haciendo clic en el mapa.';
          } else if (error.code === error.TIMEOUT) {
            message = 'Tiempo de espera agotado al consultar GPS. Intenta de nuevo o marca el mapa.';
          }
          failWithMessage(message);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    },
    [clearGeoWatch, flyToLocation, showToast]
  );

  const handleSwitchToMapPick = useCallback(() => {
    setMobileView('mapa');
    if (window.innerWidth < 768) {
      setIsMapExpanded(true);
      showToast('Toca el mapa o arrastra el pin azul.', 'neutral');
    } else {
      showToast('Haz clic en cualquier punto del mapa o arrastra el pin azul.', 'neutral');
    }
  }, [showToast]);

  const handleSubmitReport = useCallback(
    (payload: {
      lat: number;
      lng: number;
      calle: string;
      colonia: string;
      severity: Severity;
      comment: string;
      photoDataUrl: string | null;
    }) => {
      const newReport: BacheReport = {
        id: generateReportId(),
        lat: payload.lat,
        lng: payload.lng,
        calle: payload.calle,
        colonia: payload.colonia,
        severity: payload.severity,
        status: 'abierto',
        comment: payload.comment,
        photoDataUrl: payload.photoDataUrl,
        confirmations: 1,
        createdAt: new Date().toISOString(),
        repairedAt: null,
      };

      const nextReports = [newReport, ...reports];
      const nextConfirmed = [newReport.id, ...confirmedIds];
      setReports(nextReports);
      setConfirmedIds(nextConfirmed);
      persistReports(nextReports);
      saveConfirmedIds(nextConfirmed);

      // Asegurar que el nuevo reporte sea visible aunque hubiera filtros previos
      setSelectedColonia('todas');
      setSelectedSeverity('todos');
      setSearchQuery('');

      setIsDrawerOpen(false);
      setIsMapPickOverlay(false);
      setDraftCoords(null);
      setGpsAccuracyMeters(null);
      setDraftSeverity('moderado');
      setSelectedReportId(newReport.id);
      setMobileView('mapa');
      flyToLocation(newReport.lat, newReport.lng, 16);
      showToast('Reporte guardado y agregado al mapa.', 'success');
    },
    [reports, confirmedIds, persistReports, flyToLocation, showToast]
  );

  const handleSelectReport = useCallback(
    (id: string) => {
      const target = reports.find((item) => item.id === id);
      if (!target) return;
      setIsDrawerOpen(false);
      setIsMapPickOverlay(false);
      setSelectedReportId(id);
      setMobileView('mapa');
      flyToLocation(target.lat, target.lng, 15);
    },
    [reports, flyToLocation]
  );

  const handleConfirmReport = useCallback(
    (id: string) => {
      const alreadyConfirmed = confirmedIds.includes(id);
      const nextConfirmed = alreadyConfirmed
        ? confirmedIds.filter((item) => item !== id)
        : [...confirmedIds, id];

      const nextReports = reports.map((item) => {
        if (item.id !== id) return item;
        const delta = alreadyConfirmed ? -1 : 1;
        return {
          ...item,
          confirmations: Math.max(0, item.confirmations + delta),
        };
      });

      setConfirmedIds(nextConfirmed);
      setReports(nextReports);
      saveConfirmedIds(nextConfirmed);
      persistReports(nextReports);
      showToast(
        alreadyConfirmed ? 'Se retiró tu confirmación.' : 'Gracias por confirmar que el bache sigue ahí.',
        alreadyConfirmed ? 'neutral' : 'success'
      );
    },
    [confirmedIds, reports, persistReports, showToast]
  );

  const handleToggleRepaired = useCallback(
    (id: string) => {
      let becameRepaired = false;
      const nextReports = reports.map((item) => {
        if (item.id !== id) return item;
        becameRepaired = item.status !== 'reparado';
        return {
          ...item,
          status: becameRepaired ? ('reparado' as const) : ('abierto' as const),
          repairedAt: becameRepaired ? new Date().toISOString() : null,
        };
      });

      setReports(nextReports);
      persistReports(nextReports);
      showToast(
        becameRepaired ? 'Bache marcado como reparado (pin verde).' : 'Reporte reabierto en el mapa.',
        becameRepaired ? 'success' : 'neutral'
      );
    },
    [reports, persistReports, showToast]
  );

  const handleDeleteReport = useCallback(
    (id: string) => {
      const nextReports = reports.filter((item) => item.id !== id);
      const nextConfirmed = confirmedIds.filter((item) => item !== id);
      setReports(nextReports);
      setConfirmedIds(nextConfirmed);
      persistReports(nextReports);
      saveConfirmedIds(nextConfirmed);
      if (selectedReportId === id) {
        setSelectedReportId(null);
      }
      showToast('Reporte eliminado.', 'neutral');
    },
    [reports, confirmedIds, selectedReportId, persistReports, showToast]
  );

  const handleResetExamples = useCallback(() => {
    const examples = buildExampleReports();
    setReports(examples);
    setConfirmedIds([]);
    persistReports(examples);
    saveConfirmedIds([]);
    setSelectedColonia('todas');
    setSelectedSeverity('todos');
    setSearchQuery('');
    setSelectedReportId(null);
    flyToLocation(ENSENADA_CENTER[0], ENSENADA_CENTER[1], ENSENADA_DEFAULT_ZOOM);
    showToast('Ejemplos de Ensenada restaurados.', 'success');
  }, [persistReports, flyToLocation, showToast]);

  const handleClearAll = useCallback(() => {
    setReports([]);
    setConfirmedIds([]);
    persistReports([]);
    saveConfirmedIds([]);
    setSelectedReportId(null);
    showToast('Lista vaciada para pruebas.', 'neutral');
  }, [persistReports, showToast]);

  const isPickingLocation = isDrawerOpen || isMapPickOverlay;

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Barra superior: exactamente 3 zonas */}
      <header className="relative z-[1000] flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 md:gap-8 md:px-5">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            flyToLocation(ENSENADA_CENTER[0], ENSENADA_CENTER[1], ENSENADA_DEFAULT_ZOOM);
            setSelectedReportId(null);
            setMobileView('mapa');
          }}
          className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
        >
          Bacheo Ensenada
        </a>

        {/* Navegación móvil compacta / contexto escritorio */}
        <nav aria-label="Vistas principales" className="flex items-center gap-1 md:gap-6">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileView('mapa')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mobileView === 'mapa' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
              Mapa
            </button>
            <button
              type="button"
              onClick={() => setMobileView('lista')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mobileView === 'lista' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              Lista ({filteredReports.length})
            </button>
          </div>

          <div className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <button
              type="button"
              onClick={() => {
                flyToLocation(ENSENADA_CENTER[0], ENSENADA_CENTER[1], ENSENADA_DEFAULT_ZOOM);
                setSelectedReportId(null);
              }}
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Centrar mapa
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedColonia('todas');
                setSelectedSeverity('peligroso');
                setSearchQuery('');
              }}
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Peligrosos
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedColonia('todas');
                setSelectedSeverity('reparado');
                setSearchQuery('');
              }}
              className="transition-colors hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Reparados
            </button>
          </div>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={handleOpenReportForm}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#083A50] whitespace-nowrap shrink-0 cursor-pointer md:px-4 md:text-sm"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Reportar Bache</span>
            <span className="sm:hidden">Reportar</span>
          </button>
        </div>
      </header>

      {/* Área principal */}
      <main
        id="top"
        className={`relative flex flex-1 overflow-hidden ${
          isDrawerOpen ? 'flex-col md:flex-row' : 'flex-row'
        }`}
      >
        {/* Lista lateral (oculta cuando se está reportando en pantallas menores a lg) */}
        <div
          className={`${
            mobileView === 'lista' && !isDrawerOpen ? 'flex w-full' : 'hidden'
          } h-full ${isDrawerOpen ? 'lg:flex' : 'md:flex'} md:w-auto`}
        >
          <ReportSidebar
            allReports={reports}
            filteredReports={filteredReports}
            selectedReportId={selectedReportId}
            confirmedIds={confirmedIds}
            coloniaOptions={coloniaOptions}
            selectedColonia={selectedColonia}
            onColoniaChange={setSelectedColonia}
            selectedSeverity={selectedSeverity}
            onSeverityChange={setSelectedSeverity}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectReport={handleSelectReport}
            onConfirm={handleConfirmReport}
            onToggleRepaired={handleToggleRepaired}
            onOpenReportForm={handleOpenReportForm}
            onOpenPhoto={(src, alt) => setLightboxPhoto({ src, alt })}
            onResetExamples={handleResetExamples}
            onClearAll={handleClearAll}
          />
        </div>

        {/* Mapa interactivo (en móvil con formulario abierto queda arriba en vista dividida, nunca tapado) */}
        <div
          className={`relative min-w-0 ${
            isDrawerOpen
              ? `${isMapExpanded ? 'h-[62%]' : 'h-[44%]'} min-h-[210px] w-full shrink-0 md:h-full md:min-h-0 md:flex-1`
              : `h-full flex-1 ${mobileView === 'mapa' ? 'block' : 'hidden md:block'}`
          }`}
        >
          <EnsenadaMap
            reports={filteredReports}
            selectedReportId={selectedReportId}
            onSelectReport={handleSelectReport}
            isPickingLocation={isPickingLocation}
            draftCoords={draftCoords}
            draftAccuracy={gpsAccuracyMeters}
            userLocation={userLocation}
            onPickCoords={handlePickCoords}
            onRequestMyLocation={() => handleRequestGps(isPickingLocation)}
            isLocating={isLocating}
            focusRequest={focusRequest}
          />

          {/* Tarjeta flotante de detalle cuando se elige un pin */}
          {selectedReport && !isDrawerOpen && !isMapPickOverlay && (
            <ReportDetailCard
              report={selectedReport}
              isConfirmedByMe={confirmedIds.includes(selectedReport.id)}
              onClose={() => setSelectedReportId(null)}
              onConfirm={handleConfirmReport}
              onToggleRepaired={handleToggleRepaired}
              onDelete={handleDeleteReport}
              onOpenPhoto={(src, alt) => setLightboxPhoto({ src, alt })}
            />
          )}
        </div>

        {/* Panel para reportar bache: debajo del mapa en móvil/pantalla angosta y a la derecha en escritorio */}
        <ReportDrawer
          isOpen={isDrawerOpen}
          onClose={handleCloseDrawer}
          draftCoords={draftCoords}
          draftSeverity={draftSeverity}
          onDraftSeverityChange={setDraftSeverity}
          onRequestGps={() => handleRequestGps(true)}
          isLocating={isLocating}
          gpsAccuracyMeters={gpsAccuracyMeters}
          gpsError={gpsError}
          isMapExpanded={isMapExpanded}
          onToggleMapExpanded={() => setIsMapExpanded((prev) => !prev)}
          onSwitchToMapPick={handleSwitchToMapPick}
          onSubmitReport={handleSubmitReport}
        />
      </main>

      {/* Visor de fotografía en pantalla completa */}
      {lightboxPhoto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Vista ampliada de fotografía"
          onClick={() => setLightboxPhoto(null)}
          className="fixed inset-0 z-[1200] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-xs"
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Cerrar imagen"
            className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
          <img
            src={lightboxPhoto.src}
            alt={lightboxPhoto.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-lg object-contain shadow-2xl"
          />
        </div>
      )}

      {/* Aviso breve (toast) */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`pointer-events-none fixed top-16 left-1/2 z-[1250] -translate-x-1/2 rounded-lg border px-4 py-2 text-xs font-medium shadow-lg whitespace-nowrap ${
            toast.tone === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : toast.tone === 'error'
                ? 'border-red-200 bg-red-50 text-red-900'
                : 'border-slate-200 bg-white text-slate-900'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
