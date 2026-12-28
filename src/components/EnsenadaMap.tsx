import { useEffect, useRef } from 'react';
import L from 'leaflet';
import { LocateFixed, Crosshair } from 'lucide-react';
import {
  ENSENADA_CENTER,
  ENSENADA_DEFAULT_ZOOM,
  STATE_META,
  getReportVisualKey,
  type BacheReport,
  type Severity,
} from '../types/bache';

interface EnsenadaMapProps {
  reports: BacheReport[];
  selectedReportId: string | null;
  onSelectReport: (id: string) => void;
  isPickingLocation: boolean;
  draftCoords: { lat: number; lng: number } | null;
  draftAccuracy: number | null;
  userLocation: { lat: number; lng: number; accuracy: number } | null;
  onPickCoords: (coords: { lat: number; lng: number }) => void;
  onRequestMyLocation: () => void;
  isLocating: boolean;
  focusRequest: { lat: number; lng: number; zoom?: number; seq: number } | null;
}

function createPinIcon(key: Severity | 'reparado', isSelected: boolean): L.DivIcon {
  const meta = STATE_META[key];
  const width = isSelected ? 36 : 30;
  const height = isSelected ? 46 : 38;
  const innerSymbol =
    key === 'reparado'
      ? `<path d="M12.5 16.2l2.4 2.4 4.8-5" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />`
      : key === 'peligroso'
        ? `<path d="M16 10.5v6.2M16 20.4h.01" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round" />`
        : `<circle cx="16" cy="15.5" r="4.2" fill="#FFFFFF" />`;

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 42" width="${width}" height="${height}" class="bache-pin ${isSelected ? 'bache-pin--active' : ''}" aria-hidden="true">
      <path d="M16 1.5C8.268 1.5 2 7.768 2 15.5c0 9.85 11.75 22.74 13.09 24.16a1.25 1.25 0 0 0 1.82 0C18.25 38.24 30 25.35 30 15.5 30 7.768 23.732 1.5 16 1.5z" fill="${meta.pinColor}" stroke="${isSelected ? '#0F172A' : meta.pinBorder}" stroke-width="${isSelected ? '2.4' : '1.6'}" />
      ${innerSymbol}
    </svg>
  `;

  return L.divIcon({
    className: 'bache-pin-wrapper',
    html: svg,
    iconSize: [width, height],
    iconAnchor: [width / 2, height - 2],
  });
}

function createDraftPinIcon(): L.DivIcon {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 42 52" width="42" height="52" style="display:block;overflow:visible;" class="bache-draft-pin" aria-hidden="true">
      <path d="M21 2C11.059 2 3 10.059 3 20c0 12.2 14.8 28.1 16.4 29.8a2.2 2.2 0 0 0 3.2 0C24.2 48.1 39 32.2 39 20 39 10.059 30.941 2 21 2z" fill="#0284C7" stroke="#FFFFFF" stroke-width="3" />
      <circle cx="21" cy="19.5" r="7.5" fill="#FFFFFF" />
      <circle cx="21" cy="19.5" r="3.5" fill="#0284C7" />
    </svg>
  `;

  return L.divIcon({
    className: 'bache-pin-wrapper',
    html: svg,
    iconSize: [42, 52],
    iconAnchor: [21, 50],
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: 'bache-pin-wrapper',
    html: `<div style="width:16px;height:16px;border-radius:9999px;background:#0284C7;border:3px solid #FFFFFF;box-shadow:0 2px 8px rgba(2,132,199,0.55);"></div>`,
    iconSize: [16, 16],
    iconAnchor: [8, 8],
  });
}

export function EnsenadaMap({
  reports,
  selectedReportId,
  onSelectReport,
  isPickingLocation,
  draftCoords,
  draftAccuracy,
  userLocation,
  onPickCoords,
  onRequestMyLocation,
  isLocating,
  focusRequest,
}: EnsenadaMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const draftMarkerRef = useRef<L.Marker | null>(null);
  const userMarkerRef = useRef<L.Marker | null>(null);
  const accuracyCircleRef = useRef<L.Circle | null>(null);

  const isPickingRef = useRef(isPickingLocation);
  const onPickCoordsRef = useRef(onPickCoords);
  const onSelectReportRef = useRef(onSelectReport);

  useEffect(() => {
    isPickingRef.current = isPickingLocation;
  }, [isPickingLocation]);

  useEffect(() => {
    onPickCoordsRef.current = onPickCoords;
  }, [onPickCoords]);

  useEffect(() => {
    onSelectReportRef.current = onSelectReport;
  }, [onSelectReport]);

  // Inicializar mapa Leaflet centrado exactamente en Ensenada, B. C.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: ENSENADA_CENTER,
      zoom: ENSENADA_DEFAULT_ZOOM,
      zoomControl: false,
      attributionControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
    }).addTo(map);

    L.control.zoom({ position: 'topright' }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;
    mapRef.current = map;

    map.on('click', (event: L.LeafletMouseEvent) => {
      if (isPickingRef.current) {
        onPickCoordsRef.current({
          lat: Number(event.latlng.lat.toFixed(6)),
          lng: Number(event.latlng.lng.toFixed(6)),
        });
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      const rect = containerRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        map.invalidateSize({ animate: false });
      }
    });
    resizeObserver.observe(containerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
      markersLayerRef.current = null;
      draftMarkerRef.current = null;
      userMarkerRef.current = null;
      accuracyCircleRef.current = null;
    };
  }, []);

  // Cursor tipo mira cuando se está eligiendo ubicación en el mapa
  useEffect(() => {
    const el = mapRef.current?.getContainer();
    if (!el) return;
    if (isPickingLocation) {
      el.classList.add('leaflet-map-picking');
    } else {
      el.classList.remove('leaflet-map-picking');
    }
  }, [isPickingLocation]);

  // Actualizar marcadores de baches
  useEffect(() => {
    const layer = markersLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const report of reports) {
      const visualKey = getReportVisualKey(report);
      const isSelected = report.id === selectedReportId;
      const marker = L.marker([report.lat, report.lng], {
        icon: createPinIcon(visualKey, isSelected),
        zIndexOffset: isSelected ? 600 : visualKey === 'peligroso' ? 300 : visualKey === 'moderado' ? 200 : 100,
        title: `${report.calle} (${STATE_META[visualKey].label})`,
        alt: `Bache ${STATE_META[visualKey].label} en ${report.calle}, ${report.colonia}`,
      });

      marker.on('click', (event) => {
        L.DomEvent.stopPropagation(event);
        if (isPickingRef.current) {
          onPickCoordsRef.current({
            lat: Number(report.lat.toFixed(6)),
            lng: Number(report.lng.toFixed(6)),
          });
          return;
        }
        onSelectReportRef.current(report.id);
      });

      marker.addTo(layer);
    }
  }, [reports, selectedReportId]);

  // Marcador azul arrastrable al reportar bache
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (isPickingLocation && draftCoords) {
      if (!draftMarkerRef.current) {
        const marker = L.marker([draftCoords.lat, draftCoords.lng], {
          icon: createDraftPinIcon(),
          draggable: true,
          zIndexOffset: 3000,
          title: 'Arrastra este pin azul para ajustar la ubicación exacta',
        }).addTo(map);

        marker.bindTooltip('Arrastra este pin', {
          permanent: true,
          direction: 'top',
          offset: [0, -52],
          className: 'bache-draft-tooltip',
        });

        marker.on('dragend', () => {
          const pos = marker.getLatLng();
          onPickCoordsRef.current({
            lat: Number(pos.lat.toFixed(6)),
            lng: Number(pos.lng.toFixed(6)),
          });
        });
        marker.dragging?.enable();
        draftMarkerRef.current = marker;

        // Reajustar tamaño del mapa tras abrir el panel dividido para que el pin quede centrado y visible
        window.setTimeout(() => {
          if (mapRef.current) {
            mapRef.current.invalidateSize();
            mapRef.current.setView([draftCoords.lat, draftCoords.lng], Math.max(mapRef.current.getZoom(), 14), {
              animate: false,
            });
          }
        }, 90);
      } else {
        draftMarkerRef.current.setLatLng([draftCoords.lat, draftCoords.lng]);
      }
    } else if (draftMarkerRef.current) {
      map.removeLayer(draftMarkerRef.current);
      draftMarkerRef.current = null;
    }
  }, [isPickingLocation, draftCoords]);

  // Punto azul informativo de ubicación del usuario (cuando NO está abierto el formulario)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!isPickingLocation && userLocation) {
      if (!userMarkerRef.current) {
        userMarkerRef.current = L.marker([userLocation.lat, userLocation.lng], {
          icon: createUserLocationIcon(),
          interactive: false,
          zIndexOffset: 1500,
        }).addTo(map);
      } else {
        userMarkerRef.current.setLatLng([userLocation.lat, userLocation.lng]);
      }
    } else if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }

    const circleTarget = isPickingLocation && draftCoords && draftAccuracy !== null
      ? { lat: draftCoords.lat, lng: draftCoords.lng, accuracy: draftAccuracy }
      : !isPickingLocation && userLocation
        ? userLocation
        : null;

    if (circleTarget && circleTarget.accuracy > 0 && circleTarget.accuracy <= 5000) {
      if (!accuracyCircleRef.current) {
        accuracyCircleRef.current = L.circle([circleTarget.lat, circleTarget.lng], {
          radius: circleTarget.accuracy,
          color: '#0284C7',
          weight: 1.5,
          opacity: 0.6,
          fillColor: '#38BDF8',
          fillOpacity: 0.14,
          interactive: false,
        }).addTo(map);
      } else {
        accuracyCircleRef.current.setLatLng([circleTarget.lat, circleTarget.lng]);
        accuracyCircleRef.current.setRadius(circleTarget.accuracy);
      }
    } else if (accuracyCircleRef.current) {
      map.removeLayer(accuracyCircleRef.current);
      accuracyCircleRef.current = null;
    }
  }, [isPickingLocation, draftCoords, draftAccuracy, userLocation]);

  // Responder a solicitudes explícitas de centrado / vuelo (seguro cuando el mapa está oculto en móvil)
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !focusRequest) return;
    const targetZoom = focusRequest.zoom ?? Math.max(map.getZoom(), 15);
    const rect = map.getContainer().getBoundingClientRect();
    const size = map.getSize();
    if (rect.width <= 0 || rect.height <= 0 || size.x <= 0 || size.y <= 0) {
      map.setView([focusRequest.lat, focusRequest.lng], targetZoom, { animate: false });
      return;
    }
    map.invalidateSize({ animate: false });
    map.flyTo([focusRequest.lat, focusRequest.lng], targetZoom, {
      duration: 0.45,
    });
  }, [focusRequest]);

  const handleRecenterEnsenada = () => {
    const map = mapRef.current;
    if (!map) return;
    const rect = map.getContainer().getBoundingClientRect();
    const size = map.getSize();
    if (rect.width <= 0 || rect.height <= 0 || size.x <= 0 || size.y <= 0) {
      map.setView(ENSENADA_CENTER, ENSENADA_DEFAULT_ZOOM, { animate: false });
      return;
    }
    map.flyTo(ENSENADA_CENTER, ENSENADA_DEFAULT_ZOOM, { duration: 0.45 });
  };

  return (
    <div className="relative h-full w-full overflow-hidden">
      <div ref={containerRef} className="h-full w-full" aria-label="Mapa interactivo de baches en Ensenada, Baja California" />

      {/* Aviso superior cuando se selecciona punto en el mapa */}
      {isPickingLocation && (
        <div
          role="status"
          className="pointer-events-none absolute top-2.5 left-1/2 z-[400] max-w-[calc(100%-96px)] -translate-x-1/2 truncate rounded-lg border border-sky-200 bg-white/95 px-3 py-1.5 text-[11px] font-medium text-slate-900 shadow-sm backdrop-blur-sm md:top-3 md:max-w-none md:px-4 md:py-2 md:text-xs"
        >
          <span className="inline-flex items-center gap-1.5">
            <Crosshair className="h-3.5 w-3.5 shrink-0 text-[#0284C7]" aria-hidden="true" />
            <span className="truncate">Toca el mapa o arrastra el pin azul</span>
          </span>
        </div>
      )}

      {/* Botones flotantes de control de ubicación */}
      <div className="absolute top-[92px] right-[10px] z-[400] flex flex-col gap-2">
        <button
          type="button"
          onClick={handleRecenterEnsenada}
          title="Centrar en Ensenada, B. C."
          aria-label="Centrar mapa en Ensenada"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B4F6C] cursor-pointer"
        >
          <Crosshair className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onRequestMyLocation}
          disabled={isLocating}
          title="Ir a mi ubicación actual"
          aria-label="Ir a mi ubicación GPS"
          className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-700 shadow-sm transition-colors hover:bg-slate-100 hover:text-[#0B4F6C] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B4F6C] disabled:opacity-60 cursor-pointer"
        >
          <LocateFixed className={`h-4 w-4 ${isLocating ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Leyenda discreta en la esquina inferior izquierda (oculta en móvil durante modo selección) */}
      <div
        className={`pointer-events-auto absolute bottom-3 left-2.5 z-[400] rounded-lg border border-slate-200/90 bg-white/95 px-2.5 py-1.5 shadow-sm backdrop-blur-sm md:bottom-6 md:left-3 md:px-3 md:py-2 ${
          isPickingLocation ? 'hidden md:block' : 'block'
        }`}
      >
        <p className="mb-1.5 text-[11px] font-semibold text-slate-500">Gravedad del pin</p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-700">
          {(['leve', 'moderado', 'peligroso', 'reparado'] as const).map((key) => (
            <span key={key} className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span
                className="h-2.5 w-2.5 rounded-full border border-slate-900/20"
                style={{ backgroundColor: STATE_META[key].pinColor }}
                aria-hidden="true"
              />
              {STATE_META[key].shortLabel}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
