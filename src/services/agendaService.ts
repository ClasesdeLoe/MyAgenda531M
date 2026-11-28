import { getSupabase } from '../lib/supabase';
import { hoyBogotaStr, restarDiasStr } from '../lib/dateUtils';
import type {
  Cita,
  CitaCruce,
  CitaEstado,
  CitaInput,
  HorarioLaboral,
  ResumenDiaSemana,
  Tarea,
  TareaInput,
} from '../types/agenda';

function normalizarCita(row: Record<string, unknown>): Cita {
  return {
    id: String(row.id ?? ''),
    titulo: String(row.titulo ?? ''),
    fecha: String(row.fecha ?? '').slice(0, 10),
    hora_inicio: String(row.hora_inicio ?? ''),
    hora_fin: String(row.hora_fin ?? ''),
    lugar: (row.lugar as string | null) ?? null,
    con_quien: (row.con_quien as string | null) ?? null,
    descripcion: (row.descripcion as string | null) ?? null,
    recordatorio_minutos:
      row.recordatorio_minutos === null || row.recordatorio_minutos === undefined
        ? null
        : Number(row.recordatorio_minutos),
    estado: (row.estado as CitaEstado) ?? 'programada',
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

function normalizarTarea(row: Record<string, unknown>): Tarea {
  const fechaRealizacion =
    (row.fecha_realizacion as string | null | undefined) ??
    (row.realizada_en as string | null | undefined) ??
    (row.completada_en as string | null | undefined) ??
    null;

  const vecesAplazada = Number(
    row.veces_aplazada ?? row.aplazada_veces ?? row.aplazamientos ?? 0
  );

  return {
    id: String(row.id ?? ''),
    titulo: String(row.titulo ?? ''),
    fecha: String(row.fecha ?? '').slice(0, 10),
    prioridad: (row.prioridad as Tarea['prioridad']) ?? 'media',
    hora_recordatorio: (row.hora_recordatorio as string | null) ?? null,
    descripcion: (row.descripcion as string | null) ?? null,
    realizada: Boolean(row.realizada),
    fecha_realizacion: fechaRealizacion ? String(fechaRealizacion) : null,
    veces_aplazada: Number.isNaN(vecesAplazada) ? 0 : vecesAplazada,
    created_at: row.created_at ? String(row.created_at) : undefined,
  };
}

function normalizarHorario(row: Record<string, unknown>): HorarioLaboral {
  return {
    id: row.id as string | number | undefined,
    dia_semana: Number(row.dia_semana ?? 0),
    laborable: Boolean(row.laborable),
    hora_inicio: String(row.hora_inicio ?? '08:00'),
    hora_fin: String(row.hora_fin ?? '17:00'),
    nombre_dia:
      typeof row.nombre_dia === 'string'
        ? row.nombre_dia
        : typeof row.nombre === 'string'
          ? row.nombre
          : undefined,
  };
}

async function rpcConFallback<T>(
  nombre: string,
  variantes: Record<string, unknown>[]
): Promise<T> {
  const supabase = getSupabase();
  let ultimoError: { code?: string; message: string } | null = null;

  for (const params of variantes) {
    const { data, error } = await supabase.rpc(nombre, params);
    if (!error) {
      return data as T;
    }
    ultimoError = error;
    if (error.code !== 'PGRST202') {
      throw new Error(error.message);
    }
  }

  throw new Error(ultimoError?.message ?? `Error al ejecutar ${nombre}`);
}

// ==========================================
// HORARIO LABORAL
// ==========================================

export async function obtenerHorarioLaboral(): Promise<HorarioLaboral[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('horario_laboral')
    .select('*')
    .order('dia_semana', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => normalizarHorario(r as Record<string, unknown>));
}

export async function guardarHorarioLaboral(
  horarios: HorarioLaboral[]
): Promise<HorarioLaboral[]> {
  const supabase = getSupabase();
  const actualizados: HorarioLaboral[] = [];

  for (const item of horarios) {
    const payload = {
      laborable: item.laborable,
      hora_inicio: item.hora_inicio,
      hora_fin: item.hora_fin,
    };

    const query =
      item.id !== undefined
        ? supabase
            .from('horario_laboral')
            .update(payload)
            .eq('id', item.id)
            .select('*')
            .single()
        : supabase
            .from('horario_laboral')
            .update(payload)
            .eq('dia_semana', item.dia_semana)
            .select('*')
            .single();

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    actualizados.push(normalizarHorario(data as Record<string, unknown>));
  }

  return actualizados;
}

// ==========================================
// CITAS
// ==========================================

export async function obtenerCitasPorFecha(fecha: string): Promise<Cita[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('citas')
    .select('*')
    .eq('fecha', fecha)
    .order('hora_inicio', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => normalizarCita(r as Record<string, unknown>));
}

export async function obtenerCitasRango(
  fechaInicio: string,
  fechaFin: string
): Promise<Cita[]> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('citas')
    .select('*')
    .gte('fecha', fechaInicio)
    .lte('fecha', fechaFin)
    .order('fecha', { ascending: true })
    .order('hora_inicio', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => normalizarCita(r as Record<string, unknown>));
}

export async function verificarCitasCruzadas(
  fecha: string,
  horaInicio: string,
  horaFin: string,
  excluirId?: string
): Promise<CitaCruce[]> {
  const variantes: Record<string, unknown>[] = [
    {
      p_fecha: fecha,
      p_hora_inicio: horaInicio,
      p_hora_fin: horaFin,
      p_excluir_id: excluirId ?? null,
    },
    {
      fecha,
      hora_inicio: horaInicio,
      hora_fin: horaFin,
      excluir_id: excluirId ?? null,
    },
    {
      p_fecha: fecha,
      p_hora_inicio: horaInicio,
      p_hora_fin: horaFin,
      p_id: excluirId ?? null,
    },
  ];

  const data = await rpcConFallback<Record<string, unknown>[]>(
    'citas_cruzadas',
    variantes
  );

  return (data ?? []).map((r) => ({
    id: String(r.id ?? ''),
    titulo: String(r.titulo ?? ''),
    fecha: r.fecha ? String(r.fecha).slice(0, 10) : fecha,
    hora_inicio: String(r.hora_inicio ?? ''),
    hora_fin: String(r.hora_fin ?? ''),
    estado: r.estado ? (r.estado as CitaEstado) : undefined,
  }));
}

export async function crearCita(input: CitaInput): Promise<Cita> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('citas')
    .insert({
      titulo: input.titulo.trim(),
      fecha: input.fecha,
      hora_inicio: input.hora_inicio,
      hora_fin: input.hora_fin,
      lugar: input.lugar?.trim() || null,
      con_quien: input.con_quien?.trim() || null,
      descripcion: input.descripcion?.trim() || null,
      recordatorio_minutos: input.recordatorio_minutos,
      estado: input.estado ?? 'programada',
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return normalizarCita(data as Record<string, unknown>);
}

export async function actualizarCita(
  id: string,
  input: Partial<CitaInput>
): Promise<Cita> {
  const supabase = getSupabase();
  const payload: Record<string, unknown> = {};
  if (input.titulo !== undefined) payload.titulo = input.titulo.trim();
  if (input.fecha !== undefined) payload.fecha = input.fecha;
  if (input.hora_inicio !== undefined) payload.hora_inicio = input.hora_inicio;
  if (input.hora_fin !== undefined) payload.hora_fin = input.hora_fin;
  if (input.lugar !== undefined) payload.lugar = input.lugar?.trim() || null;
  if (input.con_quien !== undefined)
    payload.con_quien = input.con_quien?.trim() || null;
  if (input.descripcion !== undefined)
    payload.descripcion = input.descripcion?.trim() || null;
  if (input.recordatorio_minutos !== undefined)
    payload.recordatorio_minutos = input.recordatorio_minutos;
  if (input.estado !== undefined) payload.estado = input.estado;

  const { data, error } = await supabase
    .from('citas')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return normalizarCita(data as Record<string, unknown>);
}

export async function eliminarCita(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('citas').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

// ==========================================
// TAREAS
// ==========================================

export async function obtenerTareasDelDia(
  fecha: string,
  incluirAtrasadas: boolean
): Promise<{
  atrasadas: Tarea[];
  delDia: Tarea[];
}> {
  const supabase = getSupabase();

  const { data: delDiaData, error: delDiaError } = await supabase
    .from('tareas')
    .select('*')
    .eq('fecha', fecha)
    .order('created_at', { ascending: true });

  if (delDiaError) throw new Error(delDiaError.message);

  let atrasadas: Tarea[] = [];
  if (incluirAtrasadas) {
    const { data: atrasadasData, error: atrasadasError } = await supabase
      .from('tareas')
      .select('*')
      .lt('fecha', fecha)
      .eq('realizada', false)
      .order('fecha', { ascending: true });

    if (atrasadasError) throw new Error(atrasadasError.message);
    atrasadas = (atrasadasData ?? []).map((r) =>
      normalizarTarea(r as Record<string, unknown>)
    );
  }

  return {
    atrasadas,
    delDia: (delDiaData ?? []).map((r) =>
      normalizarTarea(r as Record<string, unknown>)
    ),
  };
}

export async function obtenerTodasLasTareasParaVistaTareas(): Promise<{
  pendientes: Tarea[];
  realizadasRecientes: Tarea[];
}> {
  const supabase = getSupabase();
  const hoy = hoyBogotaStr();
  const hace7Dias = restarDiasStr(hoy, 7);

  const [pendientesRes, realizadasRes] = await Promise.all([
    supabase
      .from('tareas')
      .select('*')
      .eq('realizada', false)
      .order('fecha', { ascending: true })
      .order('created_at', { ascending: true }),
    supabase
      .from('tareas')
      .select('*')
      .eq('realizada', true)
      .gte('fecha', restarDiasStr(hoy, 30))
      .order('fecha', { ascending: false }),
  ]);

  if (pendientesRes.error) throw new Error(pendientesRes.error.message);
  if (realizadasRes.error) throw new Error(realizadasRes.error.message);

  const realizadasTodas = (realizadasRes.data ?? []).map((r) =>
    normalizarTarea(r as Record<string, unknown>)
  );

  // Filtrar realizadas en los últimos 7 días usando fecha_realizacion si existe, o fecha
  const realizadasRecientes = realizadasTodas.filter((t) => {
    const fechaRef = t.fecha_realizacion
      ? t.fecha_realizacion.slice(0, 10)
      : t.fecha;
    return fechaRef >= hace7Dias;
  });

  return {
    pendientes: (pendientesRes.data ?? []).map((r) =>
      normalizarTarea(r as Record<string, unknown>)
    ),
    realizadasRecientes,
  };
}

export async function crearTarea(input: TareaInput): Promise<Tarea> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('tareas')
    .insert({
      titulo: input.titulo.trim(),
      fecha: input.fecha,
      prioridad: input.prioridad ?? 'media',
      hora_recordatorio: input.hora_recordatorio || null,
      descripcion: input.descripcion?.trim() || null,
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return normalizarTarea(data as Record<string, unknown>);
}

export async function actualizarTarea(
  id: string,
  input: Partial<TareaInput>
): Promise<Tarea> {
  const supabase = getSupabase();
  const payload: Record<string, unknown> = {};
  if (input.titulo !== undefined) payload.titulo = input.titulo.trim();
  if (input.fecha !== undefined) payload.fecha = input.fecha;
  if (input.prioridad !== undefined) payload.prioridad = input.prioridad;
  if (input.hora_recordatorio !== undefined)
    payload.hora_recordatorio = input.hora_recordatorio || null;
  if (input.descripcion !== undefined)
    payload.descripcion = input.descripcion?.trim() || null;

  const { data, error } = await supabase
    .from('tareas')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return normalizarTarea(data as Record<string, unknown>);
}

export async function marcarTareaRealizada(
  id: string,
  realizada: boolean
): Promise<Tarea> {
  const supabase = getSupabase();
  const { data, error } = await supabase
    .from('tareas')
    .update({ realizada })
    .eq('id', id)
    .select('*')
    .single();

  if (error) throw new Error(error.message);
  return normalizarTarea(data as Record<string, unknown>);
}

export async function eliminarTarea(id: string): Promise<void> {
  const supabase = getSupabase();
  const { error } = await supabase.from('tareas').delete().eq('id', id);
  if (error) throw new Error(error.message);
}

export async function pasarTareaAManana(tareaId: string): Promise<void> {
  await rpcConFallback<unknown>('pasar_a_manana', [
    { p_tarea_id: tareaId },
    { tarea_id: tareaId },
    { p_id: tareaId },
    { id: tareaId },
  ]);
}

export async function pasarPendientesAManana(fecha: string): Promise<number> {
  const res = await rpcConFallback<unknown>('pasar_pendientes_a_manana', [
    { p_fecha: fecha },
    { fecha },
  ]);
  return typeof res === 'number' ? res : 0;
}

export async function obtenerResumenSemana(
  fechaInicio: string,
  fechaFin: string
): Promise<ResumenDiaSemana[]> {
  const data = await rpcConFallback<Record<string, unknown>[]>(
    'resumen_semana',
    [
      { p_fecha_inicio: fechaInicio, p_fecha_fin: fechaFin },
      { fecha_inicio: fechaInicio, fecha_fin: fechaFin },
      { p_fecha: fechaInicio },
      { fecha: fechaInicio },
    ]
  );

  return (data ?? []).map((r) => ({
    fecha: String(r.fecha ?? r.dia ?? '').slice(0, 10),
    realizadas: Number(r.realizadas ?? r.tareas_realizadas ?? 0),
    total: Number(r.total ?? r.tareas_total ?? 0),
  }));
}
