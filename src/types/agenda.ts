export type CitaEstado = 'programada' | 'completada' | 'cancelada';

export type Prioridad = 'alta' | 'media' | 'baja';

export interface Cita {
  id: string;
  titulo: string;
  fecha: string; // YYYY-MM-DD
  hora_inicio: string; // HH:mm o HH:mm:ss
  hora_fin: string; // HH:mm o HH:mm:ss
  lugar: string | null;
  con_quien: string | null;
  descripcion: string | null;
  recordatorio_minutos: number | null;
  estado: CitaEstado;
  created_at?: string;
}

export interface CitaInput {
  titulo: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  lugar: string | null;
  con_quien: string | null;
  descripcion: string | null;
  recordatorio_minutos: number | null;
  estado?: CitaEstado;
}

export interface CitaCruce {
  id: string;
  titulo: string;
  fecha?: string;
  hora_inicio: string;
  hora_fin: string;
  estado?: CitaEstado;
}

export interface Tarea {
  id: string;
  titulo: string;
  fecha: string; // YYYY-MM-DD
  prioridad: Prioridad;
  hora_recordatorio: string | null; // HH:mm o HH:mm:ss
  descripcion: string | null;
  realizada: boolean;
  fecha_realizacion: string | null; // ISO timestamptz
  veces_aplazada: number;
  created_at?: string;
}

export interface TareaInput {
  titulo: string;
  fecha: string;
  prioridad: Prioridad;
  hora_recordatorio: string | null;
  descripcion: string | null;
}

export interface HorarioLaboral {
  id?: string | number;
  dia_semana: number; // 0..6 (DOW) o 1..7 (ISODOW)
  laborable: boolean;
  hora_inicio: string; // HH:mm o HH:mm:ss
  hora_fin: string; // HH:mm o HH:mm:ss
  nombre_dia?: string;
}

export interface ResumenDiaSemana {
  fecha: string; // YYYY-MM-DD
  realizadas: number;
  total: number;
}

export interface RecordatorioAviso {
  clave: string;
  tipo: 'cita' | 'tarea';
  itemId: string;
  titulo: string;
  detalle: string;
  horaTexto: string;
}

export const OPCIONES_RECORDATORIO: { value: number | null; label: string }[] = [
  { value: null, label: 'Sin recordatorio' },
  { value: 0, label: 'A la hora' },
  { value: 5, label: '5 minutos antes' },
  { value: 10, label: '10 minutos antes' },
  { value: 15, label: '15 minutos antes' },
  { value: 30, label: '30 minutos antes' },
  { value: 60, label: '1 hora antes' },
  { value: 120, label: '2 horas antes' },
  { value: 1440, label: '1 día antes' },
];

export const ORDEN_PRIORIDAD: Record<Prioridad, number> = {
  alta: 0,
  media: 1,
  baja: 2,
};

export const ETIQUETA_PRIORIDAD: Record<Prioridad, string> = {
  alta: 'Alta',
  media: 'Media',
  baja: 'Baja',
};
