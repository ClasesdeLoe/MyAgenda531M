import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  CalendarRange,
  CheckSquare,
  Clock,
  X,
} from 'lucide-react';
import { useRecordatorios } from '../hooks/useRecordatorios';

const NAV_ITEMS = [
  { to: '/', label: 'Hoy', icon: CalendarDays, end: true },
  { to: '/semana', label: 'Semana', icon: CalendarRange, end: false },
  { to: '/tareas', label: 'Tareas', icon: CheckSquare, end: false },
  { to: '/horario', label: 'Horario', icon: Clock, end: false },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    avisosActivos,
    cerrarAviso,
    mostrarBannerPermiso,
    activarNotificaciones,
    cerrarBannerPermiso,
  } = useRecordatorios();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col lg:flex-row">
      {/* Barra lateral en escritorio (>= 1024px) */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen border-r border-slate-200 bg-white">
        <div className="px-6 py-5 border-b border-slate-200">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Agenda Personal
          </span>
        </div>

        <nav
          aria-label="Navegación principal"
          className="flex-1 px-3 py-4 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </aside>

      {/* Contenido principal */}
      <div className="flex-1 min-w-0 flex flex-col pb-20 lg:pb-8">
        {/* R10: Banner primera visita sobre recordatorios */}
        {mostrarBannerPermiso && (
          <div className="border-b border-blue-200 bg-blue-50 px-4 py-2.5">
            <div className="mx-auto max-w-6xl flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-blue-950">
              <div className="flex items-center gap-2 min-w-0">
                <Bell className="h-4 w-4 text-blue-600 shrink-0" />
                <span>
                  Los recordatorios funcionan únicamente mientras mantengas esta aplicación abierta.
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={activarNotificaciones}
                  className="rounded-md bg-blue-600 px-3 py-1 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  Activar notificaciones
                </button>
                <button
                  type="button"
                  onClick={cerrarBannerPermiso}
                  className="rounded-md p-1 text-blue-700 hover:bg-blue-100"
                  aria-label="Cerrar aviso de notificaciones"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* R9: Avisos emergentes de recordatorios dentro de la app */}
        {avisosActivos.length > 0 && (
          <div
            aria-live="assertive"
            className="fixed top-3 right-3 left-3 sm:left-auto sm:w-96 z-50 space-y-2"
          >
            {avisosActivos.map((aviso) => (
              <div
                key={aviso.clave}
                role="alert"
                className="flex items-start gap-3 rounded-xl border border-amber-300 bg-white p-4 shadow-lg"
              >
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
                  <Bell className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900">
                    {aviso.titulo}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    <span className="tabular-nums font-medium">{aviso.horaTexto}</span>
                    {' · '}
                    <span>{aviso.detalle}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => cerrarAviso(aviso.clave)}
                  className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                  aria-label="Descartar recordatorio"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl px-3 sm:px-6 py-4 sm:py-6">
          {children}
        </main>
      </div>

      {/* Barra inferior en móvil (< 1024px) */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-xs"
      >
        <div className="grid grid-cols-4 h-16">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors min-h-[44px] ${
                    isActive
                      ? 'text-blue-700'
                      : 'text-slate-500 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="h-5 w-5" />
                <span className="whitespace-nowrap">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
