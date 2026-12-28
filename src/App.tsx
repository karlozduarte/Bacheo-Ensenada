import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Plus, X, Map as MapIcon, List, LogOut, CheckCircle2 } from 'lucide-react';
import {
  ENSENADA_CENTER,
  ENSENADA_DEFAULT_ZOOM,
  STATE_META,
  getReportVisualKey,
  type BacheReport,
  type FilterSeverity,
  type Severity,
} from './types/bache';
import {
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
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { InfoButton } from './components/InfoButton';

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
  const [draftSeverity, setDraftSeverity] = useState<Severity | null>(null);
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

  // Notificación breve, estado post-envío y cierre
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [lastSubmittedReport, setLastSubmittedReport] = useState<BacheReport | null>(null);
  const [isExited, setIsExited] = useState(false);
  const leftWhileExitedRef = useRef(false);

  useEffect(() => {
    if (!isExited) {
      leftWhileExitedRef.current = false;
      return;
    }

    const markLeft = () => {
      leftWhileExitedRef.current = true;
    };

    const restoreIfReturned = () => {
      if (leftWhileExitedRef.current && document.visibilityState === 'visible') {
        leftWhileExitedRef.current = false;
        setIsExited(false);
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        markLeft();
      } else {
        restoreIfReturned();
      }
    };

    window.addEventListener('pagehide', markLeft);
    window.addEventListener('pageshow', restoreIfReturned);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('pagehide', markLeft);
      window.removeEventListener('pageshow', restoreIfReturned);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isExited]);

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
    setLastSubmittedReport(null);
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
      setIsMapExpanded(false);
      setDraftCoords({ lat: newReport.lat, lng: newReport.lng });
      setGpsAccuracyMeters(null);
      setDraftSeverity(null);
      setSelectedReportId(null);
      setLastSubmittedReport(newReport);
      setMobileView('mapa');
      flyToLocation(newReport.lat, newReport.lng, 16);
    },
    [reports, confirmedIds, persistReports, flyToLocation]
  );

  const handleSelectReport = useCallback(
    (id: string) => {
      const target = reports.find((item) => item.id === id);
      if (!target) return;
      setIsDrawerOpen(false);
      setIsMapPickOverlay(false);
      setLastSubmittedReport(null);
      setSelectedReportId(id);
      setMobileView('mapa');
      flyToLocation(target.lat, target.lng, 15);
    },
    [reports, flyToLocation]
  );

  const handleConfirmReport = useCallback(
    (id: string) => {
      if (confirmedIds.includes(id)) {
        showToast('Ya confirmaste este bache (1 confirmación por dispositivo).', 'neutral');
        return;
      }

      let updatedCount = 0;
      const nextConfirmed = [...confirmedIds, id];
      const nextReports = reports.map((item) => {
        if (item.id !== id) return item;
        updatedCount = item.confirmations + 1;
        return {
          ...item,
          confirmations: updatedCount,
        };
      });

      setConfirmedIds(nextConfirmed);
      setReports(nextReports);
      saveConfirmedIds(nextConfirmed);
      persistReports(nextReports);
      showToast(
        updatedCount > 0
          ? `Confirmación guardada (${updatedCount} en total).`
          : 'Gracias por confirmar que el bache sigue ahí.',
        'success'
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

  const handleExitApp = useCallback(() => {
    clearGeoWatch();
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setIsLocating(false);
    setIsDrawerOpen(false);
    setIsMapPickOverlay(false);
    setIsMapExpanded(false);
    setSelectedReportId(null);
    setLastSubmittedReport(null);
    setLightboxPhoto(null);
    setToast(null);
    setUserLocation(null);
    setGpsAccuracyMeters(null);
    setGpsError(null);
    setIsExited(true);
  }, [clearGeoWatch]);

  const isPickingLocation = isDrawerOpen || isMapPickOverlay;

  if (isExited) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-slate-50 px-5 text-slate-900">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto mb-3.5 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="font-display text-xl font-bold tracking-tight text-slate-900">
            Sesión finalizada
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            Se detuvieron el mapa y la ubicación GPS. Tus reportes permanecen guardados en este navegador.
          </p>
          <p className="mt-2 text-xs leading-relaxed text-slate-500">
            Ya puedes regresar a tu pantalla de inicio o cerrar esta pestaña. Al volver a abrir la app, entrarás directo al mapa.
          </p>
          <button
            type="button"
            onClick={() => setIsExited(false)}
            className="mt-5 inline-flex min-h-[42px] w-full items-center justify-center rounded-lg bg-[#0B4F6C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#083A50] cursor-pointer"
          >
            Volver a abrir
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Barra superior: dos filas compactas en móvil para mostrar etiquetas completas sin recorte en iPhone */}
      <header className="relative z-[1000] flex shrink-0 flex-col border-b border-slate-200 bg-white md:h-14 md:flex-row md:items-center md:justify-between md:gap-8 md:px-5">
        <div className="flex h-11 items-center justify-between gap-2 px-3 md:h-auto md:px-0">
          <div className="flex min-w-0 items-center gap-1.5">
            <a
              href="#top"
              onClick={(e) => {
                e.preventDefault();
                flyToLocation(ENSENADA_CENTER[0], ENSENADA_CENTER[1], ENSENADA_DEFAULT_ZOOM);
                setSelectedReportId(null);
                setMobileView('mapa');
              }}
              className="truncate font-display text-[15px] font-bold tracking-tight text-slate-900 md:text-lg"
            >
              Bacheo Ensenada
            </a>
            <InfoButton />
          </div>

          <div className="flex shrink-0 items-center gap-1.5 md:hidden">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={handleExitApp}
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Salir
            </button>
          </div>
        </div>

        {/* Navegación móvil compacta / contexto escritorio */}
        <nav aria-label="Vistas principales" className="flex items-center px-3 pb-1.5 md:gap-6 md:px-0 md:pb-0">
          <div className="flex w-full gap-1 rounded-lg bg-slate-100 p-0.5 md:hidden">
            <button
              type="button"
              onClick={() => setMobileView('mapa')}
              className={`inline-flex min-h-[34px] flex-1 items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mobileView === 'mapa' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Mapa
            </button>
            <button
              type="button"
              onClick={() => setMobileView('lista')}
              className={`inline-flex min-h-[34px] flex-[1.7] items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mobileView === 'lista' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              <List className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Reporte de baches ({filteredReports.length})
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

        <div className="hidden items-center gap-2 shrink-0 md:flex">
          <PWAInstallButton />
          <button
            type="button"
            onClick={handleOpenReportForm}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0B4F6C] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#083A50] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Reportar Bache
          </button>
          <button
            type="button"
            onClick={handleExitApp}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Salir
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
          {selectedReport && !isDrawerOpen && !isMapPickOverlay && !lastSubmittedReport && (
            <ReportDetailCard
              report={selectedReport}
              isConfirmedByMe={confirmedIds.includes(selectedReport.id)}
              onClose={() => setSelectedReportId(null)}
              onConfirm={handleConfirmReport}
              onToggleRepaired={handleToggleRepaired}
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

      {/* Confirmación clara después de guardar un reporte */}
      {lastSubmittedReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Reporte guardado"
          className="fixed inset-0 z-[1150] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h2 className="font-display text-lg font-bold text-slate-900">Reporte guardado</h2>
            <p className="mt-1.5 text-sm font-medium text-slate-800">{lastSubmittedReport.calle}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {lastSubmittedReport.colonia} ·{' '}
              <span className={`inline-flex items-center gap-1 font-semibold ${STATE_META[lastSubmittedReport.severity].textColor}`}>
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: STATE_META[lastSubmittedReport.severity].pinColor }}
                  aria-hidden="true"
                />
                {STATE_META[lastSubmittedReport.severity].label}
              </span>
            </p>
            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Para confirmar un bache o marcarlo como reparado, toca su pin en el mapa o abre <strong className="font-semibold text-slate-700">Reporte de baches</strong>.
            </p>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={handleOpenReportForm}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg bg-[#0B4F6C] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#083A50] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Reportar otro bache
              </button>
              <button
                type="button"
                onClick={() => {
                  const reportId = lastSubmittedReport.id;
                  setLastSubmittedReport(null);
                  setSelectedReportId(reportId);
                }}
                className="inline-flex min-h-[42px] w-full items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
              >
                Ver este reporte
              </button>
              <button
                type="button"
                onClick={() => setLastSubmittedReport(null)}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg px-4 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
              >
                Ver mapa
              </button>
              <button
                type="button"
                onClick={handleExitApp}
                className="mt-0.5 inline-flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Salir de la aplicación
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barra inferior centrada en móvil/iPhone para que el botón Reportar siempre sea claro y accesible */}
      {!isDrawerOpen && !selectedReport && !lastSubmittedReport && (
        <div className="relative z-[900] flex shrink-0 items-center justify-center border-t border-slate-200 bg-white px-4 pt-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">
          <button
            type="button"
            onClick={handleOpenReportForm}
            className="inline-flex min-h-[42px] w-full max-w-[320px] items-center justify-center gap-2 rounded-lg bg-[#0B4F6C] px-6 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#083A50] active:bg-[#062C3D] whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
            Reportar Bache
          </button>
        </div>
      )}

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

      {/* Indicador de modo sin conexión */}
      <OfflineIndicator />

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
