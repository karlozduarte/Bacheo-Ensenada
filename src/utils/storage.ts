import type { BacheReport } from '../types/bache';

const REPORTS_STORAGE_KEY = 'bacheo_ensenada_reports_v1';
const INIT_FLAG_KEY = 'bacheo_ensenada_initialized_v1';
const CONFIRMED_IDS_KEY = 'bacheo_ensenada_confirmed_ids_v1';

export function buildExampleReports(): BacheReport[] {
  const now = Date.now();
  const hour = 3600 * 1000;
  const day = 24 * hour;

  return [
    {
      id: 'ej-reforma-diamante',
      lat: 31.8492,
      lng: -116.5914,
      calle: 'Av. Reforma esq. Av. Diamante',
      colonia: 'Valle Dorado',
      severity: 'peligroso',
      status: 'abierto',
      comment: 'Bache ancho en el carril derecho rumbo al sur; difícil de esquivar en horas pico.',
      photoDataUrl: null,
      confirmations: 14,
      createdAt: new Date(now - 2 * day).toISOString(),
      repairedAt: null,
      isExample: true,
    },
    {
      id: 'ej-juarez-miramar',
      lat: 31.8669,
      lng: -116.6203,
      calle: 'Av. Benito Juárez y calle Miramar',
      colonia: 'Zona Centro',
      severity: 'moderado',
      status: 'abierto',
      comment: 'Hundimiento pronunciado frente al crucero peatonal.',
      photoDataUrl: null,
      confirmations: 7,
      createdAt: new Date(now - 18 * hour).toISOString(),
      repairedAt: null,
      isExample: true,
    },
    {
      id: 'ej-sauzal-lopez',
      lat: 31.8937,
      lng: -116.6881,
      calle: 'Carretera Transpeninsular, acceso El Sauzal',
      colonia: 'El Sauzal',
      severity: 'leve',
      status: 'abierto',
      comment: 'Fisuras en el pavimento cerca del acotamiento.',
      photoDataUrl: null,
      confirmations: 3,
      createdAt: new Date(now - 6 * hour).toISOString(),
      repairedAt: null,
      isExample: true,
    },
    {
      id: 'ej-playa-hermosa',
      lat: 31.8359,
      lng: -116.6018,
      calle: 'Blvd. Costero Lázaro Cárdenas',
      colonia: 'Playa Hermosa',
      severity: 'moderado',
      status: 'reparado',
      comment: 'Bacheado reciente en ambos carriles junto al acceso a la playa.',
      photoDataUrl: null,
      confirmations: 9,
      createdAt: new Date(now - 5 * day).toISOString(),
      repairedAt: new Date(now - 12 * hour).toISOString(),
      isExample: true,
    },
  ];
}

export function loadReports(): BacheReport[] {
  try {
    const initialized = localStorage.getItem(INIT_FLAG_KEY);
    if (!initialized) {
      const examples = buildExampleReports();
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(examples));
      localStorage.setItem(INIT_FLAG_KEY, 'true');
      return examples;
    }
    const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BacheReport[]) : [];
  } catch {
    return [];
  }
}

export function saveReports(reports: BacheReport[]): boolean {
  try {
    localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(reports));
    localStorage.setItem(INIT_FLAG_KEY, 'true');
    return true;
  } catch {
    return false;
  }
}

export function loadConfirmedIds(): string[] {
  try {
    const raw = localStorage.getItem(CONFIRMED_IDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function saveConfirmedIds(ids: string[]): void {
  try {
    localStorage.setItem(CONFIRMED_IDS_KEY, JSON.stringify(ids));
  } catch {
    // Ignorar errores de cuota en modo privado
  }
}

export function compressImageFile(file: File, maxDimension = 840, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('El archivo seleccionado no es una imagen válida.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('No se pudo procesar la imagen.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo preparar el lienzo de compresión.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        resolve(compressed);
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}

export function formatRelativeEs(isoDate: string): string {
  const date = new Date(isoDate);
  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.max(0, Math.floor(diffMs / 60000));

  if (diffMinutes < 1) return 'Hace un momento';
  if (diffMinutes < 60) return `Hace ${diffMinutes} min`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `Hace ${diffHours} h`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Ayer';
  if (diffDays < 7) return `Hace ${diffDays} días`;

  return date.toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function formatCoords(lat: number, lng: number): string {
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
}

export function generateReportId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `bache-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}
