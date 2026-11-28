import { AlertCircle, RefreshCw } from 'lucide-react';

export function EstadoCargando({ mensaje = 'Cargando información...' }: { mensaje?: string }) {
  return (
    <div className="space-y-4 py-6" aria-busy="true" aria-label={mensaje}>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <div className="h-5 w-44 rounded bg-slate-200 animate-pulse" />
          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-10 w-full rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-5 space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          <div className="h-5 w-36 rounded bg-slate-200 animate-pulse" />
          <div className="space-y-2.5 pt-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="h-12 w-full rounded bg-slate-100 animate-pulse" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function EstadoError({
  mensaje,
  onReintentar,
}: {
  mensaje: string;
  onReintentar: () => void;
}) {
  return (
    <div className="my-6 rounded-xl border border-red-200 bg-white p-6 text-center max-w-lg mx-auto">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertCircle className="h-5 w-5" />
      </div>
      <h3 className="mt-3 text-base font-semibold text-slate-900">
        No se pudo cargar la información
      </h3>
      <p className="mt-1.5 text-sm text-slate-600 break-words">{mensaje}</p>
      <button
        type="button"
        onClick={onReintentar}
        className="mt-5 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 transition-colors"
      >
        <RefreshCw className="h-4 w-4" />
        Reintentar
      </button>
    </div>
  );
}

export function EstadoVacio({
  titulo,
  descripcion,
  accionTexto,
  onAccion,
}: {
  titulo: string;
  descripcion: string;
  accionTexto?: string;
  onAccion?: () => void;
}) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center">
      <p className="text-sm font-semibold text-slate-900">{titulo}</p>
      <p className="mt-1 text-sm text-slate-500">{descripcion}</p>
      {accionTexto && onAccion && (
        <button
          type="button"
          onClick={onAccion}
          className="mt-4 inline-flex items-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors"
        >
          {accionTexto}
        </button>
      )}
    </div>
  );
}
