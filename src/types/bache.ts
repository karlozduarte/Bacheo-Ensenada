export type Severity = 'leve' | 'moderado' | 'peligroso';
export type ReportStatus = 'abierto' | 'reparado';
export type FilterSeverity = 'todos' | Severity | 'reparado';

export interface BacheReport {
  id: string;
  lat: number;
  lng: number;
  calle: string;
  colonia: string;
  severity: Severity;
  status: ReportStatus;
  comment: string;
  photoDataUrl: string | null;
  confirmations: number;
  createdAt: string;
  repairedAt: string | null;
  isExample?: boolean;
}

export const ENSENADA_CENTER: [number, number] = [31.8667, -116.5964];
export const ENSENADA_DEFAULT_ZOOM = 13;

export const ENSENADA_COLONIAS: string[] = [
  'Zona Centro',
  'Valle Dorado',
  'El Sauzal',
  'Playa Hermosa',
  'Punta Banda',
  'Reforma',
  'Chapultepec',
  'Hidalgo',
  'Obrera',
  'Moderna',
  'Las Lomitas',
  'Los Encinos',
  'Misión',
  'Granjas El Gallo',
  'Maestros',
  'Popular 89',
  'Buenaventura',
  'Lomas de Valle Verde',
  'Independencia',
  'Vista Hermosa',
];

export interface VisualStateMeta {
  label: string;
  shortLabel: string;
  description: string;
  pinColor: string;
  pinBorder: string;
  textColor: string;
  dotClass: string;
  softBgClass: string;
  borderClass: string;
}

export const STATE_META: Record<Severity | 'reparado', VisualStateMeta> = {
  leve: {
    label: 'Leve',
    shortLabel: 'Leve',
    description: 'Desgaste superficial o grieta pequeña',
    pinColor: '#EAB308',
    pinBorder: '#854D0E',
    textColor: 'text-amber-800',
    dotClass: 'bg-yellow-500',
    softBgClass: 'bg-yellow-50',
    borderClass: 'border-yellow-300',
  },
  moderado: {
    label: 'Moderado',
    shortLabel: 'Moderado',
    description: 'Hundimiento notable que afecta la conducción',
    pinColor: '#F97316',
    pinBorder: '#9A3412',
    textColor: 'text-orange-800',
    dotClass: 'bg-orange-500',
    softBgClass: 'bg-orange-50',
    borderClass: 'border-orange-300',
  },
  peligroso: {
    label: 'Peligroso',
    shortLabel: 'Peligroso',
    description: 'Bache profundo con riesgo de daño a vehículos',
    pinColor: '#DC2626',
    pinBorder: '#7F1D1D',
    textColor: 'text-red-800',
    dotClass: 'bg-red-600',
    softBgClass: 'bg-red-50',
    borderClass: 'border-red-300',
  },
  reparado: {
    label: 'Reparado',
    shortLabel: 'Reparado',
    description: 'Tramo ya atendido y bacheado',
    pinColor: '#16A34A',
    pinBorder: '#14532D',
    textColor: 'text-emerald-800',
    dotClass: 'bg-emerald-600',
    softBgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-300',
  },
};

export function getReportVisualKey(report: BacheReport): Severity | 'reparado' {
  return report.status === 'reparado' ? 'reparado' : report.severity;
}
