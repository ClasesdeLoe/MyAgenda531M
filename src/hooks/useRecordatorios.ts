import { useCallback, useEffect, useState } from 'react';
import {
  formatearHora12,
  horaAMinutos,
  obtenerAhoraBogota,
} from '../lib/dateUtils';
import { supabaseConfigurado } from '../lib/supabase';
import {
  obtenerCitasPorFecha,
  obtenerTareasDelDia,
} from '../services/agendaService';
import type { RecordatorioAviso } from '../types/agenda';

const STORAGE_KEY_MOSTRADOS = 'agenda_recordatorios_mostrados_v1';
const STORAGE_KEY_BANNER_VISTO = 'agenda_banner_notificaciones_visto_v1';

interface RegistroMostrados {
  fecha: string;
  claves: string[];
}

function leerMostrados(fechaHoy: string): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_MOSTRADOS);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw) as RegistroMostrados;
    if (parsed.fecha !== fechaHoy) {
      return new Set();
    }
    return new Set(Array.isArray(parsed.claves) ? parsed.claves : []);
  } catch {
    return new Set();
  }
}

function guardarMostrados(fechaHoy: string, claves: Set<string>): void {
  try {
    const payload: RegistroMostrados = {
      fecha: fechaHoy,
      claves: Array.from(claves),
    };
    localStorage.setItem(STORAGE_KEY_MOSTRADOS, JSON.stringify(payload));
  } catch {
    // Ignorar errores de almacenamiento privado
  }
}

function reproducirSonidoAviso(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const ahora = ctx.currentTime;

    const tocarTono = (frecuencia: number, inicio: number, duracion: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frecuencia, inicio);
      gain.gain.setValueAtTime(0.001, inicio);
      gain.gain.exponentialRampToValueAtTime(0.12, inicio + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, inicio + duracion);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(inicio);
      osc.stop(inicio + duracion);
    };

    tocarTono(659.25, ahora, 0.16);
    tocarTono(880, ahora + 0.14, 0.24);

    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Navegador bloqueó reproducción automática sin interacción previa
  }
}

function enviarNotificacionNavegador(aviso: RecordatorioAviso): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    new Notification(aviso.titulo, {
      body: `${aviso.horaTexto} · ${aviso.detalle}`,
      tag: aviso.clave,
    });
  } catch {
    // Ignorar si el entorno restringe Notification constructor
  }
}

export function useRecordatorios() {
  const [avisosActivos, setAvisosActivos] = useState<RecordatorioAviso[]>([]);
  const [mostrarBannerPermiso, setMostrarBannerPermiso] = useState<boolean>(() => {
    try {
      const visto = localStorage.getItem(STORAGE_KEY_BANNER_VISTO);
      if (visto === '1') return false;
      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        return false;
      }
      return true;
    } catch {
      return true;
    }
  });

  const activarNotificaciones = useCallback(async () => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      try {
        await Notification.requestPermission();
      } catch {
        // Ignorar
      }
    }
    try {
      localStorage.setItem(STORAGE_KEY_BANNER_VISTO, '1');
    } catch {
      // Ignorar
    }
    setMostrarBannerPermiso(false);
  }, []);

  const cerrarBannerPermiso = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEY_BANNER_VISTO, '1');
    } catch {
      // Ignorar
    }
    setMostrarBannerPermiso(false);
  }, []);

  const cerrarAviso = useCallback((clave: string) => {
    setAvisosActivos((prev) => prev.filter((a) => a.clave !== clave));
  }, []);

  const revisarRecordatorios = useCallback(async () => {
    if (!supabaseConfigurado) return;

    const { fechaStr, minutosDelDia } = obtenerAhoraBogota();
    const mostrados = leerMostrados(fechaStr);
    const nuevos: RecordatorioAviso[] = [];

    try {
      const [citasHoy, tareasHoy] = await Promise.all([
        obtenerCitasPorFecha(fechaStr),
        obtenerTareasDelDia(fechaStr, false),
      ]);

      for (const cita of citasHoy) {
        if (
          cita.estado !== 'programada' ||
          cita.recordatorio_minutos === null ||
          cita.recordatorio_minutos === undefined
        ) {
          continue;
        }
        const inicioMin = horaAMinutos(cita.hora_inicio);
        const disparoMin = inicioMin - cita.recordatorio_minutos;

        if (minutosDelDia >= disparoMin) {
          const clave = `cita:${cita.id}:${fechaStr}:${cita.recordatorio_minutos}:${cita.hora_inicio}`;
          if (!mostrados.has(clave)) {
            mostrados.add(clave);
            nuevos.push({
              clave,
              tipo: 'cita',
              itemId: cita.id,
              titulo: `Cita: ${cita.titulo}`,
              detalle:
                cita.recordatorio_minutos === 0
                  ? 'Comienza ahora'
                  : cita.lugar
                    ? `En ${cita.lugar}`
                    : 'Recordatorio de cita',
              horaTexto: `${formatearHora12(cita.hora_inicio)} – ${formatearHora12(cita.hora_fin)}`,
            });
          }
        }
      }

      for (const tarea of tareasHoy.delDia) {
        if (tarea.realizada || !tarea.hora_recordatorio) continue;
        const disparoMin = horaAMinutos(tarea.hora_recordatorio);

        if (minutosDelDia >= disparoMin) {
          const clave = `tarea:${tarea.id}:${fechaStr}:${tarea.hora_recordatorio}`;
          if (!mostrados.has(clave)) {
            mostrados.add(clave);
            nuevos.push({
              clave,
              tipo: 'tarea',
              itemId: tarea.id,
              titulo: `Tarea: ${tarea.titulo}`,
              detalle: 'Recordatorio programado para hoy',
              horaTexto: formatearHora12(tarea.hora_recordatorio),
            });
          }
        }
      }

      if (nuevos.length > 0) {
        guardarMostrados(fechaStr, mostrados);
        reproducirSonidoAviso();
        nuevos.forEach(enviarNotificacionNavegador);
        setAvisosActivos((prev) => [...prev, ...nuevos]);
      }
    } catch {
      // Silencioso en polling en segundo plano
    }
  }, []);

  useEffect(() => {
    revisarRecordatorios();
    const timer = window.setInterval(revisarRecordatorios, 30000);
    return () => window.clearInterval(timer);
  }, [revisarRecordatorios]);

  return {
    avisosActivos,
    cerrarAviso,
    mostrarBannerPermiso,
    activarNotificaciones,
    cerrarBannerPermiso,
    revisarRecordatorios,
  };
}
