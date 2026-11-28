import { useCallback, useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import {
  EstadoCargando,
  EstadoError,
  EstadoVacio,
} from '../components/EstadoVista';
import { useToast } from '../components/ToastProvider';
import {
  horaAMinutos,
  normalizarHoraInput,
  ordenarHorariosLunesADomingo,
} from '../lib/dateUtils';
import { supabaseConfigurado } from '../lib/supabase';
import {
  guardarHorarioLaboral,
  obtenerHorarioLaboral,
} from '../services/agendaService';
import type { HorarioLaboral } from '../types/agenda';

interface FilaHorario {
  horario: HorarioLaboral;
  nombreDia: string;
}

export function VistaHorario() {
  const { mostrarToast } = useToast();
  const [filas, setFilas] = useState<FilaHorario[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const cargarHorario = useCallback(async () => {
    setCargando(true);
    setErrorCarga(null);

    if (!supabaseConfigurado) {
      setErrorCarga(
        'Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en las variables de entorno.'
      );
      setCargando(false);
      return;
    }

    try {
      const data = await obtenerHorarioLaboral();
      const ordenados = ordenarHorariosLunesADomingo(data).map((item) => ({
        ...item,
        horario: {
          ...item.horario,
          hora_inicio: normalizarHoraInput(item.horario.hora_inicio) || '08:00',
          hora_fin: normalizarHoraInput(item.horario.hora_fin) || '17:00',
        },
      }));
      setFilas(ordenados);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo cargar el horario laboral.';
      setErrorCarga(msg);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarHorario();
  }, [cargarHorario]);

  const actualizarFila = (
    diaSemana: number,
    cambios: Partial<HorarioLaboral>
  ) => {
    setFilas((prev) =>
      prev.map((f) =>
        f.horario.dia_semana === diaSemana
          ? { ...f, horario: { ...f.horario, ...cambios } }
          : f
      )
    );
  };

  const manejarGuardar = async (e: React.FormEvent) => {
    e.preventDefault();

    for (const fila of filas) {
      if (fila.horario.laborable) {
        if (!fila.horario.hora_inicio || !fila.horario.hora_fin) {
          mostrarToast(
            `Completa las horas de inicio y fin para ${fila.nombreDia}.`,
            'error'
          );
          return;
        }
        if (
          horaAMinutos(fila.horario.hora_fin) <=
          horaAMinutos(fila.horario.hora_inicio)
        ) {
          mostrarToast(
            `En ${fila.nombreDia}, la hora de fin debe ser posterior a la hora de inicio.`,
            'error'
          );
          return;
        }
      }
    }

    setGuardando(true);
    try {
      await guardarHorarioLaboral(filas.map((f) => f.horario));
      mostrarToast('Horario laboral guardado correctamente.', 'success');
      await cargarHorario();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el horario laboral.';
      mostrarToast(msg, 'error');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <header className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5">
        <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
          Horario laboral
        </h1>
        <p className="mt-0.5 text-sm text-slate-500">
          Configura los días laborables y tu jornada para sombrear la línea de tiempo y detectar citas fuera de horario.
        </p>
      </header>

      {cargando ? (
        <EstadoCargando />
      ) : errorCarga ? (
        <EstadoError mensaje={errorCarga} onReintentar={cargarHorario} />
      ) : filas.length === 0 ? (
        <EstadoVacio
          titulo="Sin registros en horario_laboral"
          descripcion="La tabla horario_laboral no devolvió días configurados."
        />
      ) : (
        <form
          onSubmit={manejarGuardar}
          className="rounded-xl border border-slate-200 bg-white overflow-hidden"
        >
          <div className="divide-y divide-slate-200">
            {filas.map(({ horario, nombreDia }) => (
              <div
                key={horario.dia_semana}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 sm:px-5 py-3.5"
              >
                <div className="flex items-center justify-between sm:w-48 gap-4">
                  <span className="text-sm font-semibold text-slate-900">
                    {nombreDia}
                  </span>

                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={horario.laborable}
                      onChange={(e) =>
                        actualizarFila(horario.dia_semana, {
                          laborable: e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                    />
                    <span className="text-xs font-medium text-slate-600">
                      Laborable
                    </span>
                  </label>
                </div>

                <div className="flex items-center gap-2 sm:gap-3">
                  <div className="flex-1 sm:flex-none">
                    <label
                      htmlFor={`inicio-${horario.dia_semana}`}
                      className="sr-only"
                    >
                      Hora de inicio de {nombreDia}
                    </label>
                    <input
                      id={`inicio-${horario.dia_semana}`}
                      type="time"
                      disabled={!horario.laborable}
                      value={horario.hora_inicio}
                      onChange={(e) =>
                        actualizarFila(horario.dia_semana, {
                          hora_inicio: e.target.value,
                        })
                      }
                      className="w-full sm:w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums disabled:bg-slate-100 disabled:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                  <span className="text-xs text-slate-400">a</span>
                  <div className="flex-1 sm:flex-none">
                    <label
                      htmlFor={`fin-${horario.dia_semana}`}
                      className="sr-only"
                    >
                      Hora de fin de {nombreDia}
                    </label>
                    <input
                      id={`fin-${horario.dia_semana}`}
                      type="time"
                      disabled={!horario.laborable}
                      value={horario.hora_fin}
                      onChange={(e) =>
                        actualizarFila(horario.dia_semana, {
                          hora_fin: e.target.value,
                        })
                      }
                      className="w-full sm:w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900 tabular-nums disabled:bg-slate-100 disabled:text-slate-400 focus:border-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 bg-slate-50 px-4 sm:px-5 py-3.5 flex justify-end">
            <button
              type="submit"
              disabled={guardando}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              {guardando ? 'Guardando...' : 'Guardar horario'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
