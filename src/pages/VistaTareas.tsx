import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Search } from 'lucide-react';
import {
  EstadoCargando,
  EstadoError,
  EstadoVacio,
} from '../components/EstadoVista';
import { TareaItem } from '../components/TareaItem';
import { TareaModal } from '../components/TareaModal';
import { useToast } from '../components/ToastProvider';
import { hoyBogotaStr, mananaBogotaStr } from '../lib/dateUtils';
import { supabaseConfigurado } from '../lib/supabase';
import {
  marcarTareaRealizada,
  obtenerTodasLasTareasParaVistaTareas,
  pasarTareaAManana,
} from '../services/agendaService';
import {
  ORDEN_PRIORIDAD,
  type Prioridad,
  type Tarea,
} from '../types/agenda';

type FiltroPrioridad = 'todas' | Prioridad;

export function VistaTareas() {
  const { mostrarToast } = useToast();
  const hoy = hoyBogotaStr();
  const manana = mananaBogotaStr(hoy);

  const [pendientes, setPendientes] = useState<Tarea[]>([]);
  const [realizadasRecientes, setRealizadasRecientes] = useState<Tarea[]>([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const [filtroPrioridad, setFiltroPrioridad] =
    useState<FiltroPrioridad>('todas');
  const [busqueda, setBusqueda] = useState('');
  const [mostrarRealizadas, setMostrarRealizadas] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  const [modalAbierto, setModalAbierto] = useState(false);
  const [tareaEditar, setTareaEditar] = useState<Tarea | null>(null);

  const cargarTareas = useCallback(async () => {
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
      const res = await obtenerTodasLasTareasParaVistaTareas();
      setPendientes(res.pendientes);
      setRealizadasRecientes(res.realizadasRecientes);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error al cargar las tareas.';
      setErrorCarga(msg);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTareas();
  }, [cargarTareas]);

  const pendientesFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return pendientes
      .filter((t) => {
        if (filtroPrioridad !== 'todas' && t.prioridad !== filtroPrioridad) {
          return false;
        }
        if (q) {
          const coincideTitulo = t.titulo.toLowerCase().includes(q);
          const coincideDesc = (t.descripcion ?? '').toLowerCase().includes(q);
          return coincideTitulo || coincideDesc;
        }
        return true;
      })
      .sort(
        (a, b) =>
          a.fecha.localeCompare(b.fecha) ||
          ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad]
      );
  }, [pendientes, filtroPrioridad, busqueda]);

  const grupos = useMemo(() => {
    const atrasadas: Tarea[] = [];
    const deHoy: Tarea[] = [];
    const deManana: Tarea[] = [];
    const proximos: Tarea[] = [];

    for (const t of pendientesFiltradas) {
      if (t.fecha < hoy) atrasadas.push(t);
      else if (t.fecha === hoy) deHoy.push(t);
      else if (t.fecha === manana) deManana.push(t);
      else proximos.push(t);
    }

    return [
      {
        clave: 'atrasadas',
        titulo: 'Atrasadas',
        tareas: atrasadas,
        esAtrasadas: true,
        mostrarFecha: true,
      },
      {
        clave: 'hoy',
        titulo: 'Hoy',
        tareas: deHoy,
        esAtrasadas: false,
        mostrarFecha: false,
      },
      {
        clave: 'manana',
        titulo: 'Mañana',
        tareas: deManana,
        esAtrasadas: false,
        mostrarFecha: false,
      },
      {
        clave: 'proximos',
        titulo: 'Próximos días',
        tareas: proximos,
        esAtrasadas: false,
        mostrarFecha: true,
      },
    ].filter((g) => g.tareas.length > 0);
  }, [pendientesFiltradas, hoy, manana]);

  const realizadasFiltradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return realizadasRecientes.filter((t) => {
      if (filtroPrioridad !== 'todas' && t.prioridad !== filtroPrioridad) {
        return false;
      }
      if (q) {
        return (
          t.titulo.toLowerCase().includes(q) ||
          (t.descripcion ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [realizadasRecientes, filtroPrioridad, busqueda]);

  const manejarToggle = async (tarea: Tarea) => {
    setProcesandoId(tarea.id);
    try {
      await marcarTareaRealizada(tarea.id, !tarea.realizada);
      mostrarToast(
        !tarea.realizada
          ? 'Tarea marcada como realizada.'
          : 'Tarea devuelta a pendientes.',
        'success'
      );
      await cargarTareas();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo actualizar la tarea.';
      mostrarToast(msg, 'error');
    } finally {
      setProcesandoId(null);
    }
  };

  const manejarPasarAManana = async (tarea: Tarea) => {
    setProcesandoId(tarea.id);
    try {
      await pasarTareaAManana(tarea.id);
      mostrarToast('Tarea movida al día siguiente.', 'success');
      await cargarTareas();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudo pasar la tarea a mañana.';
      mostrarToast(msg, 'error');
    } finally {
      setProcesandoId(null);
    }
  };

  return (
    <div className="space-y-5">
      <header className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Tareas
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              Todas tus tareas pendientes organizadas por fecha y prioridad
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setTareaEditar(null);
              setModalAbierto(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Nueva tarea
          </button>
        </div>

        {/* Filtros de búsqueda y prioridad */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-2 border-t border-slate-100">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar tareas por título o descripción..."
              aria-label="Buscar tareas"
              className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar por prioridad"
            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1 self-start sm:self-auto"
          >
            {(
              [
                { valor: 'todas', etiqueta: 'Todas' },
                { valor: 'alta', etiqueta: 'Alta' },
                { valor: 'media', etiqueta: 'Media' },
                { valor: 'baja', etiqueta: 'Baja' },
              ] as { valor: FiltroPrioridad; etiqueta: string }[]
            ).map((op) => (
              <button
                key={op.valor}
                type="button"
                onClick={() => setFiltroPrioridad(op.valor)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filtroPrioridad === op.valor
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {op.etiqueta}
              </button>
            ))}
          </div>
        </div>
      </header>

      {cargando ? (
        <EstadoCargando />
      ) : errorCarga ? (
        <EstadoError mensaje={errorCarga} onReintentar={cargarTareas} />
      ) : (
        <div className="space-y-5">
          {grupos.length === 0 ? (
            <EstadoVacio
              titulo="No hay tareas pendientes"
              descripcion={
                busqueda || filtroPrioridad !== 'todas'
                  ? 'Prueba limpiar los filtros o el texto de búsqueda.'
                  : 'Crea una nueva tarea para comenzar a organizar tus pendientes.'
              }
              accionTexto={
                !busqueda && filtroPrioridad === 'todas'
                  ? '+ Nueva tarea'
                  : undefined
              }
              onAccion={() => {
                setTareaEditar(null);
                setModalAbierto(true);
              }}
            />
          ) : (
            <div className="space-y-4">
              {grupos.map((grupo) => (
                <section
                  key={grupo.clave}
                  className={`rounded-xl border bg-white p-4 space-y-2.5 ${
                    grupo.esAtrasadas ? 'border-red-200' : 'border-slate-200'
                  }`}
                >
                  <h2
                    className={`text-sm font-semibold ${
                      grupo.esAtrasadas ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {grupo.titulo} ({grupo.tareas.length})
                  </h2>
                  <div className="space-y-2">
                    {grupo.tareas.map((t) => (
                      <TareaItem
                        key={t.id}
                        tarea={t}
                        atrasada={grupo.esAtrasadas}
                        mostrarFecha={grupo.mostrarFecha}
                        deshabilitada={procesandoId === t.id}
                        onToggleRealizada={manejarToggle}
                        onPasarAManana={manejarPasarAManana}
                        onEditar={(tarea) => {
                          setTareaEditar(tarea);
                          setModalAbierto(true);
                        }}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          )}

          {/* Sección plegable: Realizadas en los últimos 7 días */}
          <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => setMostrarRealizadas((v) => !v)}
              aria-expanded={mostrarRealizadas}
              className="w-full flex items-center justify-between px-4 py-3.5 text-left hover:bg-slate-50 transition-colors"
            >
              <span className="text-sm font-semibold text-slate-900">
                Realizadas en los últimos 7 días ({realizadasFiltradas.length})
              </span>
              {mostrarRealizadas ? (
                <ChevronDown className="h-4 w-4 text-slate-500" />
              ) : (
                <ChevronRight className="h-4 w-4 text-slate-500" />
              )}
            </button>

            {mostrarRealizadas && (
              <div className="border-t border-slate-200 p-4 space-y-2">
                {realizadasFiltradas.length === 0 ? (
                  <p className="text-xs text-slate-500 py-2">
                    No hay tareas realizadas en los últimos 7 días.
                  </p>
                ) : (
                  realizadasFiltradas.map((t) => (
                    <TareaItem
                      key={t.id}
                      tarea={t}
                      mostrarFecha
                      deshabilitada={procesandoId === t.id}
                      onToggleRealizada={manejarToggle}
                      onEditar={(tarea) => {
                        setTareaEditar(tarea);
                        setModalAbierto(true);
                      }}
                    />
                  ))
                )}
              </div>
            )}
          </section>
        </div>
      )}

      <TareaModal
        abierto={modalAbierto}
        tareaEditar={tareaEditar}
        fechaInicial={hoy}
        onCerrar={() => setModalAbierto(false)}
        onGuardado={cargarTareas}
      />
    </div>
  );
}
