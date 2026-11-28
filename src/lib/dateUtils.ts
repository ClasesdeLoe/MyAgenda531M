import {
  addDays,
  addWeeks,
  endOfWeek,
  format,
  isValid,
  parseISO,
  startOfWeek,
  subDays,
} from 'date-fns';
import { es } from 'date-fns/locale';
import type { Cita, HorarioLaboral } from '../types/agenda';

export const ZONA_HORARIA = 'America/Bogota';

/**
 * Retorna la fecha y hora actual en America/Bogota como componentes numéricos.
 */
export function obtenerAhoraBogota(): {
  fechaStr: string;
  horaStr: string;
  minutosDelDia: number;
} {
  const ahora = new Date();
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(ahora);

  const get = (tipo: string) =>
    partes.find((p) => p.type === tipo)?.value ?? '00';

  const year = get('year');
  const month = get('month');
  const day = get('day');
  let hour = parseInt(get('hour'), 10);
  if (hour === 24) hour = 0;
  const minute = parseInt(get('minute'), 10);

  const hPad = String(hour).padStart(2, '0');
  const mPad = String(minute).padStart(2, '0');

  return {
    fechaStr: `${year}-${month}-${day}`,
    horaStr: `${hPad}:${mPad}`,
    minutosDelDia: hour * 60 + minute,
  };
}

export function hoyBogotaStr(): string {
  return obtenerAhoraBogota().fechaStr;
}

export function mananaBogotaStr(desdeStr?: string): string {
  const base = parseFechaLocal(desdeStr ?? hoyBogotaStr());
  return format(addDays(base, 1), 'yyyy-MM-dd');
}

export function sumarDiasStr(fechaStr: string, dias: number): string {
  return format(addDays(parseFechaLocal(fechaStr), dias), 'yyyy-MM-dd');
}

export function restarDiasStr(fechaStr: string, dias: number): string {
  return format(subDays(parseFechaLocal(fechaStr), dias), 'yyyy-MM-dd');
}

export function parseFechaLocal(fechaStr: string): Date {
  const parsed = parseISO(`${fechaStr}T12:00:00`);
  return isValid(parsed) ? parsed : new Date();
}

/**
 * Formato dd/mm/aaaa
 */
export function formatearFechaCorta(fechaStr: string): string {
  if (!fechaStr) return '';
  const fecha = parseFechaLocal(fechaStr.slice(0, 10));
  return format(fecha, 'dd/MM/yyyy', { locale: es });
}

/**
 * Formato completo: "viernes, 30 de octubre de 2026"
 */
export function formatearFechaCompleta(fechaStr: string): string {
  const fecha = parseFechaLocal(fechaStr);
  return format(fecha, "EEEE, d 'de' MMMM 'de' yyyy", { locale: es });
}

/**
 * Nombre corto de día y número: "lun 30/10"
 */
export function formatearDiaSemanaCorto(fechaStr: string): {
  diaNombre: string;
  fechaCorta: string;
} {
  const fecha = parseFechaLocal(fechaStr);
  const diaNombre = format(fecha, 'EEE', { locale: es }).replace('.', '');
  const fechaCorta = format(fecha, 'dd/MM', { locale: es });
  return {
    diaNombre: diaNombre.charAt(0).toUpperCase() + diaNombre.slice(1),
    fechaCorta,
  };
}

/**
 * Convierte "HH:mm" o "HH:mm:ss" a minutos desde medianoche.
 */
export function horaAMinutos(hora: string | null | undefined): number {
  if (!hora) return 0;
  const [hStr, mStr] = hora.split(':');
  const h = parseInt(hStr ?? '0', 10);
  const m = parseInt(mStr ?? '0', 10);
  return (Number.isNaN(h) ? 0 : h) * 60 + (Number.isNaN(m) ? 0 : m);
}

/**
 * Normaliza a "HH:mm"
 */
export function normalizarHoraInput(hora: string | null | undefined): string {
  if (!hora) return '';
  return hora.slice(0, 5);
}

/**
 * Suma minutos a "HH:mm" (limitado a 23:59)
 */
export function sumarMinutosAHora(hora: string, minutosSumar: number): string {
  const total = Math.min(23 * 60 + 59, Math.max(0, horaAMinutos(hora) + minutosSumar));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/**
 * Formatea una hora ("14:30" o "14:30:00") en formato 12 horas colombiano: "2:30 p. m."
 */
export function formatearHora12(hora: string | null | undefined): string {
  if (!hora) return '';
  const [hStr, mStr] = hora.split(':');
  const h24 = parseInt(hStr ?? '0', 10);
  const m = parseInt(mStr ?? '0', 10);
  if (Number.isNaN(h24) || Number.isNaN(m)) return hora;

  const periodo = h24 >= 12 ? 'p. m.' : 'a. m.';
  let h12 = h24 % 12;
  if (h12 === 0) h12 = 12;
  return `${h12}:${String(m).padStart(2, '0')} ${periodo}`;
}

/**
 * Formatea un timestamp ISO (como fecha_realizacion) en hora 12h en zona America/Bogota.
 */
export function formatearTimestampHora12(isoStr: string | null | undefined): string {
  if (!isoStr) return '';
  const fecha = new Date(isoStr);
  if (Number.isNaN(fecha.getTime())) return '';

  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(fecha);

  let h = parseInt(partes.find((p) => p.type === 'hour')?.value ?? '0', 10);
  if (h === 24) h = 0;
  const m = partes.find((p) => p.type === 'minute')?.value ?? '00';
  return formatearHora12(`${String(h).padStart(2, '0')}:${m}`);
}

/**
 * Formatea un timestamp ISO como dd/mm/aaaa en America/Bogota.
 */
export function formatearTimestampFechaCorta(isoStr: string | null | undefined): string {
  if (!isoStr) return '';
  const fecha = new Date(isoStr);
  if (Number.isNaN(fecha.getTime())) return '';

  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_HORARIA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);

  const y = partes.find((p) => p.type === 'year')?.value ?? '';
  const m = partes.find((p) => p.type === 'month')?.value ?? '';
  const d = partes.find((p) => p.type === 'day')?.value ?? '';
  return `${d}/${m}/${y}`;
}

/**
 * Retorna los 7 días (lunes a domingo) de la semana que contiene `fechaStr`.
 */
export function obtenerDiasSemana(fechaStr: string, offsetSemanas = 0): string[] {
  const base = addWeeks(parseFechaLocal(fechaStr), offsetSemanas);
  const inicio = startOfWeek(base, { weekStartsOn: 1 });
  return Array.from({ length: 7 }, (_, i) =>
    format(addDays(inicio, i), 'yyyy-MM-dd')
  );
}

export function formatearRangoSemana(dias: string[]): string {
  if (dias.length < 7) return '';
  const inicio = parseFechaLocal(dias[0]);
  const fin = parseFechaLocal(dias[6]);
  const mismoMes = format(inicio, 'MM yyyy') === format(fin, 'MM yyyy');
  if (mismoMes) {
    return `${format(inicio, 'd', { locale: es })} al ${format(fin, "d 'de' MMMM 'de' yyyy", { locale: es })}`;
  }
  return `${format(inicio, "d 'de' MMM", { locale: es })} al ${format(fin, "d 'de' MMM 'de' yyyy", { locale: es })}`;
}

export function obtenerRangoSemanaBounds(fechaStr: string): {
  inicio: string;
  fin: string;
} {
  const base = parseFechaLocal(fechaStr);
  const inicio = startOfWeek(base, { weekStartsOn: 1 });
  const fin = endOfWeek(base, { weekStartsOn: 1 });
  return {
    inicio: format(inicio, 'yyyy-MM-dd'),
    fin: format(fin, 'yyyy-MM-dd'),
  };
}

/**
 * Encuentra el horario laboral correspondiente a una fecha YYYY-MM-DD.
 * Soporta tablas con dia_semana 0..6 (0=Dom..6=Sab) o 1..7 (1=Lun..7=Dom).
 */
export function obtenerHorarioParaFecha(
  fechaStr: string,
  horarios: HorarioLaboral[]
): HorarioLaboral | undefined {
  if (horarios.length === 0) return undefined;
  const fecha = parseFechaLocal(fechaStr);
  const jsDay = fecha.getDay(); // 0=Dom..6=Sab
  const isoDay = jsDay === 0 ? 7 : jsDay; // 1=Lun..7=Dom

  const usaBaseCero = horarios.some((h) => h.dia_semana === 0);
  const objetivo = usaBaseCero ? jsDay : isoDay;
  return horarios.find((h) => h.dia_semana === objetivo);
}

/**
 * Ordena los 7 registros de horario laboral de Lunes a Domingo,
 * independientemente de si usan 0..6 o 1..7.
 */
export function ordenarHorariosLunesADomingo(
  horarios: HorarioLaboral[]
): { horario: HorarioLaboral; nombreDia: string }[] {
  const nombresIso: Record<number, string> = {
    1: 'Lunes',
    2: 'Martes',
    3: 'Miércoles',
    4: 'Jueves',
    5: 'Viernes',
    6: 'Sábado',
    7: 'Domingo',
  };
  const usaBaseCero = horarios.some((h) => h.dia_semana === 0);

  return [...horarios]
    .map((h) => {
      const iso = usaBaseCero
        ? h.dia_semana === 0
          ? 7
          : h.dia_semana
        : h.dia_semana;
      return {
        horario: h,
        iso,
        nombreDia: h.nombre_dia ?? nombresIso[iso] ?? `Día ${h.dia_semana}`,
      };
    })
    .sort((a, b) => a.iso - b.iso)
    .map(({ horario, nombreDia }) => ({ horario, nombreDia }));
}

/**
 * R3: Determina si una cita queda total o parcialmente fuera del horario laboral.
 */
export function estaFueraDeHorarioLaboral(
  cita: Pick<Cita, 'hora_inicio' | 'hora_fin' | 'estado'>,
  horario?: HorarioLaboral
): boolean {
  if (cita.estado === 'cancelada') return false;
  if (!horario) return false;
  if (!horario.laborable) return true;

  const citaIni = horaAMinutos(cita.hora_inicio);
  const citaFin = horaAMinutos(cita.hora_fin);
  const labIni = horaAMinutos(horario.hora_inicio);
  const labFin = horaAMinutos(horario.hora_fin);

  return citaIni < labIni || citaFin > labFin;
}

/**
 * R11: Determina si una cita ya pasó (en hora de Bogotá) y sigue 'programada'.
 */
export function esCitaPasadaSinCompletar(cita: Cita): boolean {
  if (cita.estado !== 'programada') return false;
  const ahora = obtenerAhoraBogota();
  if (cita.fecha < ahora.fechaStr) return true;
  if (cita.fecha > ahora.fechaStr) return false;
  return horaAMinutos(cita.hora_fin) <= ahora.minutosDelDia;
}

export interface CitaPosicionada {
  cita: Cita;
  colIndex: number;
  totalCols: number;
  inicioMin: number;
  finMin: number;
}

/**
 * Calcula columnas para citas que se cruzan en la línea de tiempo.
 */
export function calcularLayoutCitas(citas: Cita[]): CitaPosicionada[] {
  if (citas.length === 0) return [];

  const ordenadas = [...citas]
    .map((cita) => ({
      cita,
      inicioMin: horaAMinutos(cita.hora_inicio),
      finMin: Math.max(horaAMinutos(cita.hora_inicio) + 15, horaAMinutos(cita.hora_fin)),
    }))
    .sort((a, b) => a.inicioMin - b.inicioMin || a.finMin - b.finMin);

  const clusters: typeof ordenadas[] = [];
  let clusterActual: typeof ordenadas = [];
  let maxFinCluster = -1;

  for (const item of ordenadas) {
    if (clusterActual.length === 0 || item.inicioMin < maxFinCluster) {
      clusterActual.push(item);
      maxFinCluster = Math.max(maxFinCluster, item.finMin);
    } else {
      clusters.push(clusterActual);
      clusterActual = [item];
      maxFinCluster = item.finMin;
    }
  }
  if (clusterActual.length > 0) {
    clusters.push(clusterActual);
  }

  const resultado: CitaPosicionada[] = [];

  for (const cluster of clusters) {
    const finPorColumna: number[] = [];
    const asignadas: { item: (typeof ordenadas)[number]; colIndex: number }[] = [];

    for (const item of cluster) {
      let colEncontrada = -1;
      for (let c = 0; c < finPorColumna.length; c++) {
        if (finPorColumna[c] <= item.inicioMin) {
          colEncontrada = c;
          break;
        }
      }
      if (colEncontrada === -1) {
        colEncontrada = finPorColumna.length;
        finPorColumna.push(item.finMin);
      } else {
        finPorColumna[colEncontrada] = item.finMin;
      }
      asignadas.push({ item, colIndex: colEncontrada });
    }

    const totalCols = Math.max(1, finPorColumna.length);
    for (const { item, colIndex } of asignadas) {
      resultado.push({
        cita: item.cita,
        colIndex,
        totalCols,
        inicioMin: item.inicioMin,
        finMin: item.finMin,
      });
    }
  }

  return resultado;
}

export function formatearDuracionHoras(totalMinutos: number): string {
  if (totalMinutos <= 0) return '0 h';
  const horas = totalMinutos / 60;
  const redondeado = Math.round(horas * 10) / 10;
  return `${redondeado.toString().replace('.', ',')} h`;
}
