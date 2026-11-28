import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { normalizarHoraInput } from '../lib/dateUtils';
import {
  actualizarTarea,
  crearTarea,
  eliminarTarea,
} from '../services/agendaService';
import type { Prioridad, Tarea } from '../types/agenda';
import { ConfirmDialog } from './ConfirmDialog';
import { useToast } from './ToastProvider';

interface TareaModalProps {
  abierto: boolean;
  tareaEditar?: Tarea | null;
  fechaInicial: string;
  onCerrar: () => void;
  onGuardado: () => void;
}

export function TareaModal({
  abierto,
  tareaEditar,
  fechaInicial,
  onCerrar,
  onGuardado,
}: TareaModalProps) {
  const { mostrarToast } = useToast();
  const esEdicion = Boolean(tareaEditar);

  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(fechaInicial);
  const [prioridad, setPrioridad] = useState<Prioridad>('media');
  const [horaRecordatorio, setHoraRecordatorio] = useState('');
  const [descripcion, setDescripcion] = useState('');

  const [errorForm, setErrorForm] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [confirmarEliminar, setConfirmarEliminar] = useState(false);
  const [eliminando, setEliminando] = useState(false);

  useEffect(() => {
    if (!abierto) return;
    setErrorForm(null);
    setConfirmarEliminar(false);

    if (tareaEditar) {
      setTitulo(tareaEditar.titulo);
      setFecha(tareaEditar.fecha);
      setPrioridad(tareaEditar.prioridad);
      setHoraRecordatorio(normalizarHoraInput(tareaEditar.hora_recordatorio));
      setDescripcion(tareaEditar.descripcion ?? '');
    } else {
      setTitulo('');
      setFecha(fechaInicial);
      setPrioridad('media');
      setHoraRecordatorio('');
      setDescripcion('');
    }
  }, [abierto, tareaEditar, fechaInicial]);

  if (!abierto) return null;

  const manejarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorForm(null);

    if (!titulo.trim()) {
      setErrorForm('El título de la tarea es obligatorio.');
      return;
    }
    if (!fecha) {
      setErrorForm('La fecha es obligatoria.');
      return;
    }

    setGuardando(true);
    try {
      const payload = {
        titulo: titulo.trim(),
        fecha,
        prioridad,
        hora_recordatorio: horaRecordatorio || null,
        descripcion: descripcion.trim() || null,
      };

      if (tareaEditar) {
        await actualizarTarea(tareaEditar.id, payload);
        mostrarToast('Tarea actualizada correctamente.', 'success');
      } else {
        await crearTarea(payload);
        mostrarToast('Tarea creada correctamente.', 'success');
      }
      onGuardado();
      onCerrar();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo guardar la tarea.';
      setErrorForm(msg);
      mostrarToast(msg, 'error');
    } finally {
      setGuardando(false);
    }
  };

  const manejarEliminar = async () => {
    if (!tareaEditar) return;
    setEliminando(true);
    try {
      await eliminarTarea(tareaEditar.id);
      mostrarToast('Tarea eliminada.', 'success');
      setConfirmarEliminar(false);
      onGuardado();
      onCerrar();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo eliminar la tarea.';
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
        aria-labelledby="tarea-modal-titulo"
      >
        <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-t-2xl sm:rounded-xl border border-slate-200 bg-white shadow-xl">
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
            <h2
              id="tarea-modal-titulo"
              className="text-lg font-semibold text-slate-900"
            >
              {esEdicion ? 'Editar tarea' : 'Nueva tarea'}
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

            <div>
              <label
                htmlFor="tarea-titulo"
                className="block text-sm font-medium text-slate-700"
              >
                Título <span className="text-red-600">*</span>
              </label>
              <input
                id="tarea-titulo"
                type="text"
                required
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Ej. Enviar informe mensual"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="tarea-fecha"
                  className="block text-sm font-medium text-slate-700"
                >
                  Fecha <span className="text-red-600">*</span>
                </label>
                <input
                  id="tarea-fecha"
                  type="date"
                  required
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>

              <div>
                <label
                  htmlFor="tarea-prioridad"
                  className="block text-sm font-medium text-slate-700"
                >
                  Prioridad
                </label>
                <select
                  id="tarea-prioridad"
                  value={prioridad}
                  onChange={(e) => setPrioridad(e.target.value as Prioridad)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                >
                  <option value="alta">Alta</option>
                  <option value="media">Media</option>
                  <option value="baja">Baja</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="tarea-recordatorio"
                className="block text-sm font-medium text-slate-700"
              >
                Hora de recordatorio (opcional)
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id="tarea-recordatorio"
                  type="time"
                  value={horaRecordatorio}
                  onChange={(e) => setHoraRecordatorio(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
                {horaRecordatorio && (
                  <button
                    type="button"
                    onClick={() => setHoraRecordatorio('')}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                  >
                    Quitar
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="tarea-descripcion"
                className="block text-sm font-medium text-slate-700"
              >
                Descripción
              </label>
              <textarea
                id="tarea-descripcion"
                rows={3}
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                placeholder="Detalles adicionales..."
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
                      : 'Guardar tarea'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      <ConfirmDialog
        abierto={confirmarEliminar}
        titulo="Eliminar tarea"
        mensaje={`¿Seguro que deseas eliminar la tarea "${tareaEditar?.titulo ?? ''}"? Esta acción no se puede deshacer.`}
        textoConfirmar="Sí, eliminar"
        procesando={eliminando}
        onConfirmar={manejarEliminar}
        onCancelar={() => setConfirmarEliminar(false)}
      />
    </>
  );
}
