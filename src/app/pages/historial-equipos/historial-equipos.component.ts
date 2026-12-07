import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { Jugador, Partido, SupabaseService } from '../../services/supabase.service';

interface TorneoEquipoDetalle {
  codigo: string;
  titulo: string;
  fecha: string;
  puesto: string;
  equipo?: string;
}

interface JugadorGlobalStats {
  clave: string;
  nombre: string;
  torneos: number;
  equipos: string[];
  titulos: number;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  efectividad: number;
  detalleTorneos: TorneoEquipoDetalle[];
}

interface EquipoGlobalStats {
  equipo: string;
  torneos: number;
  titulos: number;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  gf: number;
  gc: number;
  dg: number;
  efectividad: number;
  detalleTorneos: TorneoEquipoDetalle[];
}

type OrdenColumna = 'equipo' | 'torneos' | 'titulos' | 'pj' | 'pg' | 'gf' | 'dg' | 'efectividad';

@Component({
  selector: 'app-historial-equipos',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="mx-auto flex min-h-dvh w-full max-w-2xl flex-col px-4 py-6 pb-12">
      <header class="mb-4 flex items-center justify-between gap-3">
        <div>
          <h1 class="text-xl font-bold text-white">📊 Historial Global</h1>
          <p class="text-xs text-slate-400">
            Estadísticas acumuladas de equipos y jugadores (Solo lectura)
          </p>
        </div>
        <a
          routerLink="/nuevo"
          class="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800"
        >
          ← Inicio
        </a>
      </header>

      <nav class="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
        <button
          type="button"
          (click)="pestana.set('equipos')"
          [class]="
            pestana() === 'equipos'
              ? 'rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 shadow'
              : 'rounded-lg py-2 text-xs font-medium text-slate-400 hover:text-white'
          "
        >
          🛡️ Equipos
        </button>
        <button
          type="button"
          (click)="pestana.set('jugadores')"
          [class]="
            pestana() === 'jugadores'
              ? 'rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 shadow'
              : 'rounded-lg py-2 text-xs font-medium text-slate-400 hover:text-white'
          "
        >
          🏃 Jugadores
        </button>
        <button
          type="button"
          (click)="pestana.set('goleadores')"
          [class]="
            pestana() === 'goleadores'
              ? 'rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 shadow'
              : 'rounded-lg py-2 text-xs font-medium text-slate-400 hover:text-white'
          "
        >
          ⚽ Goleadores
        </button>
      </nav>

      @if (cargando()) {
        <div class="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-slate-400">
          <span class="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent"></span>
          <p class="text-sm">Cargando historial...</p>
        </div>
      } @else if (errorMsg()) {
        <div class="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-300">
          {{ errorMsg() }}
        </div>
      } @else if (pestana() === 'goleadores') {
        @if (goleadoresGlobales().length === 0) {
          <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center text-sm text-slate-400">
            Aún no hay goles ni tarjetas registradas en los partidos.
          </div>
        } @else {
          <div class="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/90 p-3 shadow-lg">
            <table class="w-full text-left text-xs">
              <thead>
                <tr class="border-b border-slate-800 text-slate-400">
                  <th class="py-2 pr-2">#</th>
                  <th class="py-2 pr-2">Jugador</th>
                  <th class="px-1.5 py-2">Equipos</th>
                  <th class="px-1.5 py-2 text-center">⚽</th>
                  <th class="px-1.5 py-2 text-center">🟨</th>
                  <th class="pl-1.5 py-2 text-center">🟥</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                @for (g of goleadoresGlobales(); track g.clave; let pos = $index) {
                  <tr>
                    <td class="py-2 pr-2 text-slate-400">{{ pos + 1 }}</td>
                    <td class="py-2 pr-2 font-semibold text-white">{{ g.nombre }}</td>
                    <td class="px-1.5 py-2 text-slate-300">{{ g.equipos.join(', ') }}</td>
                    <td class="px-1.5 py-2 text-center font-bold text-emerald-400">{{ g.goles }}</td>
                    <td class="px-1.5 py-2 text-center text-amber-300">{{ g.amarillas }}</td>
                    <td class="pl-1.5 py-2 text-center text-rose-400">{{ g.rojas }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      } @else if (pestana() === 'jugadores') {
        <div class="mb-3">
          <input
            type="text"
            [ngModel]="busquedaJugador()"
            (ngModelChange)="busquedaJugador.set($event)"
            placeholder="🔍 Buscar jugador por nombre..."
            class="w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        @if (jugadoresOrdenados().length === 0) {
          <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center text-sm text-slate-400">
            No se encontraron jugadores con ese criterio.
          </div>
        } @else {
          <div class="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/90 p-3 shadow-lg">
            <table class="w-full min-w-[580px] text-left text-xs">
              <thead>
                <tr class="border-b border-slate-800 text-slate-400">
                  <th class="py-2 pr-2">Jugador</th>
                  <th class="px-1.5 py-2 text-center">Torneos</th>
                  <th class="px-1.5 py-2">Equipos</th>
                  <th class="px-1.5 py-2 text-center">🏆</th>
                  <th class="px-1.5 py-2 text-center">PJ</th>
                  <th class="px-1.5 py-2 text-center">PG</th>
                  <th class="px-1.5 py-2 text-center">PE</th>
                  <th class="px-1.5 py-2 text-center">PP</th>
                  <th class="pl-1.5 py-2 text-right">% Efec.</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                @for (jug of jugadoresOrdenados(); track jug.clave) {
                  <tr
                    (click)="toggleExpandirJugador(jug.clave)"
                    class="cursor-pointer transition hover:bg-slate-800/50"
                  >
                    <td class="py-2.5 pr-2 font-semibold text-white">
                      {{ jug.nombre }}
                      <span class="ml-1 text-[10px] text-slate-500">
                        {{ expandidoJugador() === jug.clave ? '▲' : '▼' }}
                      </span>
                    </td>
                    <td class="px-1.5 py-2.5 text-center text-slate-300">{{ jug.torneos }}</td>
                    <td class="px-1.5 py-2.5 text-slate-300">{{ jug.equipos.join(', ') }}</td>
                    <td class="px-1.5 py-2.5 text-center font-bold text-amber-400">{{ jug.titulos }}</td>
                    <td class="px-1.5 py-2.5 text-center text-slate-300">{{ jug.pj }}</td>
                    <td class="px-1.5 py-2.5 text-center text-emerald-400">{{ jug.pg }}</td>
                    <td class="px-1.5 py-2.5 text-center text-slate-400">{{ jug.pe }}</td>
                    <td class="px-1.5 py-2.5 text-center text-rose-400">{{ jug.pp }}</td>
                    <td class="pl-1.5 py-2.5 text-right font-semibold text-emerald-300">
                      {{ jug.efectividad | number: '1.0-1' }}%
                    </td>
                  </tr>

                  @if (expandidoJugador() === jug.clave) {
                    <tr class="bg-slate-950/70">
                      <td colspan="9" class="px-3 py-2.5">
                        <p class="mb-1.5 text-[11px] font-semibold uppercase text-slate-400">
                          Participaciones de {{ jug.nombre }}:
                        </p>
                        <div class="flex flex-wrap gap-2">
                          @for (t of jug.detalleTorneos; track t.codigo + t.equipo) {
                            <a
                              [routerLink]="['/p', t.codigo]"
                              class="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] hover:border-emerald-500/40"
                            >
                              <span class="font-semibold text-white">{{ t.titulo }}</span>
                              <span class="ml-1 text-slate-400">• Eq. {{ t.equipo }}</span>
                              <span class="ml-1.5 text-emerald-400">({{ t.puesto }})</span>
                            </a>
                          }
                        </div>
                      </td>
                    </tr>
                  }
                }
              </tbody>
            </table>
          </div>
        }
      } @else if (equiposOrdenados().length === 0) {
        <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center text-sm text-slate-400">
          Aún no hay partidos registrados con encuentros en Supabase.
        </div>
      } @else {
        <div class="overflow-x-auto rounded-2xl border border-slate-800 bg-slate-900/90 p-3 shadow-lg">
          <table class="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr class="border-b border-slate-800 text-slate-400">
                <th class="cursor-pointer py-2 pr-2 hover:text-white" (click)="ordenarPor('equipo')">
                  Equipo
                </th>
                <th class="cursor-pointer px-1.5 py-2 text-center hover:text-white" (click)="ordenarPor('torneos')">
                  Torneos
                </th>
                <th class="cursor-pointer px-1.5 py-2 text-center hover:text-white" (click)="ordenarPor('titulos')">
                  🏆
                </th>
                <th class="cursor-pointer px-1.5 py-2 text-center hover:text-white" (click)="ordenarPor('pj')">
                  PJ
                </th>
                <th class="cursor-pointer px-1.5 py-2 text-center hover:text-white" (click)="ordenarPor('pg')">
                  PG
                </th>
                <th class="px-1.5 py-2 text-center">PE</th>
                <th class="px-1.5 py-2 text-center">PP</th>
                <th class="cursor-pointer px-1.5 py-2 text-center hover:text-white" (click)="ordenarPor('gf')">
                  GF
                </th>
                <th class="px-1.5 py-2 text-center">GC</th>
                <th class="cursor-pointer px-1.5 py-2 text-center hover:text-white" (click)="ordenarPor('dg')">
                  DG
                </th>
                <th class="cursor-pointer pl-1.5 py-2 text-right hover:text-white" (click)="ordenarPor('efectividad')">
                  % Efec.
                </th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800/70">
              @for (item of equiposOrdenados(); track item.equipo) {
                <tr
                  (click)="toggleExpandir(item.equipo)"
                  class="cursor-pointer transition hover:bg-slate-800/50"
                >
                  <td class="py-2.5 pr-2 font-semibold text-white">
                    Eq. {{ item.equipo }}
                    <span class="ml-1 text-[10px] text-slate-500">
                      {{ expandido() === item.equipo ? '▲' : '▼' }}
                    </span>
                  </td>
                  <td class="px-1.5 py-2.5 text-center text-slate-300">{{ item.torneos }}</td>
                  <td class="px-1.5 py-2.5 text-center font-bold text-amber-400">{{ item.titulos }}</td>
                  <td class="px-1.5 py-2.5 text-center text-slate-300">{{ item.pj }}</td>
                  <td class="px-1.5 py-2.5 text-center text-emerald-400">{{ item.pg }}</td>
                  <td class="px-1.5 py-2.5 text-center text-slate-400">{{ item.pe }}</td>
                  <td class="px-1.5 py-2.5 text-center text-rose-400">{{ item.pp }}</td>
                  <td class="px-1.5 py-2.5 text-center text-slate-300">{{ item.gf }}</td>
                  <td class="px-1.5 py-2.5 text-center text-slate-300">{{ item.gc }}</td>
                  <td class="px-1.5 py-2.5 text-center text-slate-300">{{ item.dg }}</td>
                  <td class="pl-1.5 py-2.5 text-right font-semibold text-emerald-300">
                    {{ item.efectividad | number: '1.0-1' }}%
                  </td>
                </tr>

                @if (expandido() === item.equipo) {
                  <tr class="bg-slate-950/70">
                    <td colspan="11" class="px-3 py-2.5">
                      <p class="mb-1.5 text-[11px] font-semibold uppercase text-slate-400">
                        Torneos jugados por Eq. {{ item.equipo }}:
                      </p>
                      <div class="flex flex-wrap gap-2">
                        @for (t of item.detalleTorneos; track t.codigo) {
                          <a
                            [routerLink]="['/p', t.codigo]"
                            class="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[11px] hover:border-emerald-500/40"
                          >
                            <span class="font-semibold text-white">{{ t.titulo }}</span>
                            <span class="ml-1.5 text-emerald-400">({{ t.puesto }})</span>
                          </a>
                        }
                      </div>
                    </td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      }
    </main>
  `,
})
export class HistorialEquiposComponent implements OnInit {
  private readonly supabase = inject(SupabaseService);

  readonly cargando = signal(true);
  readonly errorMsg = signal<string | null>(null);
  readonly partidos = signal<Partido[]>([]);
  readonly todosJugadores = signal<Jugador[]>([]);
  readonly pestana = signal<'equipos' | 'jugadores' | 'goleadores'>('equipos');
  readonly busquedaJugador = signal('');
  readonly expandido = signal<string | null>(null);
  readonly expandidoJugador = signal<string | null>(null);
  readonly columnaOrden = signal<OrdenColumna>('titulos');
  readonly ordenAsc = signal(false);

  private normalizarTexto(texto: string): string {
    return texto
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase();
  }

  readonly goleadoresGlobales = computed(() => {
    const mapa = new Map<
      string,
      { clave: string; nombre: string; equipos: string[]; goles: number; amarillas: number; rojas: number }
    >();

    for (const p of this.partidos()) {
      for (const enc of p.torneo_config?.encuentros ?? []) {
        for (const ev of enc.eventos ?? []) {
          const clave = this.normalizarTexto(ev.jugadorNombre);
          if (!clave) continue;
          if (!mapa.has(clave)) {
            mapa.set(clave, {
              clave,
              nombre: ev.jugadorNombre.trim(),
              equipos: [],
              goles: 0,
              amarillas: 0,
              rojas: 0,
            });
          }
          const item = mapa.get(clave)!;
          if (!item.equipos.includes(ev.equipo)) item.equipos.push(ev.equipo);
          if (ev.tipo === 'gol') item.goles++;
          else if (ev.tipo === 'amarilla') item.amarillas++;
          else if (ev.tipo === 'roja') item.rojas++;
        }
      }
    }

    return Array.from(mapa.values()).sort(
      (a, b) => b.goles - a.goles || a.rojas - b.rojas || a.amarillas - b.amarillas || a.nombre.localeCompare(b.nombre)
    );
  });

  readonly jugadoresOrdenados = computed<JugadorGlobalStats[]>(() => {
    const partidosMap = new Map(this.partidos().map((p) => [p.id, p]));
    const mapa = new Map<string, JugadorGlobalStats>();

    for (const j of this.todosJugadores()) {
      const p = partidosMap.get(j.partido_id);
      if (!p || !j.equipo || j.equipo === 'COMODIN') continue;

      const clave = this.normalizarTexto(j.nombre);
      if (!clave) continue;

      if (!mapa.has(clave)) {
        mapa.set(clave, {
          clave,
          nombre: j.nombre.trim(),
          torneos: 0,
          equipos: [],
          titulos: 0,
          pj: 0,
          pg: 0,
          pe: 0,
          pp: 0,
          efectividad: 0,
          detalleTorneos: [],
        });
      }

      const stat = mapa.get(clave)!;
      const eqNorm = j.equipo.trim().toUpperCase();
      stat.torneos++;
      if (!stat.equipos.includes(eqNorm)) stat.equipos.push(eqNorm);

      const encuentros = p.torneo_config?.encuentros ?? [];
      for (const enc of encuentros) {
        if (enc.equipoA === 'BYE' || enc.equipoB === 'BYE' || !enc.ganador) continue;
        const aNorm = enc.equipoA.trim().toUpperCase();
        const bNorm = enc.equipoB.trim().toUpperCase();
        if (aNorm !== eqNorm && bNorm !== eqNorm) continue;

        stat.pj++;
        if (enc.ganador === 'EMPATE') {
          stat.pe++;
        } else if (enc.ganador.trim().toUpperCase() === eqNorm) {
          stat.pg++;
        } else {
          stat.pp++;
        }
      }

      const campeonBracket = p.torneo_config?.bracket?.campeon?.trim().toUpperCase();
      const esCampeon = campeonBracket === eqNorm;
      if (esCampeon) stat.titulos++;

      stat.detalleTorneos.push({
        codigo: p.codigo,
        titulo: p.titulo,
        fecha: p.fecha_hora,
        equipo: eqNorm,
        puesto: esCampeon ? '🏆 Campeón' : 'Participó',
      });
    }

    const q = this.normalizarTexto(this.busquedaJugador());
    return Array.from(mapa.values())
      .map((s) => ({
        ...s,
        efectividad: s.pj > 0 ? (s.pg / s.pj) * 100 : 0,
      }))
      .filter((s) => !q || s.clave.includes(q))
      .sort((a, b) => b.titulos - a.titulos || b.pg - a.pg || a.nombre.localeCompare(b.nombre));
  });

  readonly equiposOrdenados = computed<EquipoGlobalStats[]>(() => {
    const mapa = new Map<string, EquipoGlobalStats>();
    const ensure = (eq: string) => {
      const norm = eq.trim().toUpperCase();
      if (!mapa.has(norm)) {
        mapa.set(norm, {
          equipo: norm,
          torneos: 0,
          titulos: 0,
          pj: 0,
          pg: 0,
          pe: 0,
          pp: 0,
          gf: 0,
          gc: 0,
          dg: 0,
          efectividad: 0,
          detalleTorneos: [],
        });
      }
      return mapa.get(norm)!;
    };

    for (const p of this.partidos()) {
      const cfg = p.torneo_config;
      const encuentros = cfg?.encuentros ?? [];
      if (encuentros.length === 0) continue;

      const equiposEnTorneo = new Set<string>();
      for (const enc of encuentros) {
        if (enc.equipoA === 'BYE' || enc.equipoB === 'BYE') continue;
        equiposEnTorneo.add(enc.equipoA.trim().toUpperCase());
        equiposEnTorneo.add(enc.equipoB.trim().toUpperCase());
        if (!enc.ganador) continue;

        const a = ensure(enc.equipoA);
        const b = ensure(enc.equipoB);
        const gA = Number(enc.golesA ?? 0);
        const gB = Number(enc.golesB ?? 0);

        a.pj++;
        b.pj++;
        a.gf += gA;
        a.gc += gB;
        b.gf += gB;
        b.gc += gA;

        if (enc.ganador === 'EMPATE') {
          a.pe++;
          b.pe++;
        } else if (enc.ganador.trim().toUpperCase() === a.equipo) {
          a.pg++;
          b.pp++;
        } else if (enc.ganador.trim().toUpperCase() === b.equipo) {
          b.pg++;
          a.pp++;
        }
      }

      const campeonBracket = cfg?.bracket?.campeon?.trim().toUpperCase();
      const elim = cfg?.gruposActivos
        ? encuentros.filter((e) => !e.grupo)
        : cfg?.modalidad === 'eliminatorias'
          ? encuentros
          : [];
      const maxRonda = elim.length > 0 ? Math.max(...elim.map((e) => e.ronda ?? 1)) : 0;
      const finalEnc = elim.filter((e) => (e.ronda ?? 1) === maxRonda);
      const campeonElim =
        finalEnc.length === 1 && finalEnc[0].ganador && finalEnc[0].ganador !== 'EMPATE'
          ? finalEnc[0].ganador.trim().toUpperCase()
          : null;
      const campeon = campeonBracket ?? campeonElim;

      for (const eq of equiposEnTorneo) {
        const stat = ensure(eq);
        stat.torneos++;
        const esCampeon = campeon === eq;
        if (esCampeon) stat.titulos++;
        stat.detalleTorneos.push({
          codigo: p.codigo,
          titulo: p.titulo,
          fecha: p.fecha_hora,
          puesto: esCampeon ? '🏆 Campeón' : 'Participó',
        });
      }
    }

    const lista = Array.from(mapa.values()).map((s) => ({
      ...s,
      dg: s.gf - s.gc,
      efectividad: s.pj > 0 ? (s.pg / s.pj) * 100 : 0,
    }));

    const col = this.columnaOrden();
    const dir = this.ordenAsc() ? 1 : -1;
    return lista.sort((a, b) => {
      if (col === 'equipo') return a.equipo.localeCompare(b.equipo) * dir;
      return ((a[col] as number) - (b[col] as number)) * dir || b.pg - a.pg;
    });
  });

  async ngOnInit(): Promise<void> {
    try {
      const [partidos, jugadores] = await Promise.all([
        this.supabase.listarPartidos(),
        this.supabase.listarTodosJugadores(),
      ]);
      this.partidos.set(partidos);
      this.todosJugadores.set(jugadores);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo cargar el historial.';
      this.errorMsg.set(msg);
    } finally {
      this.cargando.set(false);
    }
  }

  ordenarPor(col: OrdenColumna): void {
    if (this.columnaOrden() === col) {
      this.ordenAsc.update((v) => !v);
    } else {
      this.columnaOrden.set(col);
      this.ordenAsc.set(col === 'equipo');
    }
  }

  toggleExpandir(equipo: string): void {
    this.expandido.update((curr) => (curr === equipo ? null : equipo));
  }

  toggleExpandirJugador(clave: string): void {
    this.expandidoJugador.update((curr) => (curr === clave ? null : clave));
  }
}
