import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Plus,
} from 'lucide-react';
import { CitaModal } from '../components/CitaModal';
import {
  EstadoCargando,
  EstadoError,
} from '../components/EstadoVista';
import { useToast } from '../components/ToastProvider';
import {
  calcularLayoutCitas,
  estaFueraDeHorarioLaboral,
  formatearDiaSemanaCorto,
  formatearDuracionHoras,
  formatearFechaCompleta,
  formatearFechaCorta,
  formatearHora12,
  formatearRangoSemana,
  horaAMinutos,
  hoyBogotaStr,
  obtenerDiasSemana,
  obtenerHorarioParaFecha,
} from '../lib/dateUtils';
import { supabaseConfigurado } from '../lib/supabase';
import {
  obtenerCitasRango,
  obtenerHorarioLaboral,
  obtenerResumenSemana,
} from '../services/agendaService';
import type {
  Cita,
  HorarioLaboral,
  ResumenDiaSemana,
} from '../types/agenda';

const INICIO_SEMANA_MIN = 6 * 60;
const FIN_SEMANA_MIN = 22 * 60;
const PX_POR_MIN_SEMANA = 0.7; // 42px por hora -> compacto en 7 columnas

export function VistaSemanal() {
  const navigate = useNavigate();
  const { mostrarToast } = useToast();
  const hoy = hoyBogotaStr();

  const [offsetSemanas, setOffsetSemanas] = useState(0);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [horarios, setHorarios] = useState<HorarioLaboral[]>([]);
  const [resumenTareas, setResumenTareas] = useState<ResumenDiaSemana[]>([]);
  const [verCanceladas, setVerCanceladas] = useState(false);

  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [citaModalAbierto, setCitaModalAbierto] = useState(false);
  const [citaEditar, setCitaEditar] = useState<Cita | null>(null);
  const [fechaCitaNueva, setFechaCitaNueva] = useState(hoy);

  const diasSemana = useMemo(
    () => obtenerDiasSemana(hoy, offsetSemanas),
    [hoy, offsetSemanas]
  );

  const cargarSemana = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    if (!supabaseConfigurado) {
      setErrorCarga(
        'Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en las variables de entorno.'
      );
      setCargando(false);
      return;
    }

    const inicio = diasSemana[0];
    const fin = diasSemana[6];

    try {
      const [citasRes, horariosRes, resumenRes] = await Promise.all([
        obtenerCitasRango(inicio, fin),
        obtenerHorarioLaboral(),
        obtenerResumenSemana(inicio, fin).catch((err) => {
          mostrarToast(
            err instanceof Error
              ? err.message
              : 'No se pudo cargar el resumen de tareas.',
            'error'
          );
          return [] as ResumenDiaSemana[];
        }),
      ]);
      setCitas(citasRes);
      setHorarios(horariosRes);
      setResumenTareas(resumenRes);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al cargar la vista semanal.';
      setErrorCarga(msg);
    } finally {
      setCargando(false);
    }
  }, [diasSemana, mostrarToast]);

  useEffect(() => {
    cargarSemana();
  }, [cargarSemana]);

  const abrirDia = (fechaStr: string) => {
    if (fechaStr === hoy) {
      navigate('/');
    } else {
      navigate(`/dia/${fechaStr}`);
    }
  };

  const citasVisibles = useMemo(
    () => citas.filter((c) => verCanceladas || c.estado !== 'cancelada'),
    [citas, verCanceladas]
  );

  const horasMarcadores = useMemo(() => {
    const res: { min: number; label: string }[] = [];
    for (let h = 6; h < 22; h += 2) {
      res.push({
        min: h * 60,
        label: formatearHora12(`${String(h).padStart(2, '0')}:00`),
      });
    }
    return res;
  }, []);

  const alturaTotalSemana =
    (FIN_SEMANA_MIN - INICIO_SEMANA_MIN) * PX_POR_MIN_SEMANA;

  const obtenerStatsDia = (fechaStr: string) => {
    const citasDia = citasVisibles.filter((c) => c.fecha === fechaStr);
    const citasActivas = citasDia.filter((c) => c.estado !== 'cancelada');
    const minutosCitas = citasActivas.reduce((acc, c) => {
      const dur = Math.max(
        0,
        horaAMinutos(c.hora_fin) - horaAMinutos(c.hora_inicio)
      );
      return acc + dur;
    }, 0);
    const resumen = resumenTareas.find((r) => r.fecha === fechaStr);

    return {
      citasDia,
      numCitas: citasActivas.length,
      horasTexto: formatearDuracionHoras(minutosCitas),
      realizadas: resumen?.realizadas ?? 0,
      totalTareas: resumen?.total ?? 0,
    };
  };

  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
            Vista semanal
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Semana del {formatearRangoSemana(diasSemana)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={verCanceladas}
              onChange={(e) => setVerCanceladas(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span>Ver canceladas</span>
          </label>

          <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setOffsetSemanas((o) => o - 1)}
              className="p-2 text-slate-600 hover:bg-slate-50 rounded-l-lg"
              aria-label="Semana anterior"
              title="Semana anterior"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setOffsetSemanas(0)}
              className={`px-3 py-1.5 text-xs font-medium border-x border-slate-200 whitespace-nowrap ${
                offsetSemanas === 0
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              Esta semana
            </button>
            <button
              type="button"
              onClick={() => setOffsetSemanas((o) => o + 1)}
              className="p-2 text-slate-600 hover:bg-slate-50 rounded-r-lg"
              aria-label="Semana siguiente"
              title="Semana siguiente"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setCitaEditar(null);
              setFechaCitaNueva(hoy);
              setCitaModalAbierto(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Cita
          </button>
        </div>
      </header>

      {cargando ? (
        <EstadoCargando />
      ) : errorCarga ? (
        <EstadoError mensaje={errorCarga} onReintentar={cargarSemana} />
      ) : (
        <>
          {/* Escritorio (>= 1024px): 7 columnas con línea de tiempo compartida */}
          <div className="hidden lg:block rounded-xl border border-slate-200 bg-white overflow-hidden">
            {/* Encabezados de los 7 días */}
            <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))] border-b border-slate-200 bg-slate-50">
              <div className="p-2 text-[11px] font-medium text-slate-400 flex items-end justify-end pr-2">
                Hora
              </div>
              {diasSemana.map((fechaStr) => {
                const { diaNombre, fechaCorta } =
                  formatearDiaSemanaCorto(fechaStr);
                const stats = obtenerStatsDia(fechaStr);
                const esHoy = fechaStr === hoy;

                return (
                  <button
                    key={fechaStr}
                    type="button"
                    onClick={() => abrirDia(fechaStr)}
                    className={`border-l border-slate-200 p-2.5 text-left transition-colors hover:bg-blue-50/50 ${
                      esHoy ? 'bg-blue-50/40' : ''
                    }`}
                  >
                    <div className="flex items-baseline justify-between gap-1">
                      <span
                        className={`text-xs font-semibold ${
                          esHoy ? 'text-blue-700' : 'text-slate-900'
                        }`}
                      >
                        {diaNombre}
                      </span>
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          esHoy ? 'font-semibold text-blue-700' : 'text-slate-500'
                        }`}
                      >
                        {fechaCorta}
                      </span>
                    </div>
                    <div className="mt-1.5 space-y-0.5 text-[11px] text-slate-600 tabular-nums">
                      <div className="truncate">
                        {stats.numCitas} {stats.numCitas === 1 ? 'cita' : 'citas'} ·{' '}
                        {stats.horasTexto}
                      </div>
                      <div className="text-slate-500">
                        Tareas: {stats.realizadas} / {stats.totalTareas}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Cuerpo compartido de línea de tiempo */}
            <div className="grid grid-cols-[68px_repeat(7,minmax(0,1fr))]">
              {/* Columna de horas */}
              <div
                className="relative bg-white border-r border-slate-200"
                style={{ height: `${alturaTotalSemana}px` }}
              >
                {horasMarcadores.map((m) => (
                  <div
                    key={m.min}
                    className="absolute right-2 text-[10px] font-mono tabular-nums text-slate-400 -translate-y-1/2"
                    style={{
                      top: `${Math.max(8, (m.min - INICIO_SEMANA_MIN) * PX_POR_MIN_SEMANA)}px`,
                    }}
                  >
                    {m.label}
                  </div>
                ))}
              </div>

              {/* 7 columnas por día */}
              {diasSemana.map((fechaStr) => {
                const horario = obtenerHorarioParaFecha(fechaStr, horarios);
                const esLaborable = horario ? horario.laborable : true;
                const labIni = horario
                  ? Math.max(
                      INICIO_SEMANA_MIN,
                      Math.min(FIN_SEMANA_MIN, horaAMinutos(horario.hora_inicio))
                    )
                  : 8 * 60;
                const labFin = horario
                  ? Math.max(
                      INICIO_SEMANA_MIN,
                      Math.min(FIN_SEMANA_MIN, horaAMinutos(horario.hora_fin))
                    )
                  : 17 * 60;

                const citasDia = citasVisibles.filter(
                  (c) =>
                    c.fecha === fechaStr &&
                    horaAMinutos(c.hora_fin) > INICIO_SEMANA_MIN &&
                    horaAMinutos(c.hora_inicio) < FIN_SEMANA_MIN
                );
                const layout = calcularLayoutCitas(citasDia);

                return (
                  <div
                    key={fechaStr}
                    onClick={() => abrirDia(fechaStr)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        abrirDia(fechaStr);
                      }
                    }}
                    aria-label={`Abrir vista diaria de ${formatearFechaCorta(fechaStr)}`}
                    className="relative border-l border-slate-200 bg-slate-100/80 cursor-pointer hover:bg-slate-100/50 transition-colors"
                    style={{ height: `${alturaTotalSemana}px` }}
                  >
                    {esLaborable && labFin > labIni && (
                      <div
                        className="pointer-events-none absolute inset-x-0 bg-blue-50/55 border-y border-blue-200/60"
                        style={{
                          top: `${(labIni - INICIO_SEMANA_MIN) * PX_POR_MIN_SEMANA}px`,
                          height: `${(labFin - labIni) * PX_POR_MIN_SEMANA}px`,
                        }}
                      />
                    )}

                    {/* Líneas guía cada 2 horas */}
                    {horasMarcadores.map((m) => (
                      <div
                        key={m.min}
                        className="pointer-events-none absolute inset-x-0 border-t border-slate-200/70"
                        style={{
                          top: `${(m.min - INICIO_SEMANA_MIN) * PX_POR_MIN_SEMANA}px`,
                        }}
                      />
                    ))}

                    {layout.map(
                      ({ cita, colIndex, totalCols, inicioMin, finMin }) => {
                        const cIni = Math.max(INICIO_SEMANA_MIN, inicioMin);
                        const cFin = Math.min(FIN_SEMANA_MIN, finMin);
                        const top = (cIni - INICIO_SEMANA_MIN) * PX_POR_MIN_SEMANA;
                        const height = Math.max(
                          22,
                          (cFin - cIni) * PX_POR_MIN_SEMANA
                        );
                        const fuera = estaFueraDeHorarioLaboral(cita, horario);
                        const widthPct = 100 / totalCols;
                        const leftPct = colIndex * widthPct;

                        return (
                          <button
                            key={cita.id}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setCitaEditar(cita);
                              setFechaCitaNueva(cita.fecha);
                              setCitaModalAbierto(true);
                            }}
                            style={{
                              top: `${top + 1}px`,
                              height: `${height - 2}px`,
                              left: `calc(${leftPct}% + 2px)`,
                              width: `calc(${widthPct}% - 4px)`,
                            }}
                            className={`absolute z-10 overflow-hidden rounded border px-1.5 py-0.5 text-left text-[11px] leading-tight transition-colors ${
                              cita.estado === 'cancelada'
                                ? 'bg-slate-200 text-slate-500 border-slate-300 line-through'
                                : cita.estado === 'completada'
                                  ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                                  : 'bg-blue-600 text-white border-blue-700 hover:bg-blue-700'
                            }`}
                          >
                            <div className="flex items-center gap-1">
                              {fuera && (
                                <AlertTriangle className="h-3 w-3 shrink-0 text-amber-300" />
                              )}
                              <span className="truncate font-semibold">
                                {cita.titulo}
                              </span>
                            </div>
                          </button>
                        );
                      }
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Móvil (< 1024px): lista por día de lunes a domingo */}
          <div className="lg:hidden space-y-3">
            {diasSemana.map((fechaStr) => {
              const stats = obtenerStatsDia(fechaStr);
              const horario = obtenerHorarioParaFecha(fechaStr, horarios);
              const esHoy = fechaStr === hoy;
              const tituloDia = formatearFechaCompleta(fechaStr);
              const tituloCap =
                tituloDia.charAt(0).toUpperCase() + tituloDia.slice(1);

              return (
                <div
                  key={fechaStr}
                  className={`rounded-xl border bg-white overflow-hidden ${
                    esHoy ? 'border-blue-300' : 'border-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => abrirDia(fechaStr)}
                    className={`w-full px-4 py-3 text-left flex items-center justify-between gap-2 border-b ${
                      esHoy
                        ? 'bg-blue-50/50 border-blue-100'
                        : 'bg-slate-50 border-slate-100'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">
                        {tituloCap}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                        {stats.numCitas} {stats.numCitas === 1 ? 'cita' : 'citas'} ·{' '}
                        {stats.horasTexto} · Tareas: {stats.realizadas} /{' '}
                        {stats.totalTareas}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-blue-600 shrink-0">
                      Ver día →
                    </span>
                  </button>

                  <div className="p-3 space-y-2">
                    {stats.citasDia.length === 0 ? (
                      <p className="text-xs text-slate-500 py-1">
                        {horario && !horario.laborable
                          ? 'Día no laborable · Sin citas'
                          : 'Sin citas programadas'}
                      </p>
                    ) : (
                      stats.citasDia.map((cita) => {
                        const fuera = estaFueraDeHorarioLaboral(cita, horario);
                        return (
                          <button
                            key={cita.id}
                            type="button"
                            onClick={() => {
                              setCitaEditar(cita);
                              setFechaCitaNueva(cita.fecha);
                              setCitaModalAbierto(true);
                            }}
                            className={`w-full flex items-start justify-between gap-2 rounded-lg border px-3 py-2 text-left ${
                              cita.estado === 'cancelada'
                                ? 'border-slate-200 bg-slate-50 text-slate-500 line-through'
                                : 'border-slate-200 bg-white hover:border-blue-300'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {fuera && (
                                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                                )}
                                <span className="text-sm font-medium text-slate-900 truncate">
                                  {cita.titulo}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                                <span className="inline-flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {formatearHora12(cita.hora_inicio)} –{' '}
                                  {formatearHora12(cita.hora_fin)}
                                </span>
                                {cita.lugar && (
                                  <span className="inline-flex items-center gap-1 truncate">
                                    <MapPin className="h-3 w-3" />
                                    {cita.lugar}
                                  </span>
                                )}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      <CitaModal
        abierto={citaModalAbierto}
        citaEditar={citaEditar}
        fechaInicial={fechaCitaNueva}
        horarios={horarios}
        onCerrar={() => setCitaModalAbierto(false)}
        onGuardado={cargarSemana}
      />
    </div>
  );
}
