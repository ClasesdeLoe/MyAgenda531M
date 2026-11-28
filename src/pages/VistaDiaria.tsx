import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
} from 'lucide-react';
import { CitaModal } from '../components/CitaModal';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  EstadoCargando,
  EstadoError,
  EstadoVacio,
} from '../components/EstadoVista';
import { TareaItem } from '../components/TareaItem';
import { TareaModal } from '../components/TareaModal';
import { TimelineDia } from '../components/TimelineDia';
import { useToast } from '../components/ToastProvider';
import {
  formatearFechaCompleta,
  formatearFechaCorta,
  hoyBogotaStr,
  obtenerHorarioParaFecha,
  restarDiasStr,
  sumarDiasStr,
} from '../lib/dateUtils';
import { supabaseConfigurado } from '../lib/supabase';
import {
  actualizarCita,
  marcarTareaRealizada,
  obtenerCitasPorFecha,
  obtenerHorarioLaboral,
  obtenerTareasDelDia,
  pasarPendientesAManana,
  pasarTareaAManana,
} from '../services/agendaService';
import {
  ORDEN_PRIORIDAD,
  type Cita,
  type HorarioLaboral,
  type Tarea,
} from '../types/agenda';

export function VistaDiaria() {
  const { fecha: fechaParam } = useParams<{ fecha?: string }>();
  const navigate = useNavigate();
  const { mostrarToast } = useToast();

  const hoy = hoyBogotaStr();
  const fechaActual =
    fechaParam && /^\d{4}-\d{2}-\d{2}$/.test(fechaParam) ? fechaParam : hoy;
  const esHoy = fechaActual === hoy;

  const [citas, setCitas] = useState<Cita[]>([]);
  const [atrasadas, setAtrasadas] = useState<Tarea[]>([]);
  const [tareasDia, setTareasDia] = useState<Tarea[]>([]);
  const [horarios, setHorarios] = useState<HorarioLaboral[]>([]);

  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [verCanceladas, setVerCanceladas] = useState(false);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  // Modales
  const [citaModalAbierto, setCitaModalAbierto] = useState(false);
  const [citaEditar, setCitaEditar] = useState<Cita | null>(null);
  const [horaSlotInicial, setHoraSlotInicial] = useState<string | undefined>(
    undefined
  );

  const [tareaModalAbierto, setTareaModalAbierto] = useState(false);
  const [tareaEditar, setTareaEditar] = useState<Tarea | null>(null);

  const [confirmPasarTodas, setConfirmPasarTodas] = useState(false);
  const [pasandoTodas, setPasandoTodas] = useState(false);

  const cargarDatos = useCallback(async () => {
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
      const [citasRes, tareasRes, horariosRes] = await Promise.all([
        obtenerCitasPorFecha(fechaActual),
        obtenerTareasDelDia(fechaActual, esHoy),
        obtenerHorarioLaboral(),
      ]);
      setCitas(citasRes);
      setAtrasadas(esHoy ? tareasRes.atrasadas : []);
      setTareasDia(tareasRes.delDia);
      setHorarios(horariosRes);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error al cargar la agenda del día.';
      setErrorCarga(msg);
    } finally {
      setCargando(false);
    }
  }, [fechaActual, esHoy]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const irAFecha = (nuevaFecha: string) => {
    if (nuevaFecha === hoy) {
      navigate('/');
    } else {
      navigate(`/dia/${nuevaFecha}`);
    }
  };

  const horarioDia = useMemo(
    () => obtenerHorarioParaFecha(fechaActual, horarios),
    [fechaActual, horarios]
  );

  const citasActivas = useMemo(
    () => citas.filter((c) => c.estado !== 'cancelada'),
    [citas]
  );

  const pendientesDia = useMemo(() => {
    return tareasDia
      .filter((t) => !t.realizada)
      .sort(
        (a, b) => ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad]
      );
  }, [tareasDia]);

  const atrasadasOrdenadas = useMemo(() => {
    return [...atrasadas].sort(
      (a, b) =>
        a.fecha.localeCompare(b.fecha) ||
        ORDEN_PRIORIDAD[a.prioridad] - ORDEN_PRIORIDAD[b.prioridad]
    );
  }, [atrasadas]);

  const realizadasDia = useMemo(() => {
    return tareasDia.filter((t) => t.realizada);
  }, [tareasDia]);

  const totalTareasDia = tareasDia.length;
  const totalRealizadasDia = realizadasDia.length;
  const porcentajeProgreso =
    totalTareasDia > 0
      ? Math.round((totalRealizadasDia / totalTareasDia) * 100)
      : 0;

  const manejarToggleTarea = async (tarea: Tarea) => {
    setProcesandoId(tarea.id);
    try {
      await marcarTareaRealizada(tarea.id, !tarea.realizada);
      mostrarToast(
        !tarea.realizada
          ? 'Tarea marcada como realizada.'
          : 'Tarea devuelta a pendientes.',
        'success'
      );
      await cargarDatos();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo actualizar la tarea.';
      mostrarToast(msg, 'error');
    } finally {
      setProcesandoId(null);
    }
  };

  const manejarPasarTareaAManana = async (tarea: Tarea) => {
    setProcesandoId(tarea.id);
    try {
      await pasarTareaAManana(tarea.id);
      mostrarToast('Tarea movida al día siguiente.', 'success');
      await cargarDatos();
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

  const manejarPasarPendientesAManana = async () => {
    setPasandoTodas(true);
    try {
      await pasarPendientesAManana(fechaActual);
      mostrarToast('Tareas pendientes pasadas al día siguiente.', 'success');
      setConfirmPasarTodas(false);
      await cargarDatos();
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'No se pudieron pasar las tareas pendientes.';
      mostrarToast(msg, 'error');
      setConfirmPasarTodas(false);
    } finally {
      setPasandoTodas(false);
    }
  };

  const manejarMarcarCitaCompletada = async (cita: Cita) => {
    setProcesandoId(cita.id);
    try {
      await actualizarCita(cita.id, { estado: 'completada' });
      mostrarToast('Cita marcada como completada.', 'success');
      await cargarDatos();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo completar la cita.';
      mostrarToast(msg, 'error');
    } finally {
      setProcesandoId(null);
    }
  };

  const abrirNuevaCita = (horaInicio?: string) => {
    setCitaEditar(null);
    setHoraSlotInicial(horaInicio);
    setCitaModalAbierto(true);
  };

  const abrirEditarCita = (cita: Cita) => {
    setCitaEditar(cita);
    setHoraSlotInicial(undefined);
    setCitaModalAbierto(true);
  };

  const abrirNuevaTarea = () => {
    setTareaEditar(null);
    setTareaModalAbierto(true);
  };

  const abrirEditarTarea = (tarea: Tarea) => {
    setTareaEditar(tarea);
    setTareaModalAbierto(true);
  };

  const tituloFecha = formatearFechaCompleta(fechaActual);
  const tituloCapitalizado =
    tituloFecha.charAt(0).toUpperCase() + tituloFecha.slice(1);

  return (
    <div className="space-y-5">
      {/* Encabezado */}
      <header className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              {tituloCapitalizado}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
              {formatearFechaCorta(fechaActual)}
              {esHoy ? ' · Hoy' : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-white">
              <button
                type="button"
                onClick={() => irAFecha(restarDiasStr(fechaActual, 1))}
                className="p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-l-lg"
                aria-label="Día anterior"
                title="Día anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => irAFecha(hoy)}
                className={`px-3 py-1.5 text-xs font-medium border-x border-slate-200 whitespace-nowrap ${
                  esHoy
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                Hoy
              </button>
              <button
                type="button"
                onClick={() => irAFecha(sumarDiasStr(fechaActual, 1))}
                className="p-2 text-slate-600 hover:bg-slate-50 hover:text-slate-900 rounded-r-lg"
                aria-label="Día siguiente"
                title="Día siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex items-center">
              <Calendar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="date"
                value={fechaActual}
                onChange={(e) => e.target.value && irAFecha(e.target.value)}
                aria-label="Seleccionar fecha"
                className="rounded-lg border border-slate-200 bg-white pl-8 pr-2.5 py-1.5 text-xs font-medium text-slate-700 tabular-nums focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2 ml-auto sm:ml-0">
              <button
                type="button"
                onClick={() => abrirNuevaCita()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Cita
              </button>
              <button
                type="button"
                onClick={abrirNuevaTarea}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Tarea
              </button>
            </div>
          </div>
        </div>

        {/* Resumen + barra de progreso + interruptor ver canceladas */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs sm:text-sm text-slate-600">
            <span className="tabular-nums">
              <strong className="font-semibold text-slate-900">
                {citasActivas.length}
              </strong>{' '}
              {citasActivas.length === 1 ? 'cita' : 'citas'}
            </span>
            <span className="tabular-nums">
              Tareas:{' '}
              <strong className="font-semibold text-slate-900">
                {totalRealizadasDia} / {totalTareasDia}
              </strong>{' '}
              realizadas
            </span>
            <div className="flex items-center gap-2 min-w-[140px]">
              <div
                className="h-2 w-28 overflow-hidden rounded-full bg-slate-200"
                role="progressbar"
                aria-valuenow={porcentajeProgreso}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Progreso de tareas del día"
              >
                <div
                  className="h-full bg-emerald-600 transition-all duration-200"
                  style={{ width: `${porcentajeProgreso}%` }}
                />
              </div>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                {porcentajeProgreso}%
              </span>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={verCanceladas}
              onChange={(e) => setVerCanceladas(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
            />
            <span>Ver canceladas</span>
          </label>
        </div>
      </header>

      {/* Estados globales de pantalla */}
      {cargando ? (
        <EstadoCargando />
      ) : errorCarga ? (
        <EstadoError mensaje={errorCarga} onReintentar={cargarDatos} />
      ) : (
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-5 items-start">
          {/* Bloque 1 en móvil (order-1), derecha arriba en escritorio (col-span-5) */}
          <section className="order-1 lg:order-2 lg:col-span-5 w-full space-y-4">
            {/* Atrasadas (solo en hoy, R8) */}
            {esHoy && atrasadasOrdenadas.length > 0 && (
              <div className="rounded-xl border border-red-200 bg-white p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-red-700">
                    Atrasadas ({atrasadasOrdenadas.length})
                  </h2>
                  <span className="text-xs text-red-600">
                    Pendientes de días anteriores
                  </span>
                </div>
                <div className="space-y-2">
                  {atrasadasOrdenadas.map((t) => (
                    <TareaItem
                      key={t.id}
                      tarea={t}
                      atrasada
                      compacta
                      deshabilitada={procesandoId === t.id}
                      onToggleRealizada={manejarToggleTarea}
                      onPasarAManana={manejarPasarTareaAManana}
                      onEditar={abrirEditarTarea}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Pendientes del día */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-900">
                  Tareas pendientes ({pendientesDia.length})
                </h2>
                <button
                  type="button"
                  onClick={abrirNuevaTarea}
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  + Agregar
                </button>
              </div>

              {pendientesDia.length === 0 ? (
                <EstadoVacio
                  titulo="Sin tareas pendientes para este día"
                  descripcion="Agrega una nueva tarea o revisa tus tareas realizadas."
                />
              ) : (
                <div className="space-y-2">
                  {pendientesDia.map((t) => (
                    <TareaItem
                      key={t.id}
                      tarea={t}
                      compacta
                      deshabilitada={procesandoId === t.id}
                      onToggleRealizada={manejarToggleTarea}
                      onPasarAManana={manejarPasarTareaAManana}
                      onEditar={abrirEditarTarea}
                    />
                  ))}
                </div>
              )}

              {/* Pie: Pasar pendientes a mañana (R7) */}
              {pendientesDia.length > 0 && (
                <div className="pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setConfirmPasarTodas(true)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                  >
                    <span>Pasar pendientes a mañana</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Realizadas en escritorio (en móvil va después de la línea de tiempo) */}
            <div className="hidden lg:block rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
              <h2 className="text-sm font-semibold text-slate-900">
                Realizadas ({realizadasDia.length})
              </h2>
              {realizadasDia.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Aún no has completado tareas en este día.
                </p>
              ) : (
                <div className="space-y-2">
                  {realizadasDia.map((t) => (
                    <TareaItem
                      key={t.id}
                      tarea={t}
                      compacta
                      deshabilitada={procesandoId === t.id}
                      onToggleRealizada={manejarToggleTarea}
                      onEditar={abrirEditarTarea}
                    />
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Línea de tiempo: orden 2 en móvil, izquierda (60%) en escritorio */}
          <section className="order-2 lg:order-1 lg:col-span-7 w-full">
            <TimelineDia
              fecha={fechaActual}
              citas={citas}
              horario={horarioDia}
              verCanceladas={verCanceladas}
              onClickSlot={(hora) => abrirNuevaCita(hora)}
              onClickCita={abrirEditarCita}
              onMarcarCompletada={manejarMarcarCitaCompletada}
            />
          </section>

          {/* Realizadas en móvil: orden 3 al final */}
          <section className="order-3 lg:hidden w-full rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
            <h2 className="text-sm font-semibold text-slate-900">
              Realizadas ({realizadasDia.length})
            </h2>
            {realizadasDia.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">
                Aún no has completado tareas en este día.
              </p>
            ) : (
              <div className="space-y-2">
                {realizadasDia.map((t) => (
                  <TareaItem
                    key={t.id}
                    tarea={t}
                    compacta
                    deshabilitada={procesandoId === t.id}
                    onToggleRealizada={manejarToggleTarea}
                    onEditar={abrirEditarTarea}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <CitaModal
        abierto={citaModalAbierto}
        citaEditar={citaEditar}
        fechaInicial={fechaActual}
        horaInicioInicial={horaSlotInicial}
        horarios={horarios}
        onCerrar={() => setCitaModalAbierto(false)}
        onGuardado={cargarDatos}
      />

      <TareaModal
        abierto={tareaModalAbierto}
        tareaEditar={tareaEditar}
        fechaInicial={fechaActual}
        onCerrar={() => setTareaModalAbierto(false)}
        onGuardado={cargarDatos}
      />

      <ConfirmDialog
        abierto={confirmPasarTodas}
        titulo="Pasar pendientes a mañana"
        mensaje={`¿Deseas mover las ${pendientesDia.length} tareas pendientes del ${formatearFechaCorta(fechaActual)} al día siguiente?`}
        textoConfirmar="Sí, pasar a mañana"
        variante="primario"
        procesando={pasandoTodas}
        onConfirmar={manejarPasarPendientesAManana}
        onCancelar={() => setConfirmPasarTodas(false)}
      />
    </div>
  );
}
