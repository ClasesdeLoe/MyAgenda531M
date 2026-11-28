import { ArrowRight, Bell, Check } from 'lucide-react';
import {
  formatearFechaCorta,
  formatearHora12,
  formatearTimestampHora12,
} from '../lib/dateUtils';
import { ETIQUETA_PRIORIDAD, type Prioridad, type Tarea } from '../types/agenda';

const COLOR_PUNTO_PRIORIDAD: Record<Prioridad, string> = {
  alta: 'bg-red-600',
  media: 'bg-amber-500',
  baja: 'bg-slate-400',
};

interface TareaItemProps {
  tarea: Tarea;
  atrasada?: boolean;
  mostrarFecha?: boolean;
  compacta?: boolean;
  deshabilitada?: boolean;
  onToggleRealizada: (tarea: Tarea) => void;
  onPasarAManana?: (tarea: Tarea) => void;
  onEditar: (tarea: Tarea) => void;
}

export function TareaItem({
  tarea,
  atrasada = false,
  mostrarFecha = false,
  compacta = false,
  deshabilitada = false,
  onToggleRealizada,
  onPasarAManana,
  onEditar,
}: TareaItemProps) {
  const textoAplazada =
    tarea.veces_aplazada > 0
      ? `aplazada ${tarea.veces_aplazada} ${tarea.veces_aplazada === 1 ? 'vez' : 'veces'}`
      : null;

  return (
    <div
      className={`group flex items-start gap-3 rounded-lg border px-3 transition-colors ${
        compacta ? 'py-2' : 'py-2.5'
      } ${
        atrasada
          ? 'border-red-200 bg-red-50/40'
          : tarea.realizada
            ? 'border-slate-200 bg-slate-50/70'
            : 'border-slate-200 bg-white hover:border-slate-300'
      }`}
    >
      {/* Casilla para marcar/desmarcar (R6) */}
      <button
        type="button"
        disabled={deshabilitada}
        onClick={() => onToggleRealizada(tarea)}
        aria-label={
          tarea.realizada
            ? `Desmarcar tarea "${tarea.titulo}"`
            : `Marcar como realizada "${tarea.titulo}"`
        }
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
          tarea.realizada
            ? 'border-emerald-600 bg-emerald-600 text-white'
            : atrasada
              ? 'border-red-400 bg-white hover:border-red-600'
              : 'border-slate-300 bg-white hover:border-blue-600'
        } disabled:opacity-50`}
      >
        {tarea.realizada && <Check className="h-3.5 w-3.5 stroke-[2.5]" />}
      </button>

      {/* Cuerpo clicable para editar */}
      <button
        type="button"
        onClick={() => onEditar(tarea)}
        className="min-w-0 flex-1 text-left focus-visible:outline-none"
      >
        <div className="flex items-center gap-2">
          {!tarea.realizada && (
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${COLOR_PUNTO_PRIORIDAD[tarea.prioridad]}`}
              title={`Prioridad ${ETIQUETA_PRIORIDAD[tarea.prioridad]}`}
              aria-hidden="true"
            />
          )}
          <span
            className={`text-sm font-medium leading-snug break-words ${
              tarea.realizada
                ? 'line-through text-slate-500'
                : atrasada
                  ? 'text-red-900'
                  : 'text-slate-900'
            }`}
          >
            {tarea.titulo}
          </span>
        </div>

        {/* Metadatos en texto limpio separado por · (sin píldoras) */}
        <div className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500">
          {!tarea.realizada && (
            <span>Prioridad {ETIQUETA_PRIORIDAD[tarea.prioridad].toLowerCase()}</span>
          )}

          {(atrasada || mostrarFecha) && (
            <>
              {!tarea.realizada && <span aria-hidden="true">·</span>}
              <span
                className={`tabular-nums ${
                  atrasada ? 'font-medium text-red-700' : ''
                }`}
              >
                {formatearFechaCorta(tarea.fecha)}
              </span>
            </>
          )}

          {tarea.realizada && tarea.fecha_realizacion && (
            <span className="tabular-nums">
              Completada a las {formatearTimestampHora12(tarea.fecha_realizacion)}
            </span>
          )}

          {!tarea.realizada && tarea.hora_recordatorio && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Bell className="h-3 w-3" />
                {formatearHora12(tarea.hora_recordatorio)}
              </span>
            </>
          )}

          {!tarea.realizada && textoAplazada && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-amber-700">{textoAplazada}</span>
            </>
          )}
        </div>
      </button>

      {/* Botón "Mañana →" (R7) */}
      {!tarea.realizada && onPasarAManana && (
        <button
          type="button"
          disabled={deshabilitada}
          onClick={() => onPasarAManana(tarea)}
          className="shrink-0 inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:border-slate-300 disabled:opacity-50 whitespace-nowrap"
        >
          <span>Mañana</span>
          <ArrowRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
