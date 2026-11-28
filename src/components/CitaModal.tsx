import React, { useEffect, useState } from 'react';
import { AlertTriangle, Clock, Trash2, X } from 'lucide-react';
import {
  estaFueraDeHorarioLaboral,
  formatearHora12,
  horaAMinutos,
  normalizarHoraInput,
  obtenerHorarioParaFecha,
  sumarMinutosAHora,
} from '../lib/dateUtils';
import {
  actualizarCita,
  crearCita,
  eliminarCita,
  verificarCitasCruzadas,
} from '../services/agendaService';
import {
  OPCIONES_RECORDATORIO,
  type Cita,
  type CitaCruce,
  type CitaEstado,
  type HorarioLaboral,
} from '../types/agenda';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './ToastProvider';

interface CitaModalProps {
  abierto: boolean;
  citaEditar?: Cita | null;
  fechaInicial: string;
  horaInicioInicial?: string;
  horarios: HorarioLaboral[];
  onCerrar: () => void;
  onGuardado: () => void;
}

export function CitaModal({
  abierto,
  citaEditar,
  fechaInicial,
  horaInicioInicial,
  horarios,
  onCerrar,
  onGuardado,
}: CitaModalProps) {
  const { mostrarToast } = useToast();
  const esEdicion = Boolean(citaEditar);

  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(fechaInicial);
  const [horaInicio, setHoraInicio] = useState('09:00');
  const [horaFin, setHoraFin] = useState('10:00');
  const [horaFinEditadaManualmente, setHoraFinEditadaManualmente] = useState(false);
  const [lugar, setLugar] = useState('');
  const [conQuien, setConQuien] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [recordatorioMinutos, setRecordatorioMinutos] = useState<number | null>(15);
  const [estado, setEstado] = useState<CitaEstado>('programada');

  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [crucesDetectados, setCrucesDetectados] = useState<CitaCruce[] | null>(null);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setErrorForm(null);
    setCrucesDetectados(null);
    setConfirmarEliminar(false);

    if (citaEditar) {
      setTitulo(citaEditar.titulo);
      setFecha(citaEditar.fecha);
      setHoraInicio(normalizarHoraInput(citaEditar.hora_inicio));
      setHoraFin(normalizarHoraInput(citaEditar.hora_fin));
      setHoraFinEditadaManualmente(true);
      setLugar(citaEditar.lugar ?? '');
      setConQuien(citaEditar.con_quien ?? '');
      setDescripcion(citaEditar.descripcion ?? '');
      setRecordatorioMinutos(citaEditar.recordatorio_minutos);
      setEstado(citaEditar.estado);
    } else {
      const inicio = horaInicioInicial ?? '09:00';
      setTitulo('');
      setFecha(fechaInicial);
      setHoraInicio(inicio);
      setHoraFin(sumarMinutosAHora(inicio, 60));
      setHoraFinEditadaManualmente(false);
      setLugar('');
      setConQuien('');
      setDescripcion('');
      setRecordatorioMinutos(15);
      setEstado('programada');
    }
  }, [abierto, citaEditar, fechaInicial, horaInicioInicial]);

  if (!abierto) return null;

  const horarioDia = obtenerHorarioParaFecha(fecha, horarios);
  const quedaFueraDeHorario = estaFueraDeHorarioLaboral(
    { hora_inicio: horaInicio, hora_fin: horaFin, estado },
    horarioDia
  );

  const manejarCambioInicio = (nuevaInicio: string) => {
    setHoraInicio(nuevaInicio);
    setCrucesDetectados(null);
    if (!esEdicion && !horaFinEditadaManualmente && nuevaInicio) {
      setHoraFin(sumarMinutosAHora(nuevaInicio, 60));
    }
  };

  const ejecutarGuardado = async () => {
    setGuardando(true);
    setErrorForm(null);
    try {
      const payload = {
        titulo: titulo.trim(),
        fecha,
        hora_inicio: horaInicio,
        hora_fin: horaFin,
        lugar: lugar.trim() || null,
        con_quien: conQuien.trim() || null,
        descripcion: descripcion.trim() || null,
        recordatorio_minutos: recordatorioMinutos,
        estado,
      };

      if (citaEditar) {
        await actualizarCita(citaEditar.id, payload);
        mostrarToast('Cita actualizada correctamente.', 'success');
      } else {
        await crearCita(payload);
        mostrarToast('Cita creada correctamente.', 'success');
      }
      onGuardado();
      onCerrar();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo guardar la cita.';
      setErrorForm(msg);
      mostrarToast(msg, 'error');
    } finally {
      setGuardando(false);
    }
  };

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);

    if (!titulo.trim()) {
      setErrorForm('El título de la cita es obligatorio.');
      return;
    }
    if (!fecha) {
      setErrorForm('La fecha es obligatoria.');
      return;
    }
    if (!horaInicio || !horaFin) {
      setErrorForm('La hora de inicio y la hora de fin son obligatorias.');
      return;
    }
    if (horaAMinutos(horaFin) <= horaAMinutos(horaInicio)) {
      setErrorForm('La hora de fin debe ser posterior a la hora de inicio.');
      return;
    }

    if (estado !== 'cancelada') {
      setGuardando(true);
      try {
        const cruces = await verificarCitasCruzadas(
          fecha,
          horaInicio,
          horaFin,
          citaEditar?.id
        );
        if (cruces.length > 0) {
          setCrucesDetectados(cruces);
          setGuardando(false);
          return;
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo verificar el cruce de horarios.';
        setErrorForm(msg);
        mostrarToast(msg, 'error');
        setGuardando(false);
        return;
      }
    }

    await ejecutarGuardado();
  };

  const manejarEliminar = async () => {
    if (!citaEditar) return;
    setEliminando(true);
    try {
      await eliminarCita(citaEditar.id);
      mostrarToast('Cita eliminada.', 'success');
      setConfirmarEliminar(false);
      onGuardado();
      onCerrar();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo eliminar la cita.';
      mostrarToast(msg, 'error');
      setConfirmarEliminar(false);
    } finally {
      setEliminando(false);
    }
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-slate-900/50 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cita-modal-titulo"
      >
        <div className="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
            <h2
              id="cita-modal-titulo"
              className="text-lg font-semibold text-slate-900"
            >
              {esEdicion ? 'Editar cita' : 'Nueva cita'}
            </h2>
            <button
              type="button"
              onClick={onCerrar}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Cerrar formulario"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <form onSubmit={manejarSubmit} className="space-y-4 p-5">
            {errorForm && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {errorForm}
              </div>
            )}

            {crucesDetectados && crucesDetectados.length > 0 && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-sm text-amber-950">
                    <p className="font-semibold">
                      Esta cita se cruza con {crucesDetectados.length === 1 ? 'otra cita' : `${crucesDetectados.length} citas`}:
                    </p>
                    <ul className="mt-1.5 space-y-1 text-amber-900">
                      {crucesDetectados.map((c) => (
                        <li key={c.id} className="flex items-center gap-1.5">
                          <Clock className="h-3.5 w-3.5 shrink-0" />
                          <span className="font-medium">{c.titulo}</span>
                          <span className="tabular-nums text-xs">
                            ({formatearHora12(c.hora_inicio)} – {formatearHora12(c.hora_fin)})
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCrucesDetectados(null)}
                    className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs font-medium text-amber-900 hover:bg-amber-100"
                  >
                    Cambiar horario
                  </button>
                  <button
                    type="button"
                    onClick={ejecutarGuardado}
                    disabled={guardando}
                    className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                  >
                    {guardando ? 'Guardando...' : 'Guardar de todas formas'}
                  </button>
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="cita-titulo"
                className="block text-sm font-medium text-slate-700"
              >
                Título <span className="text-red-600">*</span>
              </label>
              <input
                id="cita-titulo"
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej. Reunión de seguimiento"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label
                  htmlFor="cita-fecha"
                  className="block text-sm font-medium text-slate-700"
                >
                  Fecha <span className="text-red-600">*</span>
                </label>
                <input
                  id="cita-fecha"
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => {
                    setFecha(e.target.value);
                    setCrucesDetectados(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="cita-inicio"
                  className="block text-sm font-medium text-slate-700"
                >
                  Hora de inicio <span className="text-red-600">*</span>
                </label>
                <input
                  id="cita-inicio"
                  type="time"
                  required
                  value={horaInicio}
                  onChange={(e) => manejarCambioInicio(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="cita-fin"
                  className="block text-sm font-medium text-slate-700"
                >
                  Hora de fin <span className="text-red-600">*</span>
                </label>
                <input
                  id="cita-fin"
                  type="time"
                  required
                  value={horaFin}
                  onChange={(e) => {
                    setHoraFin(e.target.value);
                    setHoraFinEditadaManualmente(true);
                    setCrucesDetectados(null);
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            {quedaFueraDeHorario && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-800">
                <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                <span>
                  {horarioDia && !horarioDia.laborable
                    ? 'Este día está marcado como no laborable; la cita se guardará con ícono de advertencia.'
                    : 'Esta cita queda fuera del horario laboral configurado; se guardará con ícono de advertencia.'}
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cita-lugar"
                  className="block text-sm font-medium text-slate-700"
                >
                  Lugar
                </label>
                <input
                  id="cita-lugar"
                  type="text"
                  value={lugar}
                  onChange={(e) => setLugar(e.target.value)}
                  placeholder="Ej. Oficina o enlace virtual"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="cita-con-quien"
                  className="block text-sm font-medium text-slate-700"
                >
                  Con quién
                </label>
                <input
                  id="cita-con-quien"
                  type="text"
                  value={conQuien}
                  onChange={(e) => setConQuien(e.target.value)}
                  placeholder="Ej. Laura Gómez"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="cita-recordatorio"
                  className="block text-sm font-medium text-slate-700"
                >
                  Recordatorio
                </label>
                <select
                  id="cita-recordatorio"
                  value={recordatorioMinutos === null ? '' : String(recordatorioMinutos)}
                  onChange={(e) =>
                    setRecordatorioMinutos(
                      e.target.value === '' ? null : Number(e.target.value)
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  {OPCIONES_RECORDATORIO.map((opt) => (
                    <option
                      key={opt.label}
                      value={opt.value === null ? '' : String(opt.value)}
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {esEdicion && (
                <div>
                  <label
                    htmlFor="cita-estado"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Estado
                  </label>
                  <select
                    id="cita-estado"
                    value={estado}
                    onChange={(e) => {
                      setEstado(e.target.value as CitaEstado);
                      setCrucesDetectados(null);
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                  >
                    <option value="programada">Programada</option>
                    <option value="completada">Completada</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="cita-descripcion"
                className="block text-sm font-medium text-slate-700"
              >
                Descripción
              </label>
              <textarea
                id="cita-descripcion"
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Notas o temas a tratar..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-4">
              {esEdicion ? (
                <button
                  type="button"
                  onClick={() => setConfirmarEliminar(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-50 whitespace-nowrap"
                >
                  <Trash2 className="h-4 w-4" />
                  Eliminar
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={onCerrar}
                  className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 whitespace-nowrap"
                >
                  {guardando
                    ? 'Guardando...'
                    : esEdicion
                      ? 'Guardar cambios'
                      : 'Guardar cita'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        abierto={confirmarEliminar}
        titulo="Eliminar cita"
        mensaje={`¿Seguro que deseas eliminar la cita "${citaEditar?.titulo ?? ''}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Sí, eliminar"
        procesando={eliminando}
        onConfirmar={manejarEliminar}
        onCancelar={() => setConfirmarEliminar(false)}
      />
    </>
  );
}
