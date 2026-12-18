import { Injectable } from '@angular/core';
import { createClient, RealtimeChannel, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

export interface EventoPartido {
  id: string;
  jugadorNombre: string;
  jugadorId?: string | null;
  equipo: string;
  tipo: 'gol' | 'amarilla' | 'roja';
}

export interface Encuentro {
  id: string;
  equipoA: string;
  equipoB: string;
  grupo?: string;
  cancha?: string;
  ronda?: number;
  etapa?: string;
  fechaHora?: string | null;
  golesA?: number | null;
  golesB?: number | null;
  ganador?: string | null;
  eventos?: EventoPartido[];
}

export interface BracketRonda {
  nombre: string;
  encuentros: Encuentro[];
}

export interface BracketEstado {
  rondasIzquierda: BracketRonda[];
  rondasDerecha: BracketRonda[];
  final: Encuentro | null;
  campeon?: string | null;
}

export interface TarjetaRegistro {
  id: string;
  jugadorId: string;
  tipo: 'amarilla' | 'roja';
  createdAt: string;
}

export interface ReglasDisciplina {
  amarillasParaSuspension: number;
  rojasParaSuspension: number;
}

export interface PagoEquipo {
  montoPagado: number;
  metodo?: string;
  nota?: string;
}

export interface FinanzasConfig {
  inscripcionPorEquipo: number;
  tipoCostoCancha: 'total' | 'por_partido';
  costoCancha: number;
  pagosEquipos: Record<string, PagoEquipo>;
}

export interface TorneoConfig {
  modalidad: 'triangular' | 'eliminatorias' | 'puntos';
  duracionMinutos: number;
  cantidadCanchas?: number;
  gruposActivos: boolean;
  cantidadGrupos: number;
  clasificadosPorGrupo?: 1 | 2;
  criterioDesempate?: 'dg_gf' | 'solo_puntos';
  asignacionGrupos: Record<string, string>;
  encuentros: Encuentro[];
  tarjetas?: TarjetaRegistro[];
  reglasDisciplina?: ReglasDisciplina;
  bracket?: BracketEstado | null;
  ultimoGuardado?: string | null;
  delegados?: string[];
  pinOrganizador?: string | null;
  marcaPropia?: string | null;
  finanzas?: FinanzasConfig;
}

export interface Partido {
  id: string;
  codigo: string;
  titulo: string;
  cancha: string;
  fecha_hora: string;
  cupo_maximo: number;
  costo_total: number;
  pin_admin: string;
  creador_id?: string | null;
  es_pro?: boolean;
  torneo_config?: TorneoConfig | null;
  created_at: string;
}

export interface NuevoPartidoInput {
  codigo?: string;
  titulo: string;
  cancha: string;
  fecha_hora: string;
  cupo_maximo: number;
  costo_total: number;
  pin_admin: string;
}

export interface Jugador {
  id: string;
  partido_id: string;
  nombre: string;
  nivel: number;
  es_arquero: boolean;
  equipo?: string | null;
  pagado: boolean;
  created_at: string;
}

export interface NuevoJugadorInput {
  partido_id: string;
  nombre: string;
  nivel: number;
  es_arquero: boolean;
}

export interface PartidoReciente {
  codigo: string;
  titulo: string;
  cancha: string;
  fecha_hora: string;
}

const STORAGE_KEY_RECIENTES = 'pichangapro_recientes';

@Injectable({
  providedIn: 'root',
})
export class SupabaseService {
  private readonly supabase: SupabaseClient;

  constructor() {
    this.supabase = createClient(environment.supabaseUrl, environment.supabaseAnonKey);
  }

  /** Genera un código corto alfanumérico de 6 caracteres para compartir el partido. */
  generarCodigoCorto(longitud = 6): string {
    const caracteres = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let codigo = '';
    for (let i = 0; i < longitud; i++) {
      const indice = Math.floor(Math.random() * caracteres.length);
      codigo += caracteres[indice];
    }
    return codigo;
  }

  async crearPartido(input: NuevoPartidoInput): Promise<Partido> {
    const codigo = (input.codigo?.trim() || this.generarCodigoCorto()).toUpperCase();
    const { data, error } = await this.supabase
      .from('partidos')
      .insert({
        codigo,
        titulo: input.titulo.trim(),
        cancha: input.cancha.trim(),
        fecha_hora: input.fecha_hora,
        cupo_maximo: input.cupo_maximo,
        costo_total: input.costo_total,
        pin_admin: input.pin_admin.trim(),
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Partido;
  }

  async obtenerPartidoPorCodigo(codigo: string): Promise<Partido | null> {
    const { data, error } = await this.supabase
      .from('partidos')
      .select('*')
      .eq('codigo', codigo.trim().toUpperCase())
      .maybeSingle();

    if (error) {
      throw error;
    }

    return data as Partido | null;
  }

  async listarPartidos(): Promise<Partido[]> {
    const { data, error } = await this.supabase
      .from('partidos')
      .select('*')
      .order('fecha_hora', { ascending: false });

    if (error) {
      throw error;
    }

    return (data ?? []) as Partido[];
  }

  async listarTodosJugadores(): Promise<Jugador[]> {
    const { data, error } = await this.supabase.from('jugadores').select('*');

    if (error) {
      throw error;
    }

    return (data ?? []) as Jugador[];
  }

  async listarJugadores(partidoId: string): Promise<Jugador[]> {
    const { data, error } = await this.supabase
      .from('jugadores')
      .select('*')
      .eq('partido_id', partidoId)
      .order('created_at', { ascending: true });

    if (error) {
      throw error;
    }

    return (data ?? []) as Jugador[];
  }

  async agregarJugador(input: NuevoJugadorInput): Promise<Jugador> {
    const { data, error } = await this.supabase
      .from('jugadores')
      .insert({
        partido_id: input.partido_id,
        nombre: input.nombre.trim(),
        nivel: input.nivel,
        es_arquero: input.es_arquero,
        pagado: false,
      })
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Jugador;
  }

  async actualizarEstadoPago(jugadorId: string, pagado: boolean): Promise<Jugador> {
    const { data, error } = await this.supabase
      .from('jugadores')
      .update({ pagado })
      .eq('id', jugadorId)
      .select()
      .single();

    if (error) {
      throw error;
    }

    return data as Jugador;
  }

  async eliminarJugador(jugadorId: string): Promise<void> {
    const { error } = await this.supabase.from('jugadores').delete().eq('id', jugadorId);

    if (error) {
      throw error;
    }
  }

  async actualizarEquipos(asignaciones: { id: string; equipo: string | null }[]): Promise<void> {
    await Promise.all(
      asignaciones.map(async ({ id, equipo }) => {
        const { error } = await this.supabase.from('jugadores').update({ equipo }).eq('id', id);
        if (error) {
          throw error;
        }
      })
    );
  }

  async obtenerUsuarioActualId(): Promise<string | null> {
    try {
      const { data } = await this.supabase.auth.getUser();
      return data.user?.id ?? null;
    } catch {
      return null;
    }
  }

  async actualizarTorneoConPin(
    partidoId: string,
    pin: string,
    config: TorneoConfig,
    fechaHora?: string | null
  ): Promise<void> {
    const { error } = await this.supabase.rpc('actualizar_torneo_con_pin', {
      p_partido_id: partidoId,
      p_pin: pin,
      p_torneo_config: config,
      p_fecha_hora: fechaHora ?? null,
    });

    if (error) {
      if ((error as { code?: string }).code === 'PGRST202') {
        await this.actualizarTorneoConfig(partidoId, config);
        return;
      }
      throw error;
    }
  }

  async actualizarTorneoConfig(partidoId: string, config: TorneoConfig): Promise<void> {
    const { error } = await this.supabase
      .from('partidos')
      .update({ torneo_config: config })
      .eq('id', partidoId);

    if (error) {
      throw error;
    }
  }

  async actualizarFechaPartido(partidoId: string, fechaHora: string): Promise<void> {
    const { error } = await this.supabase
      .from('partidos')
      .update({ fecha_hora: fechaHora })
      .eq('id', partidoId);

    if (error) {
      throw error;
    }
  }

  async actualizarPagosLote(jugadorIds: string[], pagado: boolean): Promise<void> {
    if (jugadorIds.length === 0) return;
    const { error } = await this.supabase
      .from('jugadores')
      .update({ pagado })
      .in('id', jugadorIds);

    if (error) {
      throw error;
    }
  }

  async activarCodigoPro(partidoId: string, codigo: string): Promise<void> {
    const { error } = await this.supabase.rpc('activar_codigo_pro', {
      p_partido_id: partidoId,
      p_codigo: codigo.trim().toUpperCase(),
    });

    if (error) {
      throw error;
    }
  }

  suscribirPartido(partidoId: string, onChange: () => void): RealtimeChannel {
    return this.supabase
      .channel(`partido-${partidoId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'partidos',
          filter: `id=eq.${partidoId}`,
        },
        () => onChange()
      )
      .subscribe();
  }

  suscribirJugadores(partidoId: string, onChange: () => void): RealtimeChannel {
    return this.supabase
      .channel(`jugadores-partido-${partidoId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'jugadores',
          filter: `partido_id=eq.${partidoId}`,
        },
        () => onChange()
      )
      .subscribe();
  }

  async desuscribirCanal(channel: RealtimeChannel): Promise<void> {
    await this.supabase.removeChannel(channel);
  }

  guardarPartidoReciente(partido: PartidoReciente): void {
    try {
      const actuales = this.obtenerPartidosRecientes().filter(
        (p) => p.codigo !== partido.codigo
      );
      const actualizados = [partido, ...actuales].slice(0, 5);
      localStorage.setItem(STORAGE_KEY_RECIENTES, JSON.stringify(actualizados));
    } catch {
      // Ignorar errores de localStorage (modo privado o cuota)
    }
  }

  obtenerPartidosRecientes(): PartidoReciente[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_RECIENTES);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }
}
