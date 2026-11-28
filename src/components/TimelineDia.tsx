import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Check, MapPin } from 'lucide-react';
import {
  calcularLayoutCitas,
  esCitaPasadaSinCompletar,
  estaFueraDeHorarioLaboral,
  formatearHora12,
  horaAMinutos,
  obtenerAhoraBogota,
} from '../lib/dateUtils';
import type { Cita, HorarioLaboral } from '../types/agenda';

const INICIO_TIMELINE_MIN = 6 * 60; // 6:00 a. m.
const FIN_TIMELINE_MIN = 22 * 60; // 10:00 p. m.
const PIXELES_POR_MINUTO = 1; // 60px por hora -> 30px por franja de 30 min

interface TimelineDiaProps {
  fecha: string;
  citas: Cita[];
  horario?: HorarioLaboral;
  verCanceladas: boolean;
  onClickSlot: (horaInicio: string) => void;
  onClickCita: (cita: Cita) => void;
  onMarcarCompletada: (cita: Cita) => void;
}

export function TimelineDia({
  fecha,
  citas,
  horario,
  verCanceladas,
  onClickSlot,
  onClickCita,
  onMarcarCompletada,
}: TimelineDiaProps) {
  const [ahoraBogota, setAhoraBogota] = useState(obtenerAhoraBogota);

  useEffect(() => {
    const id = window.setInterval(() => {
      setAhoraBogota(obtenerAhoraBogota());
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const citasVisibles = useMemo(() => {
    return citas.filter((c) => verCanceladas || c.estado !== 'cancelada');
  }, [citas, verCanceladas]);

  const citasEnRango = useMemo(() => {
    return citasVisibles.filter((c) => {
      const ini = horaAMinutos(c.hora_inicio);
      const fin = horaAMinutos(c.hora_fin);
      return fin > INICIO_TIMELINE_MIN && ini < FIN_TIMELINE_MIN;
    });
  }, [citasVisibles]);

  const citasFueraDeRango = useMemo(() => {
    return citasVisibles.filter((c) => {
      const ini = horaAMinutos(c.hora_inicio);
      const fin = horaAMinutos(c.hora_fin);
      return fin <= INICIO_TIMELINE_MIN || ini >= FIN_TIMELINE_MIN;
    });
  }, [citasVisibles]);

  const layoutCitas = useMemo(
    () => calcularLayoutCitas(citasEnRango),
    [citasEnRango]
  );

  const franjas = useMemo(() => {
    const lista: { minutos: number; horaStr: string; esHoraEnPunto: boolean }[] = [];
    for (let m = INICIO_TIMELINE_MIN; m < FIN_TIMELINE_MIN; m += 30) {
      const h = Math.floor(m / 60);
      const min = m % 60;
      lista.push({
        minutos: m,
        horaStr: `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`,
        esHoraEnPunto: min === 0,
      });
    }
    return lista;
  }, []);

  const alturaTotal = (FIN_TIMELINE_MIN - INICIO_TIMELINE_MIN) * PIXELES_POR_MINUTO;

  const esHoy = fecha === ahoraBogota.fechaStr;
  const mostrarLineaAhora =
    esHoy &&
    ahoraBogota.minutosDelDia >= INICIO_TIMELINE_MIN &&
    ahoraBogota.minutosDelDia <= FIN_TIMELINE_MIN;

  const esDiaLaborable = horario ? horario.laborable : true;
  const labInicioMin = horario ? horaAMinutos(horario.hora_inicio) : 8 * 60;
  const labFinMin = horario ? horaAMinutos(horario.hora_fin) : 17 * 60;

  const clampedLabInicio = Math.max(
    INICIO_TIMELINE_MIN,
    Math.min(FIN_TIMELINE_MIN, labInicioMin)
  );
  const clampedLabFin = Math.max(
    INICIO_TIMELINE_MIN,
    Math.min(FIN_TIMELINE_MIN, labFinMin)
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Línea de tiempo del día
          </h2>
          <p className="text-xs text-slate-500">
            {horario
              ? horario.laborable
                ? `Horario laboral: ${formatearHora12(horario.hora_inicio)} – ${formatearHora12(horario.hora_fin)}`
                : 'Día no laborable'
              : 'Haz clic en una franja vacía para agendar una cita'}
          </p>
        </div>
        {!esDiaLaborable && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1">
            <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
            Día no laborable
          </span>
        )}
      </div>

      {citasFueraDeRango.length > 0 && (
        <div className="border-b border-slate-200 bg-slate-50 px-4 py-2 space-y-1">
          <p className="text-xs font-medium text-slate-500">
            Fuera de la franja 6:00 a. m. – 10:00 p. m.:
          </p>
          <div className="flex flex-wrap gap-2">
            {citasFueraDeRango.map((c) => {
              const fueraHorario = estaFueraDeHorarioLaboral(c, horario);
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onClickCita(c)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700 hover:border-blue-300"
                >
                  {fueraHorario && (
                    <AlertTriangle
                      className="h-3.5 w-3.5 text-amber-600 shrink-0"
                      aria-label="Fuera del horario laboral"
                    />
                  )}
                  <span className="font-medium">{c.titulo}</span>
                  <span className="tabular-nums text-slate-500">
                    {formatearHora12(c.hora_inicio)} – {formatearHora12(c.hora_fin)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="relative flex select-none overflow-x-hidden">
        {/* Columna de horas */}
        <div
          className="w-20 sm:w-24 shrink-0 border-r border-slate-200 bg-white relative"
          style={{ height: `${alturaTotal}px` }}
        >
          {franjas
            .filter((f) => f.esHoraEnPunto)
            .map((f) => {
              const top = (f.minutos - INICIO_TIMELINE_MIN) * PIXELES_POR_MINUTO;
              return (
                <div
                  key={f.minutos}
                  className="absolute right-2.5 text-[11px] font-mono tabular-nums text-slate-500 -translate-y-1/2"
                  style={{ top: `${Math.max(8, top)}px` }}
                >
                  {formatearHora12(f.horaStr)}
                </div>
              );
            })}
        </div>

        {/* Área principal de franjas y citas */}
        <div
          className="relative flex-1 bg-slate-100/90"
          style={{ height: `${alturaTotal}px` }}
        >
          {/* Franja sombreada del horario laboral */}
          {esDiaLaborable && clampedLabFin > clampedLabInicio && (
            <div
              className="pointer-events-none absolute inset-x-0 bg-blue-50/55 border-y border-blue-200/70"
              style={{
                top: `${(clampedLabInicio - INICIO_TIMELINE_MIN) * PIXELES_POR_MINUTO}px`,
                height: `${(clampedLabFin - clampedLabInicio) * PIXELES_POR_MINUTO}px`,
              }}
            />
          )}

          {/* Celdas interactivas de 30 minutos */}
          {franjas.map((f) => {
            const top = (f.minutos - INICIO_TIMELINE_MIN) * PIXELES_POR_MINUTO;
            return (
              <button
                key={f.minutos}
                type="button"
                onClick={() => onClickSlot(f.horaStr)}
                aria-label={`Crear cita a las ${formatearHora12(f.horaStr)}`}
                className={`absolute inset-x-0 text-left transition-colors hover:bg-blue-500/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-600 ${
                  f.esHoraEnPunto
                    ? 'border-t border-slate-200/90'
                    : 'border-t border-dashed border-slate-200/60'
                }`}
                style={{
                  top: `${top}px`,
                  height: `${30 * PIXELES_POR_MINUTO}px`,
                }}
              />
            );
          })}

          {/* Línea roja de la hora actual (solo en hoy) */}
          {mostrarLineaAhora && (
            <div
              className="pointer-events-none absolute inset-x-0 z-20 flex items-center"
              style={{
                top: `${(ahoraBogota.minutosDelDia - INICIO_TIMELINE_MIN) * PIXELES_POR_MINUTO}px`,
              }}
            >
              <span className="h-2.5 w-2.5 -ml-1.5 rounded-full bg-red-600 ring-2 ring-white" />
              <div className="h-[2px] flex-1 bg-red-600" />
            </div>
          )}

          {/* Bloques de citas */}
          {layoutCitas.map(({ cita, colIndex, totalCols, inicioMin, finMin }) => {
            const clampedIni = Math.max(INICIO_TIMELINE_MIN, inicioMin);
            const clampedFin = Math.min(FIN_TIMELINE_MIN, finMin);
            const top = (clampedIni - INICIO_TIMELINE_MIN) * PIXELES_POR_MINUTO;
            const height = Math.max(
              30,
              (clampedFin - clampedIni) * PIXELES_POR_MINUTO
            );

            const fueraHorario = estaFueraDeHorarioLaboral(cita, horario);
            const pasadaPendiente = esCitaPasadaSinCompletar(cita);
            const esCancelada = cita.estado === 'cancelada';
            const esCompletada = cita.estado === 'completada';

            const widthPct = 100 / totalCols;
            const leftPct = colIndex * widthPct;

            let estilosBloque =
              'bg-blue-600 text-white border-blue-700 hover:bg-blue-700';
            if (esCancelada) {
              estilosBloque =
                'bg-slate-200/80 text-slate-500 border-slate-300 line-through';
            } else if (esCompletada) {
              estilosBloque =
                'bg-emerald-50 text-emerald-950 border-emerald-300 hover:bg-emerald-100';
            } else if (pasadaPendiente) {
              estilosBloque =
                'bg-slate-100/95 text-slate-600 border-slate-300 opacity-75 hover:opacity-100';
            }

            return (
              <div
                key={cita.id}
                role="button"
                tabIndex={0}
                onClick={() => onClickCita(cita)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onClickCita(cita);
                  }
                }}
                style={{
                  top: `${top + 1}px`,
                  height: `${height - 2}px`,
                  left: `calc(${leftPct}% + 4px)`,
                  width: `calc(${widthPct}% - 8px)`,
                }}
                className={`absolute z-10 cursor-pointer overflow-hidden rounded-lg border px-2.5 py-1.5 text-left shadow-xs transition-all ${estilosBloque}`}
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {fueraHorario && (
                        <span
                          title="Fuera del horario laboral"
                          className={`inline-flex shrink-0 items-center ${
                            esCompletada || pasadaPendiente || esCancelada
                              ? 'text-amber-600'
                              : 'text-amber-200'
                          }`}
                        >
                          <AlertTriangle className="h-3.5 w-3.5" />
                        </span>
                      )}
                      <span className="truncate text-xs font-semibold leading-tight">
                        {cita.titulo}
                      </span>
                    </div>

                    <div
                      className={`mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] tabular-nums leading-tight ${
                        esCompletada
                          ? 'text-emerald-800'
                          : pasadaPendiente || esCancelada
                            ? 'text-slate-500'
                            : 'text-blue-100'
                      }`}
                    >
                      <span>
                        {formatearHora12(cita.hora_inicio)} –{' '}
                        {formatearHora12(cita.hora_fin)}
                      </span>
                      {cita.lugar && height >= 46 && (
                        <span className="inline-flex items-center gap-0.5 truncate">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{cita.lugar}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {pasadaPendiente && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarcarCompletada(cita);
                      }}
                      className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
                    >
                      <Check className="h-3 w-3" />
                      <span className="hidden sm:inline">Marcar completada</span>
                      <span className="sm:hidden">Completar</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
