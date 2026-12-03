import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { RealtimeChannel } from '@supabase/supabase-js';
import {
  Encuentro,
  Jugador,
  Partido,
  ReglasDisciplina,
  SupabaseService,
  TarjetaRegistro,
  TorneoConfig,
} from '../../services/supabase.service';

type Pestana = 'lista' | 'equipos' | 'caja';
type Modalidad = 'triangular' | 'eliminatorias' | 'puntos';

interface EquipoGrupo {
  codigo: string;
  jugadores: Jugador[];
  nivelTotal: number;
  nivelPromedio: number;
  arqueros: number;
}

interface TablaPosicion {
  equipo: string;
  pj: number;
  pg: number;
  pe: number;
  pp: number;
  gf: number;
  gc: number;
  dg: number;
  pts: number;
}

interface ResumenDisciplina {
  jugador: Jugador;
  amarillas: number;
  rojas: number;
  partidosSuspendido: number;
}

const DEFAULT_REGLAS_DISCIPLINA: ReglasDisciplina = {
  amarillasParaSuspension: 2,
  rojasParaSuspension: 1,
};

const DEFAULT_TORNEO_CONFIG: TorneoConfig = {
  modalidad: 'triangular',
  duracionMinutos: 10,
  gruposActivos: false,
  cantidadGrupos: 2,
  asignacionGrupos: {},
  encuentros: [],
  tarjetas: [],
  reglasDisciplina: { ...DEFAULT_REGLAS_DISCIPLINA },
};

@Component({
  selector: 'app-partido-detalle',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  template: `
    <main class="mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 py-5 pb-12">
      @if (cargando()) {
        <div class="flex flex-1 flex-col items-center justify-center gap-3 py-20 text-slate-400">
          <span class="h-8 w-8 animate-spin rounded-full border-2 border-emerald-500 border-t-transparent"></span>
          <p class="text-sm">Cargando partido...</p>
        </div>
      } @else if (errorMsg() && !partido()) {
        <div class="my-auto rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
          <p class="text-base font-semibold text-rose-300">{{ errorMsg() }}</p>
          <a
            routerLink="/nuevo"
            class="mt-4 inline-block rounded-xl bg-slate-800 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Crear un nuevo partido
          </a>
        </div>
      } @else if (partido(); as p) {
        <!-- Cabecera del partido -->
        <header class="mb-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 shadow-lg">
          <div class="flex items-start justify-between gap-3">
            <div>
              <span
                class="inline-flex items-center rounded-lg bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold tracking-wider text-emerald-400 ring-1 ring-emerald-500/30"
              >
                CÓDIGO: {{ p.codigo }}
              </span>
              <h1 class="mt-2 text-xl font-bold text-white">{{ p.titulo }}</h1>
            </div>
            <a
              routerLink="/nuevo"
              class="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:border-slate-600 hover:text-white"
            >
              + Nuevo
            </a>
          </div>

          <div class="mt-3 space-y-1 text-sm text-slate-300">
            <p>📍 {{ p.cancha }}</p>
            <p>🗓️ {{ formatearFecha(p.fecha_hora) }}</p>
          </div>

          <div class="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              (click)="copiarEnlace()"
              class="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-medium text-white transition hover:bg-slate-800"
            >
              {{ copiado() === 'enlace' ? '✅ Enlace copiado' : '🔗 Copiar enlace' }}
            </button>
            <button
              type="button"
              (click)="compartirConvocatoriaWhatsApp()"
              class="flex items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              📲 Convocar WhatsApp
            </button>
          </div>
        </header>

        @if (errorMsg()) {
          <div
            class="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
          >
            {{ errorMsg() }}
          </div>
        }

        <!-- Pestañas -->
        <nav class="mb-4 grid grid-cols-3 gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            (click)="pestanaActiva.set('lista')"
            [class]="
              pestanaActiva() === 'lista'
                ? 'rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 shadow'
                : 'rounded-lg py-2 text-xs font-medium text-slate-400 hover:text-white'
            "
          >
            Lista ({{ jugadores().length }})
          </button>
          <button
            type="button"
            (click)="pestanaActiva.set('equipos')"
            [class]="
              pestanaActiva() === 'equipos'
                ? 'rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 shadow'
                : 'rounded-lg py-2 text-xs font-medium text-slate-400 hover:text-white'
            "
          >
            Equipos
          </button>
          <button
            type="button"
            (click)="pestanaActiva.set('caja')"
            [class]="
              pestanaActiva() === 'caja'
                ? 'rounded-lg bg-emerald-500 py-2 text-xs font-semibold text-slate-950 shadow'
                : 'rounded-lg py-2 text-xs font-medium text-slate-400 hover:text-white'
            "
          >
            Caja
          </button>
        </nav>

        <!-- PESTAÑA 1: LISTA -->
        @if (pestanaActiva() === 'lista') {
          <section class="space-y-4">
            <form
              (ngSubmit)="inscribirJugador()"
              class="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4"
            >
              <h2 class="text-sm font-semibold text-white">Inscribirse al partido</h2>

              <input
                type="text"
                name="nombre"
                required
                [ngModel]="nuevoNombre()"
                (ngModelChange)="nuevoNombre.set($event)"
                placeholder="Tu nombre o apodo"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
              />

              <div class="flex items-center justify-between gap-3">
                <div class="flex items-center gap-2">
                  <label for="nivel" class="text-xs font-medium text-slate-400">Nivel:</label>
                  <select
                    id="nivel"
                    name="nivel"
                    [ngModel]="nuevoNivel()"
                    (ngModelChange)="nuevoNivel.set(+$event)"
                    class="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option [value]="1">1 - Principiante</option>
                    <option [value]="2">2 - Casual</option>
                    <option [value]="3">3 - Intermedio</option>
                    <option [value]="4">4 - Bueno</option>
                    <option [value]="5">5 - Crack</option>
                  </select>
                </div>

                <label class="flex cursor-pointer items-center gap-2 text-sm text-slate-300">
                  <input
                    type="checkbox"
                    name="arquero"
                    [ngModel]="nuevoEsArquero()"
                    (ngModelChange)="nuevoEsArquero.set($event)"
                    class="h-4 w-4 rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
                  />
                  🧤 Arquero
                </label>
              </div>

              <button
                type="submit"
                [disabled]="accionCargando()"
                class="w-full rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
              >
                {{ accionCargando() ? 'Guardando...' : 'Anotarme' }}
              </button>
            </form>

            <!-- Aviso dinámico de equipos -->
            <div class="rounded-xl border border-sky-500/30 bg-sky-500/10 px-3.5 py-2.5 text-xs text-sky-200">
              {{ resumenProyeccion() }}
            </div>

            <!-- Lista de inscritos -->
            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="mb-3 flex items-center justify-between">
                <h3 class="text-sm font-semibold text-white">
                  Inscritos ({{ jugadores().length }})
                </h3>
                <button
                  type="button"
                  (click)="compartirListaWhatsApp()"
                  class="text-xs font-medium text-emerald-400 hover:text-emerald-300"
                >
                  📲 Compartir lista
                </button>
              </div>

              @if (jugadores().length === 0) {
                <p class="py-4 text-center text-sm text-slate-500">Aún no hay jugadores inscritos.</p>
              } @else {
                <ul class="divide-y divide-slate-800">
                  @for (j of jugadores(); track j.id; let idx = $index) {
                    <li class="flex items-center justify-between py-2.5">
                      <div class="flex items-center gap-2.5">
                        <span class="w-5 text-xs font-mono text-slate-500">{{ idx + 1 }}.</span>
                        <div>
                          <p class="text-sm font-medium text-white">
                            {{ j.nombre }}
                            @if (j.es_arquero) {
                              <span class="ml-1 text-xs" title="Arquero">🧤</span>
                            }
                            @if (j.equipo) {
                              <span
                                class="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400"
                              >
                                {{ j.equipo === 'COMODIN' ? 'Comodín' : 'Eq. ' + j.equipo }}
                              </span>
                            }
                          </p>
                          <p class="text-xs text-slate-400">Nivel {{ j.nivel }}/5</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        (click)="eliminarJugador(j.id)"
                        [disabled]="accionCargando()"
                        class="rounded-lg px-2 py-1 text-xs text-rose-400 hover:bg-rose-500/10"
                        title="Quitar jugador"
                      >
                        Quitar
                      </button>
                    </li>
                  }
                </ul>
              }
            </div>
          </section>
        }

        <!-- PESTAÑA 2: EQUIPOS -->
        @if (pestanaActiva() === 'equipos') {
          <section class="space-y-4">
            <!-- Configuración de modalidad, duración y grupos -->
            <div class="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
              <div class="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  (click)="cambiarModalidad('triangular')"
                  [class]="
                    torneoConfig().modalidad === 'triangular'
                      ? 'rounded-xl bg-emerald-500/20 px-2 py-2 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/50'
                      : 'rounded-xl border border-slate-800 bg-slate-950 px-2 py-2 text-[11px] font-medium text-slate-400 hover:text-white'
                  "
                >
                  🔄 Triangular
                </button>
                <button
                  type="button"
                  (click)="cambiarModalidad('eliminatorias')"
                  [class]="
                    torneoConfig().modalidad === 'eliminatorias'
                      ? 'rounded-xl bg-emerald-500/20 px-2 py-2 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/50'
                      : 'rounded-xl border border-slate-800 bg-slate-950 px-2 py-2 text-[11px] font-medium text-slate-400 hover:text-white'
                  "
                >
                  🏆 Eliminatorias
                </button>
                <button
                  type="button"
                  (click)="cambiarModalidad('puntos')"
                  [class]="
                    torneoConfig().modalidad === 'puntos'
                      ? 'rounded-xl bg-emerald-500/20 px-2 py-2 text-[11px] font-semibold text-emerald-300 ring-1 ring-emerald-500/50'
                      : 'rounded-xl border border-slate-800 bg-slate-950 px-2 py-2 text-[11px] font-medium text-slate-400 hover:text-white'
                  "
                >
                  📊 Por Puntos
                </button>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                <label class="flex items-center gap-2 text-slate-300">
                  <span>⏱️ Min/partido:</span>
                  <input
                    type="number"
                    min="5"
                    max="60"
                    [ngModel]="torneoConfig().duracionMinutos"
                    (ngModelChange)="cambiarDuracion(+$event)"
                    class="w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-center text-xs text-white focus:border-emerald-500 focus:outline-none"
                  />
                </label>

                <label class="flex cursor-pointer items-center gap-2 text-slate-300">
                  <input
                    type="checkbox"
                    [ngModel]="torneoConfig().gruposActivos"
                    (ngModelChange)="toggleGrupos($event)"
                    class="h-4 w-4 rounded border-slate-600 bg-slate-950 text-emerald-500 focus:ring-emerald-500"
                  />
                  Jugar por grupos
                </label>
              </div>

              @if (torneoConfig().gruposActivos) {
                <div class="flex items-center justify-between gap-2 border-t border-slate-800 pt-2.5 text-xs">
                  <label class="flex items-center gap-2 text-slate-300">
                    <span>Cantidad de grupos:</span>
                    <select
                      [ngModel]="torneoConfig().cantidadGrupos"
                      (ngModelChange)="cambiarCantidadGrupos(+$event)"
                      class="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option [value]="2">2 (A, B)</option>
                      <option [value]="3">3 (A, B, C)</option>
                      <option [value]="4">4 (A, B, C, D)</option>
                    </select>
                  </label>
                  <button
                    type="button"
                    (click)="autoAsignarGrupos()"
                    [disabled]="equiposFormados().length === 0"
                    class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-slate-700 disabled:opacity-50"
                  >
                    Auto-asignar grupos
                  </button>
                </div>
              }
            </div>

            <div class="flex gap-2">
              <button
                type="button"
                (click)="armarEquiposEquilibrados()"
                [disabled]="accionCargando() || jugadores().length < 2"
                class="flex-1 rounded-xl bg-emerald-500 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
              >
                ⚖️ Armar Equipos
              </button>
              <button
                type="button"
                (click)="copiarEquiposWhatsApp()"
                [disabled]="equiposFormados().length === 0"
                class="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-medium text-white hover:bg-slate-700 disabled:opacity-50"
              >
                {{ copiado() === 'equipos' ? '✅ Copiado' : '📋 WhatsApp' }}
              </button>
            </div>

            @if (equiposFormados().length === 0) {
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center text-sm text-slate-400">
                Presiona "Armar Equipos" para repartir a los {{ jugadores().length }} inscritos en equipos de {{ tamanoPorEquipo() }} jugadores.
              </div>
            } @else {
              <!-- Tarjetas de equipos con movimiento manual y grupo -->
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                @for (eq of equiposFormados(); track eq.codigo) {
                  <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
                    <div class="mb-2 flex items-center justify-between gap-2">
                      <div>
                        <h3 class="font-bold text-white">Equipo {{ eq.codigo }} ({{ eq.jugadores.length }})</h3>
                        <p class="text-[11px] text-slate-400">
                          Prom: {{ eq.nivelPromedio | number: '1.1-1' }} • Total: {{ eq.nivelTotal }} • 🧤 {{ eq.arqueros }}
                        </p>
                      </div>

                      @if (torneoConfig().gruposActivos) {
                        <select
                          [ngModel]="torneoConfig().asignacionGrupos[eq.codigo] || 'A'"
                          (ngModelChange)="asignarEquipoAGrupo(eq.codigo, $event)"
                          class="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-semibold text-emerald-300 focus:border-emerald-500 focus:outline-none"
                        >
                          @for (g of gruposDisponibles(); track g) {
                            <option [value]="g">Grupo {{ g }}</option>
                          }
                        </select>
                      }
                    </div>

                    <ul class="space-y-1.5">
                      @for (j of eq.jugadores; track j.id) {
                        <li class="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-xs">
                          <span class="truncate text-white">
                            {{ j.nombre }}
                            @if (j.es_arquero) {
                              <span>🧤</span>
                            }
                            <span class="text-slate-500">(N{{ j.nivel }})</span>
                            @if (estaSuspendido(j.id)) {
                              <span
                                class="ml-1 rounded bg-rose-500/20 px-1 py-0.5 text-[10px] font-semibold text-rose-300"
                                title="Jugador suspendido para el próximo encuentro"
                              >
                                🚫 Susp.
                              </span>
                            }
                          </span>
                          <select
                            [ngModel]="j.equipo"
                            (ngModelChange)="moverJugador(j, $event)"
                            [disabled]="accionCargando()"
                            class="shrink-0 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-300 focus:border-emerald-500 focus:outline-none"
                          >
                            @for (dest of opcionesDestino(); track dest) {
                              <option [value]="dest">
                                {{ dest === 'COMODIN' ? 'Banca' : 'Eq. ' + dest }}
                              </option>
                            }
                          </select>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>

              <!-- Comodines -->
              @if (comodines().length > 0) {
                <div class="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-3.5">
                  <h3 class="mb-2 text-sm font-bold text-amber-300">
                    🪑 Banca / Comodín ({{ comodines().length }})
                  </h3>
                  <ul class="space-y-1.5">
                    @for (j of comodines(); track j.id) {
                      <li class="flex items-center justify-between gap-2 rounded-lg bg-slate-950/70 px-2.5 py-1.5 text-xs">
                        <span class="truncate text-slate-200">
                          {{ j.nombre }}
                          @if (j.es_arquero) {
                            <span>🧤</span>
                          }
                          <span class="text-slate-500">(N{{ j.nivel }})</span>
                        </span>
                        <select
                          [ngModel]="j.equipo"
                          (ngModelChange)="moverJugador(j, $event)"
                          [disabled]="accionCargando()"
                          class="shrink-0 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-[11px] text-slate-300 focus:border-emerald-500 focus:outline-none"
                        >
                          @for (dest of opcionesDestino(); track dest) {
                            <option [value]="dest">
                              {{ dest === 'COMODIN' ? 'Banca' : 'Eq. ' + dest }}
                            </option>
                          }
                        </select>
                      </li>
                    }
                  </ul>
                </div>
              }

              <!-- Fixture y Registro de Ganadores en Vivo -->
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <h3 class="text-sm font-bold text-white">📅 Fixture y Ganadores</h3>
                  <button
                    type="button"
                    (click)="generarFixture()"
                    class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-slate-700"
                  >
                    {{ torneoConfig().encuentros.length > 0 ? 'Regenerar fixture' : 'Generar fixture' }}
                  </button>
                </div>

                @if (torneoConfig().encuentros.length === 0) {
                  <p class="text-xs text-slate-400">
                    Presiona "Generar fixture" para crear los cruces con horarios desde {{ formatearHora(p.fecha_hora) }}.
                  </p>
                } @else {
                  <ul class="space-y-2.5">
                    @for (enc of torneoConfig().encuentros; track enc.id; let idx = $index) {
                      <li class="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
                        <div class="mb-2 flex items-center justify-between text-[11px] text-slate-400">
                          <span class="font-semibold text-emerald-400">
                            ⏰ {{ calcularHoraEncuentro(p.fecha_hora, idx) }}
                          </span>
                          @if (enc.grupo) {
                            <span class="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                              Grupo {{ enc.grupo }}
                            </span>
                          }
                        </div>

                        <div class="mb-2 flex items-center justify-center gap-2">
                          <span class="text-xs font-semibold text-slate-300">Eq. {{ enc.equipoA }}</span>
                          <input
                            type="number"
                            min="0"
                            [ngModel]="enc.golesA ?? ''"
                            (ngModelChange)="actualizarGoles(enc.id, 'A', $event)"
                            placeholder="0"
                            class="w-12 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-xs font-bold text-white focus:border-emerald-500 focus:outline-none"
                          />
                          <span class="text-xs text-slate-500">-</span>
                          <input
                            type="number"
                            min="0"
                            [ngModel]="enc.golesB ?? ''"
                            (ngModelChange)="actualizarGoles(enc.id, 'B', $event)"
                            placeholder="0"
                            class="w-12 rounded-lg border border-slate-700 bg-slate-900 px-1.5 py-1 text-center text-xs font-bold text-white focus:border-emerald-500 focus:outline-none"
                          />
                          <span class="text-xs font-semibold text-slate-300">Eq. {{ enc.equipoB }}</span>
                        </div>

                        <div class="grid grid-cols-3 items-center gap-1.5">
                          <button
                            type="button"
                            (click)="registrarGanador(enc.id, enc.equipoA)"
                            [class]="
                              enc.ganador === enc.equipoA
                                ? 'rounded-lg bg-emerald-500 px-2 py-1.5 text-xs font-bold text-slate-950'
                                : 'rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-medium text-white hover:border-emerald-500/50'
                            "
                          >
                            Eq. {{ enc.equipoA }}
                          </button>

                          <button
                            type="button"
                            (click)="registrarGanador(enc.id, 'EMPATE')"
                            [class]="
                              enc.ganador === 'EMPATE'
                                ? 'rounded-lg bg-amber-400 px-2 py-1.5 text-[11px] font-bold text-slate-950'
                                : 'rounded-lg border border-slate-800 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-400 hover:text-white'
                            "
                          >
                            Empate
                          </button>

                          <button
                            type="button"
                            (click)="registrarGanador(enc.id, enc.equipoB)"
                            [class]="
                              enc.ganador === enc.equipoB
                                ? 'rounded-lg bg-emerald-500 px-2 py-1.5 text-xs font-bold text-slate-950'
                                : 'rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs font-medium text-white hover:border-emerald-500/50'
                            "
                          >
                            Eq. {{ enc.equipoB }}
                          </button>
                        </div>
                      </li>
                    }
                  </ul>

                  <!-- Tabla de Posiciones / Cuadro de Ganadores -->
                  @for (grupoTabla of tablasPorGrupo(); track grupoTabla.titulo) {
                    <div class="mt-3 overflow-x-auto rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3">
                      <h4 class="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                        🏆 {{ grupoTabla.titulo }}
                      </h4>
                      <table class="w-full text-left text-[11px]">
                        <thead>
                          <tr class="border-b border-slate-800 text-slate-400">
                            <th class="py-1 pr-2">#</th>
                            <th class="py-1 pr-2">Eq.</th>
                            <th class="py-1 px-1 text-center">PJ</th>
                            <th class="py-1 px-1 text-center">PG</th>
                            <th class="py-1 px-1 text-center">PE</th>
                            <th class="py-1 px-1 text-center">PP</th>
                            <th class="py-1 px-1 text-center">GF</th>
                            <th class="py-1 px-1 text-center">GC</th>
                            <th class="py-1 px-1 text-center">DG</th>
                            <th class="py-1 pl-1 text-right font-bold text-emerald-300">PTS</th>
                          </tr>
                        </thead>
                        <tbody class="divide-y divide-slate-800/60">
                          @for (fila of grupoTabla.filas; track fila.equipo; let pos = $index) {
                            <tr>
                              <td class="py-1.5 pr-2 text-slate-400">
                                {{ pos === 0 && fila.pts > 0 ? '🥇' : pos + 1 }}
                              </td>
                              <td class="py-1.5 pr-2 font-semibold text-white">Eq. {{ fila.equipo }}</td>
                              <td class="py-1.5 px-1 text-center text-slate-300">{{ fila.pj }}</td>
                              <td class="py-1.5 px-1 text-center text-slate-300">{{ fila.pg }}</td>
                              <td class="py-1.5 px-1 text-center text-slate-300">{{ fila.pe }}</td>
                              <td class="py-1.5 px-1 text-center text-slate-300">{{ fila.pp }}</td>
                              <td class="py-1.5 px-1 text-center text-slate-300">{{ fila.gf }}</td>
                              <td class="py-1.5 px-1 text-center text-slate-300">{{ fila.gc }}</td>
                              <td class="py-1.5 px-1 text-center text-slate-300">{{ fila.dg }}</td>
                              <td class="py-1.5 pl-1 text-right font-bold text-emerald-400">{{ fila.pts }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    </div>
                  }
                }
              </div>

              <!-- Panel de Disciplina / Sanciones -->
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
                <h3 class="text-sm font-bold text-white">🟨🟥 Disciplina y Sanciones</h3>

                <div class="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <label class="flex items-center gap-1.5">
                    <span>🟨 p/ susp.:</span>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      [ngModel]="reglasDisciplina().amarillasParaSuspension"
                      (ngModelChange)="cambiarReglaDisciplina('amarillas', +$event)"
                      class="w-12 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-center text-xs text-white"
                    />
                  </label>
                  <label class="flex items-center gap-1.5">
                    <span>🟥 p/ susp.:</span>
                    <input
                      type="number"
                      min="1"
                      max="5"
                      [ngModel]="reglasDisciplina().rojasParaSuspension"
                      (ngModelChange)="cambiarReglaDisciplina('rojas', +$event)"
                      class="w-12 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-1 text-center text-xs text-white"
                    />
                  </label>
                </div>

                <div class="flex gap-2">
                  <select
                    [ngModel]="jugadorTarjetaId()"
                    (ngModelChange)="jugadorTarjetaId.set($event)"
                    class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="">Seleccionar jugador...</option>
                    @for (j of jugadores(); track j.id) {
                      <option [value]="j.id">{{ j.nombre }}</option>
                    }
                  </select>
                  <button
                    type="button"
                    (click)="registrarTarjeta('amarilla')"
                    [disabled]="!jugadorTarjetaId()"
                    class="rounded-xl bg-amber-400/20 px-3 py-2 text-xs font-semibold text-amber-300 ring-1 ring-amber-400/40 hover:bg-amber-400/30 disabled:opacity-40"
                  >
                    + 🟨
                  </button>
                  <button
                    type="button"
                    (click)="registrarTarjeta('roja')"
                    [disabled]="!jugadorTarjetaId()"
                    class="rounded-xl bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 ring-1 ring-rose-500/40 hover:bg-rose-500/30 disabled:opacity-40"
                  >
                    + 🟥
                  </button>
                </div>

                @if (resumenDisciplina().length > 0) {
                  <ul class="divide-y divide-slate-800/70">
                    @for (item of resumenDisciplina(); track item.jugador.id) {
                      <li class="flex items-center justify-between py-2 text-xs">
                        <div>
                          <span class="font-medium text-white">{{ item.jugador.nombre }}</span>
                          @if (item.partidosSuspendido > 0) {
                            <span
                              class="ml-2 rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300"
                            >
                              🚫 Suspendido ({{ item.partidosSuspendido }} {{ item.partidosSuspendido === 1 ? 'partido' : 'partidos' }})
                            </span>
                          }
                        </div>
                        <div class="flex items-center gap-2">
                          <span class="text-amber-300">🟨 {{ item.amarillas }}</span>
                          <span class="text-rose-400">🟥 {{ item.rojas }}</span>
                          <button
                            type="button"
                            (click)="limpiarTarjetasJugador(item.jugador.id)"
                            class="text-[11px] text-slate-500 hover:text-rose-400"
                            title="Limpiar tarjetas"
                          >
                            ✕
                          </button>
                        </div>
                      </li>
                    }
                  </ul>
                }
              </div>
            }
          </section>
        }

        <!-- PESTAÑA 3: CAJA -->
        @if (pestanaActiva() === 'caja') {
          <section class="space-y-4">
            <div class="grid grid-cols-3 gap-2">
              <div class="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-center">
                <p class="text-[11px] uppercase text-slate-400">Costo Total</p>
                <p class="mt-1 text-base font-bold text-white">S/ {{ p.costo_total | number: '1.2-2' }}</p>
              </div>
              <div class="rounded-xl border border-slate-800 bg-slate-900/90 p-3 text-center">
                <p class="text-[11px] uppercase text-slate-400">En equipos</p>
                <p class="mt-1 text-base font-bold text-white">{{ jugadoresCaja().length }}</p>
              </div>
              <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center">
                <p class="text-[11px] uppercase text-emerald-300">Cuota c/u</p>
                <p class="mt-1 text-base font-bold text-emerald-400">
                  S/ {{ cuotaPorJugador() | number: '1.2-2' }}
                </p>
              </div>
            </div>

            <p class="text-center text-xs text-slate-400">
              Cálculo: S/ {{ p.costo_total | number: '1.2-2' }} ÷ {{ jugadoresCaja().length || 1 }} jugadores activos
              @if (comodines().length > 0) {
                (excluye {{ comodines().length }} comodín)
              }
            </p>

            @if (p.pin_admin && !adminVerificado()) {
              <div class="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4">
                <p class="mb-2 text-xs font-medium text-amber-200">
                  Ingresa el PIN de administrador para marcar pagos:
                </p>
                <div class="flex gap-2">
                  <input
                    type="password"
                    inputmode="numeric"
                    maxlength="4"
                    [ngModel]="pinIngresado()"
                    (ngModelChange)="pinIngresado.set($event)"
                    placeholder="PIN (4 dígitos)"
                    class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm tracking-widest text-white focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    (click)="verificarPin()"
                    class="rounded-xl bg-amber-400 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                  >
                    Desbloquear
                  </button>
                </div>
              </div>
            }

            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="mb-3 flex items-center justify-between">
                <h3 class="text-sm font-semibold text-white">Control de pagos</h3>
                <span class="text-xs text-slate-400">
                  Pagados: {{ pagadosCount() }}/{{ jugadoresCaja().length }}
                </span>
              </div>

              @if (jugadoresCaja().length === 0) {
                <p class="py-4 text-center text-sm text-slate-500">No hay jugadores registrados aún.</p>
              } @else {
                <ul class="divide-y divide-slate-800">
                  @for (j of jugadoresCaja(); track j.id) {
                    <li class="flex items-center justify-between py-2.5">
                      <span class="text-sm font-medium text-white">
                        {{ j.nombre }}
                        @if (j.equipo && j.equipo !== 'COMODIN') {
                          <span class="ml-1 text-xs text-slate-400">(Eq. {{ j.equipo }})</span>
                        }
                      </span>
                      <button
                        type="button"
                        (click)="togglePago(j)"
                        [disabled]="accionCargando() || (!!p.pin_admin && !adminVerificado())"
                        [class]="
                          j.pagado
                            ? 'rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40'
                            : 'rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 disabled:opacity-50'
                        "
                      >
                        {{ j.pagado ? '✅ Pagado' : '⏳ Pendiente' }}
                      </button>
                    </li>
                  }
                </ul>
              }
            </div>
          </section>
        }
      }
    </main>
  `,
})
export class PartidoDetalleComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly supabase = inject(SupabaseService);

  private canalJugadores: RealtimeChannel | null = null;
  private canalPartido: RealtimeChannel | null = null;

  readonly partido = signal<Partido | null>(null);
  readonly jugadores = signal<Jugador[]>([]);
  readonly cargando = signal(true);
  readonly accionCargando = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly pestanaActiva = signal<Pestana>('lista');
  readonly copiado = signal<'enlace' | 'equipos' | null>(null);
  readonly torneoConfig = signal<TorneoConfig>({ ...DEFAULT_TORNEO_CONFIG });

  // Formulario de inscripción
  readonly nuevoNombre = signal('');
  readonly nuevoNivel = signal(3);
  readonly nuevoEsArquero = signal(false);

  // PIN de administrador en Caja
  readonly adminVerificado = signal(false);
  readonly pinIngresado = signal('');

  // Disciplina
  readonly jugadorTarjetaId = signal('');

  readonly reglasDisciplina = computed(() => ({
    ...DEFAULT_REGLAS_DISCIPLINA,
    ...(this.torneoConfig().reglasDisciplina ?? {}),
  }));

  readonly resumenDisciplina = computed<ResumenDisciplina[]>(() => {
    const tarjetas = this.torneoConfig().tarjetas ?? [];
    if (tarjetas.length === 0) return [];

    const reglas = this.reglasDisciplina();
    const mapa = new Map<string, { amarillas: number; rojas: number }>();

    for (const t of tarjetas) {
      const actual = mapa.get(t.jugadorId) ?? { amarillas: 0, rojas: 0 };
      if (t.tipo === 'amarilla') actual.amarillas++;
      else actual.rojas++;
      mapa.set(t.jugadorId, actual);
    }

    const jugadoresMap = new Map(this.jugadores().map((j) => [j.id, j]));
    const resultado: ResumenDisciplina[] = [];

    for (const [jugadorId, counts] of mapa.entries()) {
      const jugador = jugadoresMap.get(jugadorId);
      if (!jugador) continue;
      const suspAmarillas = Math.floor(counts.amarillas / Math.max(1, reglas.amarillasParaSuspension));
      const suspRojas = Math.floor(counts.rojas / Math.max(1, reglas.rojasParaSuspension));
      resultado.push({
        jugador,
        amarillas: counts.amarillas,
        rojas: counts.rojas,
        partidosSuspendido: suspAmarillas + suspRojas,
      });
    }

    return resultado.sort(
      (a, b) => b.partidosSuspendido - a.partidosSuspendido || b.rojas - a.rojas || b.amarillas - a.amarillas
    );
  });

  readonly suspendidosIds = computed(
    () => new Set(this.resumenDisciplina().filter((r) => r.partidosSuspendido > 0).map((r) => r.jugador.id))
  );

  estaSuspendido(jugadorId: string): boolean {
    return this.suspendidosIds().has(jugadorId);
  }

  readonly tamanoPorEquipo = computed(() => {
    const cupo = this.partido()?.cupo_maximo ?? 12;
    return Math.max(1, Math.floor(cupo / 2));
  });

  readonly resumenProyeccion = computed(() => {
    const total = this.jugadores().length;
    const tam = this.tamanoPorEquipo();
    if (total === 0) {
      return `Formato base: equipos de ${tam} jugadores (${tam} vs ${tam}).`;
    }
    if (total < tam * 2) {
      return `${total} inscritos → Se armarán 2 equipos repartidos equitativamente (faltan ${tam * 2 - total} para completar ${tam} vs ${tam}).`;
    }
    const numEquipos = Math.floor(total / tam);
    const sobrantes = total - numEquipos * tam;
    const base = `${total} inscritos → Se armarán ${numEquipos} equipos de ${tam} jugadores`;
    return sobrantes > 0 ? `${base} + ${sobrantes} en banca/comodín.` : `${base}.`;
  });

  readonly equiposFormados = computed<EquipoGrupo[]>(() => {
    const mapa = new Map<string, Jugador[]>();
    for (const j of this.jugadores()) {
      if (j.equipo && j.equipo !== 'COMODIN') {
        const lista = mapa.get(j.equipo) ?? [];
        lista.push(j);
        mapa.set(j.equipo, lista);
      }
    }
    return Array.from(mapa.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([codigo, lista]) => {
        const nivelTotal = lista.reduce((acc, j) => acc + j.nivel, 0);
        return {
          codigo,
          jugadores: lista,
          nivelTotal,
          nivelPromedio: lista.length > 0 ? nivelTotal / lista.length : 0,
          arqueros: lista.filter((j) => j.es_arquero).length,
        };
      });
  });

  readonly comodines = computed(() =>
    this.jugadores().filter((j) => j.equipo === 'COMODIN')
  );

  readonly opcionesDestino = computed(() => [
    ...this.equiposFormados().map((e) => e.codigo),
    'COMODIN',
  ]);

  readonly gruposDisponibles = computed(() => {
    const letras = 'ABCD';
    const n = Math.min(4, Math.max(2, this.torneoConfig().cantidadGrupos));
    return Array.from({ length: n }, (_, i) => letras[i]);
  });

  readonly tablasPorGrupo = computed<{ titulo: string; filas: TablaPosicion[] }[]>(() => {
    const encuentros = this.torneoConfig().encuentros;
    if (encuentros.length === 0) return [];

    const calcularTabla = (lista: Encuentro[]): TablaPosicion[] => {
      const stats = new Map<string, TablaPosicion>();
      const ensure = (eq: string) => {
        if (!stats.has(eq)) {
          stats.set(eq, { equipo: eq, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0 });
        }
        return stats.get(eq)!;
      };

      for (const enc of lista) {
        const a = ensure(enc.equipoA);
        const b = ensure(enc.equipoB);
        if (!enc.ganador) continue;

        const gA = enc.golesA ?? 0;
        const gB = enc.golesB ?? 0;

        a.pj++;
        b.pj++;
        a.gf += gA;
        a.gc += gB;
        b.gf += gB;
        b.gc += gA;
        a.dg = a.gf - a.gc;
        b.dg = b.gf - b.gc;

        if (enc.ganador === 'EMPATE') {
          a.pe++;
          b.pe++;
        } else if (enc.ganador === enc.equipoA) {
          a.pg++;
          a.pts += 3;
          b.pp++;
        } else if (enc.ganador === enc.equipoB) {
          b.pg++;
          b.pts += 3;
          a.pp++;
        }
      }

      return Array.from(stats.values()).sort(
        (x, y) => y.pts - x.pts || y.dg - x.dg || y.gf - x.gf || x.equipo.localeCompare(y.equipo)
      );
    };

    if (this.torneoConfig().gruposActivos) {
      return this.gruposDisponibles()
        .map((g) => ({
          titulo: `Tabla Grupo ${g}`,
          filas: calcularTabla(encuentros.filter((e) => e.grupo === g)),
        }))
        .filter((t) => t.filas.length > 0);
    }

    return [{ titulo: 'Tabla de Posiciones', filas: calcularTabla(encuentros) }];
  });

  readonly jugadoresCaja = computed(() => {
    const activos = this.jugadores().filter((j) => j.equipo && j.equipo !== 'COMODIN');
    return activos.length > 0 ? activos : this.jugadores();
  });

  readonly cuotaPorJugador = computed(() => {
    const p = this.partido();
    if (!p) return 0;
    const base = this.jugadoresCaja().length;
    return base > 0 ? p.costo_total / base : 0;
  });

  readonly pagadosCount = computed(
    () => this.jugadoresCaja().filter((j) => j.pagado).length
  );

  async ngOnInit(): Promise<void> {
    const codigo = this.route.snapshot.paramMap.get('codigo') ?? '';
    if (!codigo) {
      this.errorMsg.set('Código de partido no válido.');
      this.cargando.set(false);
      return;
    }

    await this.cargarPartido(codigo);
  }

  ngOnDestroy(): void {
    if (this.canalJugadores) {
      void this.supabase.desuscribirCanal(this.canalJugadores);
    }
    if (this.canalPartido) {
      void this.supabase.desuscribirCanal(this.canalPartido);
    }
  }

  private async cargarPartido(codigo: string): Promise<void> {
    this.cargando.set(true);
    this.errorMsg.set(null);

    try {
      const partido = await this.supabase.obtenerPartidoPorCodigo(codigo);
      if (!partido) {
        this.errorMsg.set(`No se encontró ningún partido con el código "${codigo}".`);
        return;
      }

      this.partido.set(partido);
      if (partido.torneo_config) {
        this.torneoConfig.set({ ...DEFAULT_TORNEO_CONFIG, ...partido.torneo_config });
      }

      this.supabase.guardarPartidoReciente({
        codigo: partido.codigo,
        titulo: partido.titulo,
        cancha: partido.cancha,
        fecha_hora: partido.fecha_hora,
      });

      const lista = await this.supabase.listarJugadores(partido.id);
      this.jugadores.set(lista);

      this.canalJugadores = this.supabase.suscribirJugadores(partido.id, () => {
        void this.refrescarJugadores(partido.id);
      });
      this.canalPartido = this.supabase.suscribirPartido(partido.id, () => {
        void this.refrescarPartido(partido.codigo);
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar el partido.';
      this.errorMsg.set(msg);
    } finally {
      this.cargando.set(false);
    }
  }

  private async refrescarJugadores(partidoId: string): Promise<void> {
    try {
      const lista = await this.supabase.listarJugadores(partidoId);
      this.jugadores.set(lista);
    } catch {
      // Silencioso en refresco realtime
    }
  }

  private async refrescarPartido(codigo: string): Promise<void> {
    try {
      const actualizado = await this.supabase.obtenerPartidoPorCodigo(codigo);
      if (actualizado) {
        this.partido.set(actualizado);
        if (actualizado.torneo_config) {
          this.torneoConfig.set({ ...DEFAULT_TORNEO_CONFIG, ...actualizado.torneo_config });
        }
      }
    } catch {
      // Silencioso en refresco realtime
    }
  }

  private async guardarTorneoConfig(nueva: TorneoConfig): Promise<void> {
    const p = this.partido();
    this.torneoConfig.set(nueva);
    if (!p) return;
    try {
      await this.supabase.actualizarTorneoConfig(p.id, nueva);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo guardar la configuración.';
      this.errorMsg.set(msg);
    }
  }

  cambiarModalidad(modalidad: Modalidad): void {
    void this.guardarTorneoConfig({ ...this.torneoConfig(), modalidad });
  }

  cambiarDuracion(minutos: number): void {
    const duracionMinutos = Math.max(5, Math.min(60, minutos || 10));
    void this.guardarTorneoConfig({ ...this.torneoConfig(), duracionMinutos });
  }

  toggleGrupos(gruposActivos: boolean): void {
    void this.guardarTorneoConfig({ ...this.torneoConfig(), gruposActivos });
  }

  cambiarCantidadGrupos(cantidadGrupos: number): void {
    void this.guardarTorneoConfig({ ...this.torneoConfig(), cantidadGrupos });
  }

  asignarEquipoAGrupo(equipo: string, grupo: string): void {
    const actual = this.torneoConfig();
    void this.guardarTorneoConfig({
      ...actual,
      asignacionGrupos: { ...actual.asignacionGrupos, [equipo]: grupo },
    });
  }

  autoAsignarGrupos(): void {
    const grupos = this.gruposDisponibles();
    const asignacionGrupos: Record<string, string> = {};
    this.equiposFormados().forEach((eq, idx) => {
      asignacionGrupos[eq.codigo] = grupos[idx % grupos.length];
    });
    void this.guardarTorneoConfig({ ...this.torneoConfig(), asignacionGrupos });
  }

  generarFixture(): void {
    const eqs = this.equiposFormados().map((e) => e.codigo);
    if (eqs.length < 2) return;

    const cfg = this.torneoConfig();
    const encuentros: Encuentro[] = [];
    let counter = 1;

    if (cfg.gruposActivos) {
      for (const g of this.gruposDisponibles()) {
        const delGrupo = eqs.filter((e) => (cfg.asignacionGrupos[e] ?? 'A') === g);
        for (let i = 0; i < delGrupo.length; i++) {
          for (let j = i + 1; j < delGrupo.length; j++) {
            encuentros.push({
              id: `enc-${counter++}`,
              equipoA: delGrupo[i],
              equipoB: delGrupo[j],
              grupo: g,
              ganador: null,
            });
          }
        }
      }
    } else if (cfg.modalidad === 'eliminatorias') {
      for (let i = 0; i + 1 < eqs.length; i += 2) {
        encuentros.push({
          id: `enc-${counter++}`,
          equipoA: eqs[i],
          equipoB: eqs[i + 1],
          ganador: null,
        });
      }
    } else {
      for (let i = 0; i < eqs.length; i++) {
        for (let j = i + 1; j < eqs.length; j++) {
          encuentros.push({
            id: `enc-${counter++}`,
            equipoA: eqs[i],
            equipoB: eqs[j],
            ganador: null,
          });
        }
      }
    }

    void this.guardarTorneoConfig({ ...cfg, encuentros });
  }

  registrarGanador(encuentroId: string, ganador: string): void {
    const cfg = this.torneoConfig();
    const encuentros = cfg.encuentros.map((e) =>
      e.id === encuentroId ? { ...e, ganador: e.ganador === ganador ? null : ganador } : e
    );
    void this.guardarTorneoConfig({ ...cfg, encuentros });
  }

  actualizarGoles(encuentroId: string, lado: 'A' | 'B', valor: number | string): void {
    const cfg = this.torneoConfig();
    const num = valor === '' || valor === null ? null : Math.max(0, Number(valor));
    const encuentros = cfg.encuentros.map((e) => {
      if (e.id !== encuentroId) return e;
      const golesA = lado === 'A' ? num : (e.golesA ?? null);
      const golesB = lado === 'B' ? num : (e.golesB ?? null);
      let ganador = e.ganador ?? null;
      if (golesA !== null && golesB !== null) {
        ganador = golesA > golesB ? e.equipoA : golesB > golesA ? e.equipoB : 'EMPATE';
      }
      return { ...e, golesA, golesB, ganador };
    });
    void this.guardarTorneoConfig({ ...cfg, encuentros });
  }

  cambiarReglaDisciplina(tipo: 'amarillas' | 'rojas', valor: number): void {
    const cfg = this.torneoConfig();
    const reglas = this.reglasDisciplina();
    const nuevaRegla: ReglasDisciplina = {
      ...reglas,
      amarillasParaSuspension: tipo === 'amarillas' ? Math.max(1, valor || 2) : reglas.amarillasParaSuspension,
      rojasParaSuspension: tipo === 'rojas' ? Math.max(1, valor || 1) : reglas.rojasParaSuspension,
    };
    void this.guardarTorneoConfig({ ...cfg, reglasDisciplina: nuevaRegla });
  }

  registrarTarjeta(tipo: 'amarilla' | 'roja'): void {
    const jugadorId = this.jugadorTarjetaId();
    if (!jugadorId) return;

    const cfg = this.torneoConfig();
    const nueva: TarjetaRegistro = {
      id: `tar-${Date.now()}`,
      jugadorId,
      tipo,
      createdAt: new Date().toISOString(),
    };
    const tarjetas = [...(cfg.tarjetas ?? []), nueva];
    void this.guardarTorneoConfig({ ...cfg, tarjetas });
  }

  limpiarTarjetasJugador(jugadorId: string): void {
    const cfg = this.torneoConfig();
    const tarjetas = (cfg.tarjetas ?? []).filter((t) => t.jugadorId !== jugadorId);
    void this.guardarTorneoConfig({ ...cfg, tarjetas });
  }

  calcularHoraEncuentro(fechaIso: string, indice: number): string {
    const inicio = new Date(fechaIso).getTime();
    const offsetMs = indice * this.torneoConfig().duracionMinutos * 60_000;
    return new Date(inicio + offsetMs).toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  async moverJugador(jugador: Jugador, nuevoEquipo: string): Promise<void> {
    if (jugador.equipo === nuevoEquipo) return;
    this.accionCargando.set(true);
    this.errorMsg.set(null);

    try {
      await this.supabase.actualizarEquipos([{ id: jugador.id, equipo: nuevoEquipo }]);
      this.jugadores.update((prev) =>
        prev.map((j) => (j.id === jugador.id ? { ...j, equipo: nuevoEquipo } : j))
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo mover al jugador.';
      this.errorMsg.set(msg);
    } finally {
      this.accionCargando.set(false);
    }
  }

  async inscribirJugador(): Promise<void> {
    const p = this.partido();
    if (!p || !this.nuevoNombre().trim()) return;

    this.accionCargando.set(true);
    this.errorMsg.set(null);

    try {
      const creado = await this.supabase.agregarJugador({
        partido_id: p.id,
        nombre: this.nuevoNombre(),
        nivel: this.nuevoNivel(),
        es_arquero: this.nuevoEsArquero(),
      });
      this.jugadores.update((prev) => [...prev, creado]);
      this.nuevoNombre.set('');
      this.nuevoNivel.set(3);
      this.nuevoEsArquero.set(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo inscribir al jugador.';
      this.errorMsg.set(msg);
    } finally {
      this.accionCargando.set(false);
    }
  }

  async eliminarJugador(jugadorId: string): Promise<void> {
    this.accionCargando.set(true);
    this.errorMsg.set(null);

    try {
      await this.supabase.eliminarJugador(jugadorId);
      this.jugadores.update((prev) => prev.filter((j) => j.id !== jugadorId));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo quitar al jugador.';
      this.errorMsg.set(msg);
    } finally {
      this.accionCargando.set(false);
    }
  }

  async armarEquiposEquilibrados(): Promise<void> {
    const lista = [...this.jugadores()];
    if (lista.length < 2) return;

    this.accionCargando.set(true);
    this.errorMsg.set(null);

    try {
      const tam = this.tamanoPorEquipo();
      const total = lista.length;
      const numEquipos = total >= tam * 2 ? Math.floor(total / tam) : 2;
      const capacidadMax = total >= tam * 2 ? tam : Math.ceil(total / 2);
      const sobrantesCount = total >= tam * 2 ? total - numEquipos * tam : 0;

      const comodinesLista = sobrantesCount > 0 ? lista.slice(total - sobrantesCount) : [];
      const activos = sobrantesCount > 0 ? lista.slice(0, total - sobrantesCount) : lista;

      const letras = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const equipos = Array.from({ length: numEquipos }, (_, i) => ({
        codigo: letras[i] ?? `E${i + 1}`,
        sumaNivel: 0,
        cantidad: 0,
      }));

      const arqueros = activos
        .filter((j) => j.es_arquero)
        .sort((a, b) => b.nivel - a.nivel);
      const campo = activos
        .filter((j) => !j.es_arquero)
        .sort((a, b) => b.nivel - a.nivel);

      const asignaciones: { id: string; equipo: string }[] = [];

      const asignar = (jugador: Jugador) => {
        const disponibles = equipos.filter((e) => e.cantidad < capacidadMax);
        disponibles.sort((a, b) => a.cantidad - b.cantidad || a.sumaNivel - b.sumaNivel);
        const elegido = disponibles[0];
        if (!elegido) return;
        elegido.cantidad++;
        elegido.sumaNivel += jugador.nivel;
        asignaciones.push({ id: jugador.id, equipo: elegido.codigo });
      };

      arqueros.forEach(asignar);
      campo.forEach(asignar);
      comodinesLista.forEach((j) => asignaciones.push({ id: j.id, equipo: 'COMODIN' }));

      await this.supabase.actualizarEquipos(asignaciones);

      const mapa = new Map(asignaciones.map((a) => [a.id, a.equipo]));
      this.jugadores.update((prev) =>
        prev.map((j) => (mapa.has(j.id) ? { ...j, equipo: mapa.get(j.id)! } : j))
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudieron guardar los equipos.';
      this.errorMsg.set(msg);
    } finally {
      this.accionCargando.set(false);
    }
  }

  verificarPin(): void {
    const p = this.partido();
    if (!p) return;
    if (this.pinIngresado().trim() === p.pin_admin) {
      this.adminVerificado.set(true);
      this.errorMsg.set(null);
    } else {
      this.errorMsg.set('PIN incorrecto.');
    }
  }

  async togglePago(jugador: Jugador): Promise<void> {
    const p = this.partido();
    if (!p) return;
    if (p.pin_admin && !this.adminVerificado()) {
      this.errorMsg.set('Debes ingresar el PIN de administrador primero.');
      return;
    }

    this.accionCargando.set(true);
    this.errorMsg.set(null);

    try {
      const actualizado = await this.supabase.actualizarEstadoPago(
        jugador.id,
        !jugador.pagado
      );
      this.jugadores.update((prev) =>
        prev.map((j) => (j.id === actualizado.id ? actualizado : j))
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el pago.';
      this.errorMsg.set(msg);
    } finally {
      this.accionCargando.set(false);
    }
  }

  async copiarEnlace(): Promise<void> {
    await navigator.clipboard.writeText(window.location.href);
    this.copiado.set('enlace');
    setTimeout(() => this.copiado.set(null), 2000);
  }

  compartirConvocatoriaWhatsApp(): void {
    const p = this.partido();
    if (!p) return;
    const texto = [
      `⚽ *${p.titulo}*`,
      `📍 ${p.cancha}`,
      `🗓️ ${this.formatearFecha(p.fecha_hora)}`,
      `👥 Inscritos: ${this.jugadores().length} (formato ${this.tamanoPorEquipo()} vs ${this.tamanoPorEquipo()})`,
      ``,
      `Anotarse aquí 👉 ${window.location.href}`,
    ].join('\n');

    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
  }

  compartirListaWhatsApp(): void {
    const p = this.partido();
    if (!p) return;

    const lineas = this.jugadores().map(
      (j, i) => `${i + 1}. ${j.nombre}${j.es_arquero ? ' 🧤' : ''}`
    );

    const texto = [
      `⚽ *${p.titulo}* (${this.jugadores().length} inscritos)`,
      `📍 ${p.cancha}`,
      ``,
      ...(lineas.length ? lineas : ['(Vacío)']),
    ].join('\n');

    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
  }

  async copiarEquiposWhatsApp(): Promise<void> {
    const p = this.partido();
    if (!p) return;

    const modLabel =
      this.torneoConfig().modalidad === 'triangular'
        ? 'Triangular / Rotación'
        : 'Eliminatorias';
    const bloques = this.equiposFormados().map((eq) => {
      const miembros = eq.jugadores.map(
        (j) => `- ${j.nombre}${j.es_arquero ? ' 🧤' : ''}`
      );
      const grupoTag = this.torneoConfig().gruposActivos
        ? ` (Grupo ${this.torneoConfig().asignacionGrupos[eq.codigo] ?? 'A'})`
        : '';
      return [`*Equipo ${eq.codigo}${grupoTag}*`, ...miembros].join('\n');
    });

    const partes = [
      `⚽ *Equipos - ${p.titulo}*`,
      `📋 Modalidad: ${modLabel}`,
      ``,
      ...bloques,
    ];

    if (this.comodines().length > 0) {
      partes.push(
        ``,
        `🪑 *Banca / Comodín*`,
        ...this.comodines().map((j) => `- ${j.nombre}${j.es_arquero ? ' 🧤' : ''}`)
      );
    }

    await navigator.clipboard.writeText(partes.join('\n'));
    this.copiado.set('equipos');
    setTimeout(() => this.copiado.set(null), 2000);
  }

  formatearFecha(iso: string): string {
    return new Date(iso).toLocaleString('es-PE', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  formatearHora(iso: string): string {
    return new Date(iso).toLocaleTimeString('es-PE', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }
}
