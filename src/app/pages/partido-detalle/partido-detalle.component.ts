import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { RealtimeChannel } from '@supabase/supabase-js';
import {
  BracketEstado,
  BracketRonda,
  Encuentro,
  EventoPartido,
  FinanzasConfig,
  Jugador,
  PagoEquipo,
  Partido,
  ReglasDisciplina,
  SupabaseService,
  TarjetaRegistro,
  TorneoConfig,
} from '../../services/supabase.service';

type Pestana = 'lista' | 'equipos' | 'caja' | 'pagos';
type Modalidad = 'triangular' | 'eliminatorias' | 'puntos';
type ModoCobro = 'individual' | 'equipo';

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

const DEFAULT_FINANZAS: FinanzasConfig = {
  inscripcionPorEquipo: 0,
  tipoCostoCancha: 'total',
  costoCancha: 0,
  pagosEquipos: {},
};

const DEFAULT_TORNEO_CONFIG: TorneoConfig = {
  modalidad: 'triangular',
  duracionMinutos: 10,
  cantidadCanchas: 1,
  gruposActivos: false,
  cantidadGrupos: 2,
  clasificadosPorGrupo: 1,
  criterioDesempate: 'dg_gf',
  asignacionGrupos: {},
  encuentros: [],
  tarjetas: [],
  reglasDisciplina: { ...DEFAULT_REGLAS_DISCIPLINA },
  finanzas: { ...DEFAULT_FINANZAS },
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
            <div class="flex items-center gap-1.5">
              <a
                routerLink="/historial-equipos"
                class="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-emerald-400 hover:border-emerald-500/40"
              >
                📊 Historial
              </a>
              <a
                routerLink="/nuevo"
                class="shrink-0 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-400 hover:border-slate-600 hover:text-white"
              >
                + Nuevo
              </a>
            </div>
          </div>

          <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
            @if (esOrganizadorAutorizado()) {
              <span class="rounded-lg bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                🔓 Modo Admin activo
              </span>
              @if (esPro()) {
                <span class="rounded-lg bg-amber-400/20 px-2 py-0.5 text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/40">
                  ⭐ Plan Pro
                </span>
                <a
                  [routerLink]="['/tv', p.codigo]"
                  class="rounded-lg border border-sky-500/40 bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-sky-300 hover:bg-sky-500/25"
                >
                  📺 Modo TV
                </a>
              } @else {
                <button
                  type="button"
                  (click)="mostrarModalPro.set(true)"
                  class="rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300 hover:bg-amber-400/25"
                >
                  ⭐ Activar Pro
                </button>
              }
              <button
                type="button"
                (click)="bloquearEdicion()"
                class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 hover:text-white"
              >
                🔒 Bloquear edición
              </button>
            } @else {
              <span class="rounded-lg bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                👀 Modo Espectador (Solo lectura)
              </span>
              <button
                type="button"
                (click)="mostrarModalOrganizador.set(!mostrarModalOrganizador())"
                class="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
              >
                🔑 Editar con clave
              </button>
            }
          </div>

          @if (mostrarModalOrganizador() && !esOrganizadorAutorizado()) {
            <div class="mt-3 flex gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5">
              <input
                type="password"
                inputmode="numeric"
                maxlength="6"
                [ngModel]="pinOrganizadorIngresado()"
                (ngModelChange)="pinOrganizadorIngresado.set($event)"
                placeholder="PIN de organizador"
                class="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs tracking-widest text-white focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                (click)="desbloquearOrganizador()"
                class="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
              >
                Desbloquear
              </button>
            </div>
          }

          <div class="mt-3 space-y-1 text-sm text-slate-300">
            <p>📍 {{ p.cancha }}</p>
            <div class="flex items-center justify-between gap-2">
              <p>🗓️ {{ formatearFecha(p.fecha_hora) }}</p>
              @if (esOrganizadorAutorizado()) {
                <button
                  type="button"
                  (click)="editandoFechaPartido.set(!editandoFechaPartido())"
                  class="text-xs text-emerald-400 hover:text-emerald-300"
                >
                  {{ editandoFechaPartido() ? 'Cerrar' : '✏️ Editar fecha' }}
                </button>
              }
            </div>
            @if (editandoFechaPartido()) {
              <div class="mt-2 flex gap-2">
                <input
                  type="datetime-local"
                  [ngModel]="nuevaFechaPartido()"
                  (ngModelChange)="nuevaFechaPartido.set($event)"
                  class="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                />
                <button
                  type="button"
                  (click)="guardarFechaPartido()"
                  class="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950"
                >
                  Guardar
                </button>
              </div>
            }
          </div>

          <div class="mt-4 grid gap-2" [class]="esOrganizadorAutorizado() ? 'grid-cols-3' : 'grid-cols-2'">
            <button
              type="button"
              (click)="copiarEnlace()"
              class="flex items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800/80 px-2 py-2 text-[11px] font-medium text-white transition hover:bg-slate-800"
            >
              {{ copiado() === 'enlace' ? '✅ Copiado' : '🔗 Enlace' }}
            </button>
            <button
              type="button"
              (click)="compartirConvocatoriaWhatsApp()"
              class="flex items-center justify-center gap-1 rounded-xl bg-emerald-500 px-2 py-2 text-[11px] font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              📲 WhatsApp
            </button>
            @if (esOrganizadorAutorizado()) {
              <button
                type="button"
                (click)="guardarProgresoManual()"
                [disabled]="guardandoProgreso()"
                class="flex items-center justify-center gap-1 rounded-xl border border-sky-500/40 bg-sky-500/15 px-2 py-2 text-[11px] font-semibold text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-50"
              >
                {{ guardandoProgreso() ? '⏳...' : '💾 Guardar' }}
              </button>
            }
          </div>
          @if (torneoConfig().ultimoGuardado; as ug) {
            <p class="mt-2 text-right text-[10px] text-slate-400">
              Último guardado: {{ formatearHora(ug) }}
            </p>
          }

          @if (!estaOnline() || cambiosPendientes() > 0 || sincronizando() || mensajeSync()) {
            <div class="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 px-3 py-2 text-[11px]">
              @if (sincronizando()) {
                <span class="text-sky-300">🔄 Sincronizando...</span>
              } @else if (!estaOnline() || cambiosPendientes() > 0) {
                <span class="text-amber-300">
                  📡 {{ estaOnline() ? 'Cambios pendientes' : 'Sin conexión' }} ({{ cambiosPendientes() }})
                </span>
                @if (estaOnline() && esOrganizadorAutorizado()) {
                  <button
                    type="button"
                    (click)="sincronizarPendientes()"
                    class="rounded-lg bg-emerald-500/20 px-2.5 py-1 font-semibold text-emerald-300 hover:bg-emerald-500/30"
                  >
                    Sincronizar ahora
                  </button>
                }
              } @else if (mensajeSync()) {
                <span class="text-emerald-300">{{ mensajeSync() }}</span>
              }
            </div>
          }
        </header>

        @if (errorMsg()) {
          <div
            class="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
          >
            {{ errorMsg() }}
          </div>
        }

        <!-- Pestañas -->
        <nav class="mb-4 grid grid-cols-4 gap-1 rounded-xl border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            (click)="pestanaActiva.set('lista')"
            [class]="
              pestanaActiva() === 'lista'
                ? 'rounded-lg bg-emerald-500 py-2 text-[11px] font-semibold text-slate-950 shadow'
                : 'rounded-lg py-2 text-[11px] font-medium text-slate-400 hover:text-white'
            "
          >
            Lista ({{ jugadores().length }})
          </button>
          <button
            type="button"
            (click)="pestanaActiva.set('equipos')"
            [class]="
              pestanaActiva() === 'equipos'
                ? 'rounded-lg bg-emerald-500 py-2 text-[11px] font-semibold text-slate-950 shadow'
                : 'rounded-lg py-2 text-[11px] font-medium text-slate-400 hover:text-white'
            "
          >
            Equipos
          </button>
          <button
            type="button"
            (click)="pestanaActiva.set('caja')"
            [class]="
              pestanaActiva() === 'caja'
                ? 'rounded-lg bg-emerald-500 py-2 text-[11px] font-semibold text-slate-950 shadow'
                : 'rounded-lg py-2 text-[11px] font-medium text-slate-400 hover:text-white'
            "
          >
            Caja
          </button>
          <button
            type="button"
            (click)="pestanaActiva.set('pagos')"
            [class]="
              pestanaActiva() === 'pagos'
                ? 'rounded-lg bg-emerald-500 py-2 text-[11px] font-semibold text-slate-950 shadow'
                : 'rounded-lg py-2 text-[11px] font-medium text-slate-400 hover:text-white'
            "
          >
            💰 Pagos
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
            @if (esOrganizadorAutorizado()) {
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

                <label class="flex items-center gap-1.5 text-slate-300">
                  <span>🏟️ Canchas:</span>
                  <select
                    [ngModel]="torneoConfig().cantidadCanchas ?? 1"
                    (ngModelChange)="cambiarCantidadCanchas(+$event)"
                    class="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white"
                  >
                    <option [value]="1">1</option>
                    <option [value]="2">2</option>
                    <option [value]="3">3</option>
                    <option [value]="4">4</option>
                  </select>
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
                <div class="space-y-2 border-t border-slate-800 pt-2.5 text-xs">
                  <div class="flex items-center justify-between gap-2">
                    <label class="flex items-center gap-2 text-slate-300">
                      <span>Grupos:</span>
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
                      Auto-asignar
                    </button>
                  </div>

                  <label class="flex items-center justify-between gap-2 text-slate-300">
                    <span>Clasifican a llaves:</span>
                    <select
                      [ngModel]="torneoConfig().clasificadosPorGrupo ?? 1"
                      (ngModelChange)="cambiarClasificadosPorGrupo(+$event)"
                      class="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option [value]="1">1 por grupo (solo ganadores)</option>
                      <option [value]="2">2 por grupo (1.º y 2.º)</option>
                    </select>
                  </label>

                  <label class="flex items-center justify-between gap-2 text-slate-300">
                    <span>Desempate (capitanes):</span>
                    <select
                      [ngModel]="torneoConfig().criterioDesempate ?? 'dg_gf'"
                      (ngModelChange)="cambiarCriterioDesempate($event)"
                      class="max-w-[210px] rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
                    >
                      <option value="dg_gf">PTS → DG → GF (igualdad total)</option>
                      <option value="solo_puntos">Desempate ante cualquier empate en PTS</option>
                    </select>
                  </label>

                  @if (esPro()) {
                    <div class="flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
                      <span class="text-amber-300">⭐ Marca PNG:</span>
                      <input
                        type="text"
                        maxlength="32"
                        [ngModel]="torneoConfig().marcaPropia ?? ''"
                        (ngModelChange)="actualizarMarcaPropia($event)"
                        placeholder="Ej. Liga El Golazo"
                        class="w-44 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                  }

                  <div class="flex items-center justify-between gap-2 border-t border-slate-800 pt-2">
                    <span class="text-slate-300">Clave de Admin:</span>
                    <div class="flex gap-1.5">
                      <input
                        type="text"
                        maxlength="12"
                        [ngModel]="nuevaClaveAdmin()"
                        (ngModelChange)="nuevaClaveAdmin.set($event)"
                        placeholder="Nueva clave"
                        class="w-28 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-xs text-white focus:border-emerald-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        (click)="guardarClaveAdmin()"
                        class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-slate-700"
                      >
                        Guardar
                      </button>
                    </div>
                  </div>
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
            } @else if (equiposFormados().length > 0) {
              <div class="flex justify-end">
                <button
                  type="button"
                  (click)="copiarEquiposWhatsApp()"
                  class="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-700"
                >
                  {{ copiado() === 'equipos' ? '✅ Copiado' : '📋 Copiar equipos' }}
                </button>
              </div>
            }

            @if (equiposFormados().length === 0) {
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-6 text-center text-sm text-slate-400">
                Presiona "Armar Equipos" para repartir a los {{ jugadores().length }} inscritos en equipos de {{ tamanoPorEquipo() }} jugadores.
              </div>
            } @else {
              <!-- Tarjetas de equipos con movimiento manual y grupo -->
              <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                @for (eq of equiposFormados(); track eq.codigo) {
                  <div
                    [class]="
                      torneoConfig().gruposActivos && torneoConfig().asignacionGrupos[eq.codigo]
                        ? 'rounded-2xl border-2 border-red-500 bg-red-500/5 p-3.5'
                        : 'rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5'
                    "
                  >
                    <div class="mb-2 flex items-center justify-between gap-2">
                      <div>
                        <h3
                          (click)="equipoSeleccionadoHistorial.set(eq.codigo)"
                          class="cursor-pointer font-bold text-white hover:text-emerald-300"
                          title="Ver historial del equipo"
                        >
                          Equipo {{ eq.codigo }} ({{ eq.jugadores.length }}) 🔍
                          @if (torneoConfig().gruposActivos && torneoConfig().asignacionGrupos[eq.codigo]; as grp) {
                            <span class="ml-1 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-300">
                              Grupo {{ grp }}
                            </span>
                          }
                        </h3>
                        <p class="text-[11px] text-slate-400">
                          Prom: {{ eq.nivelPromedio | number: '1.1-1' }} • Total: {{ eq.nivelTotal }} • 🧤 {{ eq.arqueros }}
                        </p>
                      </div>

                      @if (torneoConfig().gruposActivos && esOrganizadorAutorizado()) {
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
                          @if (esOrganizadorAutorizado()) {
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
                          }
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

              <!-- Cronómetro en vivo -->
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
                <div class="flex items-center justify-between gap-2">
                  <div>
                    <p class="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      ⏱️ Cronómetro ({{ torneoConfig().duracionMinutos }} min)
                    </p>
                    <p
                      [class]="
                        tiempoCumplido()
                          ? 'mt-0.5 font-mono text-2xl font-bold text-rose-400 animate-pulse'
                          : 'mt-0.5 font-mono text-2xl font-bold text-white'
                      "
                    >
                      {{ formatearCronometro(tiempoRestanteSeg()) }}
                    </p>
                  </div>

                  @if (esOrganizadorAutorizado()) {
                    <div class="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        (click)="toggleCronometro()"
                        [class]="
                          cronometroCorriendo()
                            ? 'rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950'
                            : 'rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950'
                        "
                      >
                        {{ cronometroCorriendo() ? '⏸ Pausar' : '▶ Iniciar' }}
                      </button>
                      <button
                        type="button"
                        (click)="sumarMinutoCronometro()"
                        class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-700"
                      >
                        +1 min
                      </button>
                      <button
                        type="button"
                        (click)="reiniciarCronometro()"
                        class="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
                      >
                        ↺
                      </button>
                    </div>
                  } @else {
                    <span class="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300">
                      {{ cronometroCorriendo() ? '🟢 En curso' : '⏸ Detenido' }}
                    </span>
                  }
                </div>

                @if (tiempoCumplido()) {
                  <p class="mt-2 rounded-lg bg-rose-500/20 px-3 py-1.5 text-center text-xs font-bold text-rose-300">
                    🔔 ¡Tiempo cumplido!
                  </p>
                }
              </div>

              <!-- Fixture y Registro de Ganadores en Vivo -->
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                  <h3 class="text-sm font-bold text-white">📅 Fixture y Ganadores</h3>
                  <div class="flex items-center gap-1.5">
                    <button
                      type="button"
                      (click)="abrirGeneradorImagen('fixture')"
                      class="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/25"
                    >
                      📲 Compartir imagen
                    </button>
                    @if (esOrganizadorAutorizado()) {
                      <button
                        type="button"
                        (click)="generarFixture()"
                        class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-slate-700"
                      >
                        {{ torneoConfig().encuentros.length > 0 ? 'Regenerar fixture' : 'Generar fixture' }}
                      </button>
                    }
                  </div>
                </div>

                @if ((torneoConfig().cantidadCanchas ?? 1) > 1 && torneoConfig().encuentros.length > 0) {
                  <div class="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      (click)="filtroCancha.set('TODAS')"
                      [class]="
                        filtroCancha() === 'TODAS'
                          ? 'rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950'
                          : 'rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-300'
                      "
                    >
                      Todas
                    </button>
                    @for (c of canchasDisponibles(); track c) {
                      <button
                        type="button"
                        (click)="filtroCancha.set(c)"
                        [class]="
                          filtroCancha() === c
                            ? 'rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950'
                            : 'rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-[11px] text-slate-300'
                        "
                      >
                        🏟️ {{ c }}
                      </button>
                    }
                  </div>
                }

                @if (torneoConfig().encuentros.length === 0) {
                  <p class="text-xs text-slate-400">
                    Presiona "Generar fixture" para crear los cruces con horarios desde {{ formatearHora(p.fecha_hora) }}.
                  </p>
                } @else {
                  <ul class="space-y-2.5">
                    @for (enc of encuentrosFiltrados(); track enc.id; let idx = $index) {
                      <li [class]="claseTarjetaFixture(enc.grupo)">
                        <div class="mb-2 flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <div class="flex items-center gap-1.5">
                            <span class="font-mono text-slate-500">#{{ idx + 1 }}</span>
                            @if (enc.etapa) {
                              <span class="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                                {{ enc.etapa }}
                              </span>
                            }
                            @if (enc.etapa === 'Desempate' && !enc.ganador) {
                              <span class="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                                ⏳ Pendiente
                              </span>
                            }
                            <span class="font-semibold text-emerald-400">
                              ⏰ {{ enc.fechaHora ? formatearFecha(enc.fechaHora) : calcularHoraEncuentro(p.fecha_hora, idx) }}
                            </span>
                            @if ((torneoConfig().cantidadCanchas ?? 1) > 1) {
                              @if (esOrganizadorAutorizado()) {
                                <select
                                  [ngModel]="enc.cancha ?? 'Cancha 1'"
                                  (ngModelChange)="reasignarCanchaEncuentro(enc.id, $event)"
                                  class="rounded border border-slate-700 bg-slate-900 px-1 py-0.5 text-[10px] text-sky-300"
                                >
                                  @for (c of canchasDisponibles(); track c) {
                                    <option [value]="c">🏟️ {{ c }}</option>
                                  }
                                </select>
                              } @else {
                                <span class="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                                  🏟️ {{ enc.cancha ?? 'Cancha 1' }}
                                </span>
                              }
                            }
                            @if (enc.ganador && enc.equipoA !== 'BYE' && enc.equipoB !== 'BYE') {
                              <span
                                [class]="
                                  enc.ganador === 'EMPATE'
                                    ? 'rounded bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300'
                                    : 'rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300'
                                "
                              >
                                {{ enc.ganador === 'EMPATE' ? '🤝 Empate' : '🏆 Ganador: Eq. ' + enc.ganador }}
                              </span>
                            }
                          </div>
                          <div class="flex items-center gap-1.5">
                            @if (enc.grupo) {
                              <span [class]="claseBadgeGrupo(enc.grupo)">
                                Grupo {{ enc.grupo }}
                              </span>
                            }
                            <input
                              type="datetime-local"
                              [ngModel]="enc.fechaHora ?? ''"
                              (ngModelChange)="actualizarFechaEncuentro(enc.id, $event)"
                              title="Ajustar fecha/hora del encuentro"
                              class="w-32 rounded border border-slate-800 bg-slate-900 px-1 py-0.5 text-[10px] text-slate-300"
                            />
                          </div>
                        </div>

                        @if (enc.equipoA === 'BYE' || enc.equipoB === 'BYE') {
                          <div class="rounded-lg bg-emerald-500/10 px-3 py-2 text-center text-xs font-semibold text-emerald-300">
                            ✅ Eq. {{ enc.equipoA === 'BYE' ? enc.equipoB : enc.equipoA }} — Pasa directo por BYE (sin rival)
                          </div>
                        } @else {
                          <div class="mb-2 flex items-center justify-center gap-2">
                            <span class="text-xs font-semibold text-slate-300">Eq. {{ enc.equipoA }}</span>
                            @if (esOrganizadorAutorizado()) {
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
                            } @else {
                              <span class="rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-bold text-white">
                                {{ enc.golesA ?? 0 }} - {{ enc.golesB ?? 0 }}
                              </span>
                            }
                            <span class="text-xs font-semibold text-slate-300">Eq. {{ enc.equipoB }}</span>
                          </div>

                          @if (esOrganizadorAutorizado()) {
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
                          }

                          <!-- Botón desplegable Goles y Tarjetas -->
                          <div class="mt-2 border-t border-slate-800/70 pt-2">
                            <button
                              type="button"
                              (click)="eventosAbiertosId.set(eventosAbiertosId() === enc.id ? null : enc.id)"
                              class="flex w-full items-center justify-between text-[11px] font-medium text-slate-300 hover:text-emerald-300"
                            >
                              <span>⚽ Goles y Tarjetas ({{ (enc.eventos ?? []).length }})</span>
                              <span>{{ eventosAbiertosId() === enc.id ? '▲' : '▼' }}</span>
                            </button>

                            @if (eventosAbiertosId() === enc.id) {
                              <div class="mt-2 space-y-2.5 rounded-lg bg-slate-900/80 p-2.5 text-xs">
                                @if (
                                  contarGolesEventos(enc, enc.equipoA) !== (enc.golesA ?? 0) ||
                                  contarGolesEventos(enc, enc.equipoB) !== (enc.golesB ?? 0)
                                ) {
                                  <div class="flex flex-wrap items-center justify-between gap-2 rounded bg-amber-500/10 px-2 py-1 text-[10px] text-amber-200">
                                    <span>
                                      Goles cargados: {{ contarGolesEventos(enc, enc.equipoA) }}-{{ contarGolesEventos(enc, enc.equipoB) }}
                                      / Marcador: {{ enc.golesA ?? 0 }}-{{ enc.golesB ?? 0 }}
                                    </span>
                                    @if (esOrganizadorAutorizado()) {
                                      <button
                                        type="button"
                                        (click)="sincronizarMarcadorConGoles(enc.id)"
                                        class="rounded bg-amber-400/20 px-1.5 py-0.5 font-semibold text-amber-300 hover:bg-amber-400/30"
                                      >
                                        Sincronizar marcador
                                      </button>
                                    }
                                  </div>
                                }

                                <div class="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                  @for (lado of ['A', 'B']; track lado) {
                                    <div class="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/70 p-2">
                                      <p class="text-[11px] font-bold text-slate-300">
                                        Eq. {{ lado === 'A' ? enc.equipoA : enc.equipoB }}
                                      </p>

                                      @if (esOrganizadorAutorizado()) {
                                        <select
                                          [ngModel]="lado === 'A' ? eventoJugadorIdA() : eventoJugadorIdB()"
                                          (ngModelChange)="lado === 'A' ? eventoJugadorIdA.set($event) : eventoJugadorIdB.set($event)"
                                          class="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-white"
                                        >
                                          <option value="">Jugador de plantilla...</option>
                                          @for (j of jugadoresDeEquipo(lado === 'A' ? enc.equipoA : enc.equipoB); track j.id) {
                                            <option [value]="j.id">{{ j.nombre }}</option>
                                          }
                                        </select>
                                        <input
                                          type="text"
                                          [ngModel]="lado === 'A' ? eventoNombreRapidoA() : eventoNombreRapidoB()"
                                          (ngModelChange)="lado === 'A' ? eventoNombreRapidoA.set($event) : eventoNombreRapidoB.set($event)"
                                          placeholder="O nombre rápido..."
                                          class="w-full rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[11px] text-white placeholder-slate-500"
                                        />
                                        <div class="grid grid-cols-3 gap-1">
                                          <button
                                            type="button"
                                            (click)="agregarEventoPartido(enc.id, lado === 'A' ? enc.equipoA : enc.equipoB, lado === 'A' ? 'A' : 'B', 'gol')"
                                            class="rounded bg-emerald-500/20 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                                          >
                                            +⚽ Gol
                                          </button>
                                          <button
                                            type="button"
                                            (click)="agregarEventoPartido(enc.id, lado === 'A' ? enc.equipoA : enc.equipoB, lado === 'A' ? 'A' : 'B', 'amarilla')"
                                            class="rounded bg-amber-400/20 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-400/30"
                                          >
                                            +🟨
                                          </button>
                                          <button
                                            type="button"
                                            (click)="agregarEventoPartido(enc.id, lado === 'A' ? enc.equipoA : enc.equipoB, lado === 'A' ? 'A' : 'B', 'roja')"
                                            class="rounded bg-rose-500/20 py-1 text-[10px] font-semibold text-rose-300 hover:bg-rose-500/30"
                                          >
                                            +🟥
                                          </button>
                                        </div>
                                      }

                                      <ul class="space-y-1">
                                        @for (ev of eventosDeEquipo(enc, lado === 'A' ? enc.equipoA : enc.equipoB); track ev.id) {
                                          <li class="flex items-center justify-between text-[11px] text-slate-300">
                                            <span>
                                              {{ ev.tipo === 'gol' ? '⚽' : ev.tipo === 'amarilla' ? '🟨' : '🟥' }}
                                              {{ ev.jugadorNombre }}
                                            </span>
                                            @if (esOrganizadorAutorizado()) {
                                              <button
                                                type="button"
                                                (click)="eliminarEventoPartido(enc.id, ev.id)"
                                                class="text-slate-500 hover:text-rose-400"
                                              >
                                                ✕
                                              </button>
                                            }
                                          </li>
                                        }
                                      </ul>
                                    </div>
                                  }
                                </div>
                              </div>
                            }
                          </div>
                        }
                      </li>
                    }
                  </ul>

                  @if (clasificadosPorGrupoResumen().length > 0) {
                    <div class="rounded-xl border border-red-500/30 bg-red-500/5 p-3 text-xs">
                      <p class="mb-1.5 font-bold uppercase tracking-wider text-red-300">
                        ✅ Clasificados por Grupo
                      </p>
                      <div class="flex flex-wrap gap-2">
                        @for (c of clasificadosPorGrupoResumen(); track c.grupo) {
                          @if (c.empatePendiente) {
                            <span class="rounded-lg bg-amber-500/15 px-2.5 py-1 text-amber-200 ring-1 ring-amber-500/40">
                              ⚠️ <strong>Grupo {{ c.grupo }}:</strong> Empate pendiente de desempate ({{ c.empatePendiente.join(', ') }})
                            </span>
                          } @else {
                            <span class="rounded-lg bg-slate-950 px-2.5 py-1 text-slate-200 ring-1 ring-red-500/30">
                              <strong class="text-red-300">Grupo {{ c.grupo }}:</strong>
                              {{ c.equipos.join(', ') }}
                            </span>
                          }
                        }
                      </div>
                    </div>
                  }

                  @if (campeonEliminatorias(); as camp) {
                    <div class="rounded-xl bg-emerald-500/20 px-3 py-2 text-center text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/40">
                      🏆 Campeón del Torneo: Equipo {{ camp }}
                    </div>
                  }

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
                              <td
                                (click)="equipoSeleccionadoHistorial.set(fila.equipo)"
                                class="cursor-pointer py-1.5 pr-2 font-semibold text-white hover:text-emerald-300"
                                title="Ver historial del equipo"
                              >
                                Eq. {{ fila.equipo }}
                              </td>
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

              <!-- Cuadro Visual de Llaves / Bracket Simétrico -->
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <h3 class="text-sm font-bold text-white">🏆 Cuadro de Llaves (Bracket)</h3>
                  <button
                    type="button"
                    (click)="generarBracket()"
                    [disabled]="equiposFormados().length < 2"
                    class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-slate-700 disabled:opacity-50"
                  >
                    {{ torneoConfig().bracket ? 'Regenerar llaves' : 'Generar llaves' }}
                  </button>
                </div>

                @if (torneoConfig().bracket; as br) {
                  <div class="overflow-x-auto pb-2">
                    <div class="flex min-w-max items-center justify-center gap-3">
                      <!-- Rondas Lado Izquierdo (izq -> centro) -->
                      @for (ronda of br.rondasIzquierda; track ronda.nombre; let rIdx = $index) {
                        <div class="w-36 shrink-0 space-y-2.5">
                          <p class="text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {{ ronda.nombre }}
                          </p>
                          @for (enc of ronda.encuentros; track enc.id; let eIdx = $index) {
                            <div class="rounded-xl border border-slate-800 bg-slate-950 p-2 space-y-1">
                              <button
                                type="button"
                                (click)="seleccionarGanadorBracket('izquierda', rIdx, eIdx, enc.equipoA)"
                                [disabled]="enc.equipoA === '?' || enc.equipoA === 'BYE'"
                                [class]="
                                  enc.ganador === enc.equipoA && enc.equipoA !== '?'
                                    ? 'w-full rounded-lg bg-emerald-500 px-2 py-1 text-left text-xs font-bold text-slate-950'
                                    : 'w-full rounded-lg bg-slate-900 px-2 py-1 text-left text-xs text-white hover:bg-slate-800 disabled:opacity-50'
                                "
                              >
                                {{ enc.equipoA === '?' ? 'Por definir' : enc.equipoA === 'BYE' ? '— (BYE)' : 'Eq. ' + enc.equipoA }}
                              </button>
                              <button
                                type="button"
                                (click)="seleccionarGanadorBracket('izquierda', rIdx, eIdx, enc.equipoB)"
                                [disabled]="enc.equipoB === '?' || enc.equipoB === 'BYE'"
                                [class]="
                                  enc.ganador === enc.equipoB && enc.equipoB !== '?'
                                    ? 'w-full rounded-lg bg-emerald-500 px-2 py-1 text-left text-xs font-bold text-slate-950'
                                    : 'w-full rounded-lg bg-slate-900 px-2 py-1 text-left text-xs text-white hover:bg-slate-800 disabled:opacity-50'
                                "
                              >
                                {{ enc.equipoB === '?' ? 'Por definir' : enc.equipoB === 'BYE' ? '— (BYE)' : 'Eq. ' + enc.equipoB }}
                              </button>
                            </div>
                          }
                        </div>
                      }

                      <!-- FINAL Central -->
                      <div class="w-40 shrink-0 space-y-2">
                        <p class="text-center text-[10px] font-bold uppercase tracking-wider text-amber-400">
                          ⭐ Final
                        </p>
                        @if (br.final; as fin) {
                          <div class="rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 space-y-1.5">
                            <button
                              type="button"
                              (click)="seleccionarGanadorFinal(fin.equipoA)"
                              [disabled]="fin.equipoA === '?'"
                              [class]="
                                fin.ganador === fin.equipoA && fin.equipoA !== '?'
                                  ? 'w-full rounded-lg bg-amber-400 px-2 py-1.5 text-center text-xs font-bold text-slate-950'
                                  : 'w-full rounded-lg bg-slate-900 px-2 py-1.5 text-center text-xs text-white hover:bg-slate-800 disabled:opacity-50'
                              "
                            >
                              {{ fin.equipoA === '?' ? 'Por definir' : 'Eq. ' + fin.equipoA }}
                            </button>
                            <p class="text-center text-[10px] text-amber-300/70">VS</p>
                            <button
                              type="button"
                              (click)="seleccionarGanadorFinal(fin.equipoB)"
                              [disabled]="fin.equipoB === '?'"
                              [class]="
                                fin.ganador === fin.equipoB && fin.equipoB !== '?'
                                  ? 'w-full rounded-lg bg-amber-400 px-2 py-1.5 text-center text-xs font-bold text-slate-950'
                                  : 'w-full rounded-lg bg-slate-900 px-2 py-1.5 text-center text-xs text-white hover:bg-slate-800 disabled:opacity-50'
                              "
                            >
                              {{ fin.equipoB === '?' ? 'Por definir' : 'Eq. ' + fin.equipoB }}
                            </button>
                          </div>
                        }
                        @if (br.campeon) {
                          <div class="rounded-xl bg-emerald-500/20 px-2 py-1.5 text-center text-xs font-bold text-emerald-300 ring-1 ring-emerald-500/40">
                            🏆 Campeón: Eq. {{ br.campeon }}
                          </div>
                        }
                      </div>

                      <!-- Rondas Lado Derecho (centro <- der) -->
                      @for (ronda of br.rondasDerecha.slice().reverse(); track ronda.nombre; let revIdx = $index) {
                        <div class="w-36 shrink-0 space-y-2.5">
                          <p class="text-center text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {{ ronda.nombre }}
                          </p>
                          @for (enc of ronda.encuentros; track enc.id; let eIdx = $index) {
                            <div class="rounded-xl border border-slate-800 bg-slate-950 p-2 space-y-1">
                              <button
                                type="button"
                                (click)="seleccionarGanadorBracket('derecha', br.rondasDerecha.length - 1 - revIdx, eIdx, enc.equipoA)"
                                [disabled]="enc.equipoA === '?' || enc.equipoA === 'BYE'"
                                [class]="
                                  enc.ganador === enc.equipoA && enc.equipoA !== '?'
                                    ? 'w-full rounded-lg bg-emerald-500 px-2 py-1 text-left text-xs font-bold text-slate-950'
                                    : 'w-full rounded-lg bg-slate-900 px-2 py-1 text-left text-xs text-white hover:bg-slate-800 disabled:opacity-50'
                                "
                              >
                                {{ enc.equipoA === '?' ? 'Por definir' : enc.equipoA === 'BYE' ? '— (BYE)' : 'Eq. ' + enc.equipoA }}
                              </button>
                              <button
                                type="button"
                                (click)="seleccionarGanadorBracket('derecha', br.rondasDerecha.length - 1 - revIdx, eIdx, enc.equipoB)"
                                [disabled]="enc.equipoB === '?' || enc.equipoB === 'BYE'"
                                [class]="
                                  enc.ganador === enc.equipoB && enc.equipoB !== '?'
                                    ? 'w-full rounded-lg bg-emerald-500 px-2 py-1 text-left text-xs font-bold text-slate-950'
                                    : 'w-full rounded-lg bg-slate-900 px-2 py-1 text-left text-xs text-white hover:bg-slate-800 disabled:opacity-50'
                                "
                              >
                                {{ enc.equipoB === '?' ? 'Por definir' : enc.equipoB === 'BYE' ? '— (BYE)' : 'Eq. ' + enc.equipoB }}
                              </button>
                            </div>
                          }
                        </div>
                      }
                    </div>
                  </div>
                } @else {
                  <p class="text-xs text-slate-400">
                    Genera el cuadro de llaves para visualizar las eliminatorias y avanzar ganadores hasta la final.
                  </p>
                }
              </div>

              <!-- Tabla de Goleadores del Torneo -->
              @if (tablaGoleadores().length > 0) {
                <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
                  <h3 class="mb-3 text-sm font-bold text-white">⚽ Tabla de Goleadores</h3>
                  <div class="overflow-x-auto">
                    <table class="w-full text-left text-xs">
                      <thead>
                        <tr class="border-b border-slate-800 text-slate-400">
                          <th class="py-1.5 pr-2">#</th>
                          <th class="py-1.5 pr-2">Jugador</th>
                          <th class="px-1.5 py-1.5">Eq.</th>
                          <th class="px-1.5 py-1.5 text-center">⚽</th>
                          <th class="px-1.5 py-1.5 text-center">🟨</th>
                          <th class="pl-1.5 py-1.5 text-center">🟥</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-slate-800/70">
                        @for (g of tablaGoleadores(); track g.nombre; let pos = $index) {
                          <tr>
                            <td class="py-1.5 pr-2 text-slate-400">{{ pos + 1 }}</td>
                            <td class="py-1.5 pr-2 font-semibold text-white">{{ g.nombre }}</td>
                            <td class="px-1.5 py-1.5 text-slate-300">{{ g.equipos.join(', ') }}</td>
                            <td class="px-1.5 py-1.5 text-center font-bold text-emerald-400">{{ g.goles }}</td>
                            <td class="px-1.5 py-1.5 text-center text-amber-300">{{ g.amarillas }}</td>
                            <td class="pl-1.5 py-1.5 text-center text-rose-400">{{ g.rojas }}</td>
                          </tr>
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              }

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

            <!-- Selector de modo de cobro -->
            <div class="grid grid-cols-2 gap-2 rounded-xl border border-slate-800 bg-slate-900 p-1">
              <button
                type="button"
                (click)="modoCobro.set('individual')"
                [class]="
                  modoCobro() === 'individual'
                    ? 'rounded-lg bg-emerald-500 py-1.5 text-xs font-semibold text-slate-950'
                    : 'rounded-lg py-1.5 text-xs font-medium text-slate-400 hover:text-white'
                "
              >
                👤 Individual
              </button>
              <button
                type="button"
                (click)="modoCobro.set('equipo')"
                [class]="
                  modoCobro() === 'equipo'
                    ? 'rounded-lg bg-emerald-500 py-1.5 text-xs font-semibold text-slate-950'
                    : 'rounded-lg py-1.5 text-xs font-medium text-slate-400 hover:text-white'
                "
              >
                👥 Por Equipo / Grupo
              </button>
            </div>

            <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
              <div class="mb-3 flex items-center justify-between">
                <h3 class="text-sm font-semibold text-white">
                  {{ modoCobro() === 'individual' ? 'Control de pagos' : 'Pagos por Equipo' }}
                </h3>
                <span class="text-xs text-slate-400">
                  Pagados: {{ pagadosCount() }}/{{ jugadoresCaja().length }}
                </span>
              </div>

              @if (jugadoresCaja().length === 0) {
                <p class="py-4 text-center text-sm text-slate-500">No hay jugadores registrados aún.</p>
              } @else if (modoCobro() === 'equipo' && equiposFormados().length > 0) {
                <ul class="divide-y divide-slate-800">
                  @for (eq of equiposFormados(); track eq.codigo) {
                    <li class="flex items-center justify-between py-3">
                      <div>
                        <p class="text-sm font-semibold text-white">
                          Equipo {{ eq.codigo }} ({{ eq.jugadores.length }} jug.)
                        </p>
                        <p class="text-xs text-slate-400">
                          Total: S/ {{ (cuotaPorJugador() * eq.jugadores.length) | number: '1.2-2' }} •
                          Pagados: {{ contarPagadosEquipo(eq.jugadores) }}/{{ eq.jugadores.length }}
                        </p>
                      </div>
                      <button
                        type="button"
                        (click)="togglePagoEquipo(eq.jugadores)"
                        [disabled]="accionCargando() || (!!p.pin_admin && !adminVerificado())"
                        [class]="
                          equipoTodoPagado(eq.jugadores)
                            ? 'rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-500/40'
                            : 'rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 disabled:opacity-50'
                        "
                      >
                        {{ equipoTodoPagado(eq.jugadores) ? '✅ Pagado' : '⏳ Marcar Pagado' }}
                      </button>
                    </li>
                  }
                </ul>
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

        <!-- PESTAÑA 4: PAGOS Y CANCHA -->
        @if (pestanaActiva() === 'pagos') {
          <section class="space-y-4">
            @if (!esOrganizadorAutorizado()) {
              <div class="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                🔒 Montos detallados y edición visibles solo para el organizador (Modo Admin).
              </div>

              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4">
                <h3 class="mb-3 text-sm font-bold text-white">Estado de inscripción por equipo</h3>
                @if (equiposFormados().length === 0) {
                  <p class="text-xs text-slate-400">Aún no se han formado equipos.</p>
                } @else {
                  <ul class="divide-y divide-slate-800">
                    @for (eq of equiposFormados(); track eq.codigo) {
                      <li class="flex items-center justify-between py-2.5 text-xs">
                        <span class="font-semibold text-white">Equipo {{ eq.codigo }}</span>
                        <span
                          [class]="
                            estadoPagoEquipo(eq.codigo) === 'Pagado'
                              ? 'rounded bg-emerald-500/20 px-2 py-0.5 font-semibold text-emerald-300'
                              : estadoPagoEquipo(eq.codigo) === 'Parcial'
                                ? 'rounded bg-amber-400/20 px-2 py-0.5 font-semibold text-amber-300'
                                : 'rounded bg-slate-800 px-2 py-0.5 text-slate-300'
                          "
                        >
                          {{ estadoPagoEquipo(eq.codigo) === 'Pagado' ? '✅ Al día' : estadoPagoEquipo(eq.codigo) }}
                        </span>
                      </li>
                    }
                  </ul>
                }
              </div>
            } @else {
              <!-- Resumen financiero -->
              <div class="grid grid-cols-2 gap-2">
                <div class="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
                  <p class="text-[11px] uppercase text-emerald-300">Total Recaudado</p>
                  <p class="mt-0.5 text-lg font-bold text-emerald-400">
                    S/ {{ resumenFinanzas().recaudado | number: '1.2-2' }}
                  </p>
                </div>
                <div class="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
                  <p class="text-[11px] uppercase text-amber-300">Por Cobrar</p>
                  <p class="mt-0.5 text-lg font-bold text-amber-400">
                    S/ {{ resumenFinanzas().pendiente | number: '1.2-2' }}
                  </p>
                </div>
                <div class="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                  <p class="text-[11px] uppercase text-slate-400">Costo Cancha</p>
                  <p class="mt-0.5 text-base font-bold text-white">
                    S/ {{ resumenFinanzas().costoCanchaTotal | number: '1.2-2' }}
                  </p>
                </div>
                <div class="rounded-xl border border-slate-800 bg-slate-900/90 p-3">
                  <p class="text-[11px] uppercase text-slate-400">Balance Neto</p>
                  <p
                    [class]="
                      resumenFinanzas().balance >= 0
                        ? 'mt-0.5 text-base font-bold text-emerald-400'
                        : 'mt-0.5 text-base font-bold text-rose-400'
                    "
                  >
                    S/ {{ resumenFinanzas().balance | number: '1.2-2' }}
                  </p>
                </div>
              </div>

              <!-- Configuración de cuotas y cancha -->
              <div class="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/90 p-4 text-xs">
                <h3 class="text-sm font-bold text-white">⚙️ Configuración de Cuotas y Cancha</h3>
                <div class="grid grid-cols-2 gap-3">
                  <label class="block text-slate-300">
                    <span class="mb-1 block text-[11px] text-slate-400">Inscripción por equipo (S/)</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      [ngModel]="finanzasConfig().inscripcionPorEquipo"
                      (ngModelChange)="actualizarFinanzas({ inscripcionPorEquipo: +$event || 0 })"
                      class="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                    />
                  </label>
                  <label class="block text-slate-300">
                    <span class="mb-1 block text-[11px] text-slate-400">Tipo costo cancha</span>
                    <select
                      [ngModel]="finanzasConfig().tipoCostoCancha"
                      (ngModelChange)="actualizarFinanzas({ tipoCostoCancha: $event })"
                      class="w-full rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-white"
                    >
                      <option value="total">Monto total</option>
                      <option value="por_partido">Por partido jugado</option>
                    </select>
                  </label>
                </div>
                <label class="block text-slate-300">
                  <span class="mb-1 block text-[11px] text-slate-400">
                    {{ finanzasConfig().tipoCostoCancha === 'total' ? 'Costo total cancha/árbitro (S/)' : 'Costo por partido (S/)' }}
                  </span>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    [ngModel]="finanzasConfig().costoCancha"
                    (ngModelChange)="actualizarFinanzas({ costoCancha: +$event || 0 })"
                    class="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                  />
                </label>
              </div>

              <!-- Pagos por equipo -->
              <div class="rounded-2xl border border-slate-800 bg-slate-900/90 p-4 space-y-3">
                <div class="flex items-center justify-between">
                  <h3 class="text-sm font-bold text-white">💳 Pagos por Equipo</h3>
                  @if (esPro() && equiposFormados().length > 0) {
                    <button
                      type="button"
                      (click)="exportarPagosCsv()"
                      class="rounded-lg bg-amber-400/20 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-400/30"
                    >
                      📥 Exportar CSV
                    </button>
                  }
                </div>
                @if (equiposFormados().length === 0) {
                  <p class="text-xs text-slate-400">Arma los equipos primero para gestionar sus inscripciones.</p>
                } @else {
                  <ul class="space-y-2.5">
                    @for (eq of equiposFormados(); track eq.codigo) {
                      <li class="rounded-xl border border-slate-800 bg-slate-950/80 p-3 text-xs space-y-2">
                        <div class="flex items-center justify-between">
                          <span class="font-bold text-white">Equipo {{ eq.codigo }}</span>
                          <span
                            [class]="
                              estadoPagoEquipo(eq.codigo) === 'Pagado'
                                ? 'rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300'
                                : estadoPagoEquipo(eq.codigo) === 'Parcial'
                                  ? 'rounded bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-300'
                                  : 'rounded bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300'
                            "
                          >
                            {{ estadoPagoEquipo(eq.codigo) }}
                          </span>
                        </div>

                        <div class="flex flex-wrap items-center gap-2">
                          <label class="flex items-center gap-1 text-slate-300">
                            <span>Pagado S/</span>
                            <input
                              type="number"
                              min="0"
                              [ngModel]="finanzasConfig().pagosEquipos[eq.codigo]?.montoPagado ?? 0"
                              (ngModelChange)="registrarPagoEquipo(eq.codigo, +$event || 0)"
                              class="w-20 rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                            />
                          </label>

                          <select
                            [ngModel]="finanzasConfig().pagosEquipos[eq.codigo]?.metodo ?? 'Yape'"
                            (ngModelChange)="actualizarMetodoPago(eq.codigo, $event)"
                            class="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white"
                          >
                            <option value="Yape">Yape</option>
                            <option value="Plin">Plin</option>
                            <option value="Efectivo">Efectivo</option>
                            <option value="Transferencia">Transferencia</option>
                          </select>

                          <button
                            type="button"
                            (click)="registrarPagoEquipo(eq.codigo, finanzasConfig().inscripcionPorEquipo)"
                            class="ml-auto rounded-lg bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/30"
                          >
                            ✓ Pagado completo
                          </button>
                        </div>

                        <p class="text-[11px] text-slate-400">
                          Cuota: S/ {{ finanzasConfig().inscripcionPorEquipo | number: '1.2-2' }} •
                          Saldo pendiente: S/ {{ saldoPendienteEquipo(eq.codigo) | number: '1.2-2' }}
                        </p>
                      </li>
                    }
                  </ul>
                }
              </div>
            }
          </section>
        }
      }

      <!-- Modal de Historial de Equipo en el Torneo Actual -->
      @if (equipoSeleccionadoHistorial(); as eqSel) {
        @if (historialEquipoSeleccionado(); as hist) {
          <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center">
            <div class="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl">
              <div class="mb-3 flex items-center justify-between">
                <div>
                  <h3 class="text-base font-bold text-white">📋 Historial: Equipo {{ eqSel }}</h3>
                  <p class="text-xs text-emerald-400">Instancia: {{ hist.instancia }}</p>
                </div>
                <button
                  type="button"
                  (click)="equipoSeleccionadoHistorial.set(null)"
                  class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
                >
                  ✕ Cerrar
                </button>
              </div>

              <div class="mb-4 grid grid-cols-4 gap-2 text-center text-xs">
                <div class="rounded-lg bg-slate-950 p-2">
                  <p class="text-[10px] text-slate-400">PJ</p>
                  <p class="font-bold text-white">{{ hist.pj }}</p>
                </div>
                <div class="rounded-lg bg-slate-950 p-2">
                  <p class="text-[10px] text-slate-400">G / E / P</p>
                  <p class="font-bold text-emerald-400">{{ hist.pg }}/{{ hist.pe }}/{{ hist.pp }}</p>
                </div>
                <div class="rounded-lg bg-slate-950 p-2">
                  <p class="text-[10px] text-slate-400">GF / GC</p>
                  <p class="font-bold text-white">{{ hist.gf }}/{{ hist.gc }}</p>
                </div>
                <div class="rounded-lg bg-slate-950 p-2">
                  <p class="text-[10px] text-slate-400">DG</p>
                  <p class="font-bold text-sky-300">{{ hist.dg }}</p>
                </div>
              </div>

              <h4 class="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Partidos jugados
              </h4>
              @if (hist.partidos.length === 0) {
                <p class="py-3 text-center text-xs text-slate-500">Sin partidos registrados aún.</p>
              } @else {
                <ul class="space-y-2">
                  @for (m of hist.partidos; track m.id) {
                    <li class="rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 text-xs">
                      <div class="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                        <span>{{ m.etapa }} • ⏰ {{ m.horario }}</span>
                        <span
                          [class]="
                            m.resultado === 'Ganó'
                              ? 'font-semibold text-emerald-400'
                              : m.resultado === 'Perdió'
                                ? 'font-semibold text-rose-400'
                                : 'text-amber-300'
                          "
                        >
                          {{ m.resultado }}
                        </span>
                      </div>
                      <p class="font-medium text-white">
                        vs Eq. {{ m.rival }} ({{ m.marcador }})
                      </p>
                    </li>
                  }
                </ul>
              }
            </div>
          </div>
        }
      }
      <!-- Modal Activar Plan Pro -->
      @if (mostrarModalPro()) {
        <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 sm:items-center">
          <div class="w-full max-w-md rounded-2xl border border-amber-500/30 bg-slate-900 p-5 shadow-2xl">
            <div class="mb-3 flex items-center justify-between">
              <h3 class="text-base font-bold text-amber-300">⭐ Activar PichangaPro Pro</h3>
              <button
                type="button"
                (click)="mostrarModalPro.set(false)"
                class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              >
                ✕
              </button>
            </div>

            <ul class="mb-4 space-y-1.5 text-xs text-slate-300">
              <li>✅ Múltiples canchas en paralelo (2, 3 o 4 canchas)</li>
              <li>✅ Bracket completo y fase de grupos avanzada</li>
              <li>✅ Control financiero de cuotas, abonos y balance neto</li>
              <li>✅ Tarjetas PNG personalizadas, CSV y Modo TV</li>
            </ul>

            <div class="mb-4 space-y-2 rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 text-xs">
              <p class="font-semibold text-emerald-300">¿No tienes código? Solicítalo aquí:</p>
              <p class="text-slate-300">📱 Yape / Plin / WhatsApp: <strong>926 424 814</strong></p>
              <p class="text-slate-400">✉️ {{ 'josevalentin250890@gmail.com' }}</p>
              <button
                type="button"
                (click)="solicitarCodigoProWhatsApp()"
                class="mt-1 w-full rounded-xl bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                📲 Solicitar Código Pro por WhatsApp
              </button>
            </div>

            @if (errorPro()) {
              <div class="mb-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {{ errorPro() }}
              </div>
            }

            <div class="flex gap-2">
              <input
                type="text"
                [ngModel]="codigoProInput()"
                (ngModelChange)="codigoProInput.set($event)"
                placeholder="Ingresa tu Código Pro"
                class="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs uppercase tracking-wider text-white focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                (click)="activarPro()"
                [disabled]="activandoPro() || !codigoProInput().trim()"
                class="rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                {{ activandoPro() ? 'Validando...' : 'Activar' }}
              </button>
            </div>
          </div>
        </div>
      }

      <!-- Modal Generador de Tarjeta PNG para WhatsApp -->
      @if (mostrarModalImagen()) {
        <div class="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-4 sm:items-center">
          <div class="max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-800 bg-slate-900 p-4 shadow-2xl">
            <div class="mb-3 flex items-center justify-between">
              <h3 class="text-sm font-bold text-white">📲 Tarjeta para WhatsApp</h3>
              <button
                type="button"
                (click)="mostrarModalImagen.set(false)"
                class="rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-slate-300 hover:text-white"
              >
                ✕ Cerrar
              </button>
            </div>

            <div class="mb-3 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                (click)="cambiarTipoTarjeta('fixture')"
                [class]="
                  tipoTarjeta() === 'fixture'
                    ? 'rounded-lg bg-emerald-500 py-1.5 text-[11px] font-bold text-slate-950'
                    : 'rounded-lg border border-slate-700 bg-slate-950 py-1.5 text-[11px] text-slate-300'
                "
              >
                📅 Fixture
              </button>
              <button
                type="button"
                (click)="cambiarTipoTarjeta('tabla')"
                [class]="
                  tipoTarjeta() === 'tabla'
                    ? 'rounded-lg bg-emerald-500 py-1.5 text-[11px] font-bold text-slate-950'
                    : 'rounded-lg border border-slate-700 bg-slate-950 py-1.5 text-[11px] text-slate-300'
                "
              >
                📊 Tabla
              </button>
              <button
                type="button"
                (click)="cambiarTipoTarjeta('campeon')"
                [disabled]="!campeonEliminatorias() && !torneoConfig().bracket?.campeon"
                [class]="
                  tipoTarjeta() === 'campeon'
                    ? 'rounded-lg bg-amber-400 py-1.5 text-[11px] font-bold text-slate-950'
                    : 'rounded-lg border border-slate-700 bg-slate-950 py-1.5 text-[11px] text-slate-300 disabled:opacity-40'
                "
              >
                🏆 Campeón
              </button>
            </div>

            @if (imagenPreviewUrl()) {
              <img
                [src]="imagenPreviewUrl()"
                alt="Vista previa de tarjeta"
                class="mb-3 w-full rounded-xl border border-slate-800"
              />
            }

            <div class="grid grid-cols-2 gap-2">
              <button
                type="button"
                (click)="compartirImagenWhatsApp()"
                class="rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
              >
                📤 Compartir WhatsApp
              </button>
              <button
                type="button"
                (click)="descargarImagenPng()"
                class="rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-xs font-semibold text-white hover:bg-slate-700"
              >
                ⬇️ Descargar PNG
              </button>
            </div>
          </div>
        </div>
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

  // Cobro y continuidad
  readonly modoCobro = signal<ModoCobro>('individual');
  readonly guardandoProgreso = signal(false);
  readonly editandoFechaPartido = signal(false);
  readonly nuevaFechaPartido = signal('');

  // Plan Pro
  readonly esPro = computed(() => !!this.partido()?.es_pro);
  readonly mostrarModalPro = signal(false);
  readonly codigoProInput = signal('');
  readonly activandoPro = signal(false);
  readonly errorPro = signal<string | null>(null);

  // Permisos de organizador / solo lectura
  readonly usuarioId = signal<string | null>(null);
  readonly mostrarModalOrganizador = signal(false);
  readonly pinOrganizadorIngresado = signal('');
  readonly nuevaClaveAdmin = signal('');
  readonly equipoSeleccionadoHistorial = signal<string | null>(null);

  // Cronómetro en vivo
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  readonly tiempoRestanteSeg = signal(600);
  readonly cronometroCorriendo = signal(false);
  readonly tiempoCumplido = signal(false);

  // Generador de imagen PNG
  readonly mostrarModalImagen = signal(false);
  readonly tipoTarjeta = signal<'fixture' | 'tabla' | 'campeon'>('fixture');
  readonly imagenPreviewUrl = signal<string | null>(null);
  private imagenBlob: Blob | null = null;

  // Cola offline y sincronización
  readonly estaOnline = signal(typeof navigator !== 'undefined' ? navigator.onLine : true);
  readonly cambiosPendientes = signal(0);
  readonly sincronizando = signal(false);
  readonly mensajeSync = signal<string | null>(null);
  private syncRevision = 0;

  // Múltiples canchas
  readonly filtroCancha = signal<string>('TODAS');

  readonly canchasDisponibles = computed(() => {
    const n = Math.min(4, Math.max(1, this.torneoConfig().cantidadCanchas ?? 1));
    return Array.from({ length: n }, (_, i) => `Cancha ${i + 1}`);
  });

  readonly encuentrosFiltrados = computed(() => {
    const lista = this.torneoConfig().encuentros;
    const f = this.filtroCancha();
    if (f === 'TODAS' || (this.torneoConfig().cantidadCanchas ?? 1) <= 1) return lista;
    return lista.filter((e) => (e.cancha ?? 'Cancha 1') === f);
  });

  private readonly onOnlineHandler = () => {
    this.estaOnline.set(true);
    void this.sincronizarPendientes();
  };

  private readonly onOfflineHandler = () => {
    this.estaOnline.set(false);
  };
  // Eventos de goles y tarjetas por partido
  readonly eventosAbiertosId = signal<string | null>(null);
  readonly eventoJugadorIdA = signal('');
  readonly eventoJugadorIdB = signal('');
  readonly eventoNombreRapidoA = signal('');
  readonly eventoNombreRapidoB = signal('');

  readonly finanzasConfig = computed<FinanzasConfig>(() => ({
    ...DEFAULT_FINANZAS,
    ...(this.torneoConfig().finanzas ?? {}),
  }));

  readonly resumenFinanzas = computed(() => {
    const fin = this.finanzasConfig();
    const eqs = this.equiposFormados();
    const totalEsperado = eqs.length * fin.inscripcionPorEquipo;
    let recaudado = 0;
    for (const eq of eqs) {
      recaudado += Number(fin.pagosEquipos[eq.codigo]?.montoPagado ?? 0);
    }
    const pendiente = Math.max(0, totalEsperado - recaudado);
    const partidosJugados = this.torneoConfig().encuentros.filter((e) => !!e.ganador).length;
    const costoCanchaTotal =
      fin.tipoCostoCancha === 'por_partido' ? fin.costoCancha * partidosJugados : fin.costoCancha;
    return {
      recaudado,
      pendiente,
      costoCanchaTotal,
      balance: recaudado - costoCanchaTotal,
    };
  });

  readonly tablaGoleadores = computed(() => {
    const mapa = new Map<
      string,
      { nombre: string; equipos: string[]; goles: number; amarillas: number; rojas: number }
    >();

    for (const enc of this.torneoConfig().encuentros) {
      for (const ev of enc.eventos ?? []) {
        const key = ev.jugadorNombre.trim().toLowerCase();
        if (!key) continue;
        if (!mapa.has(key)) {
          mapa.set(key, {
            nombre: ev.jugadorNombre.trim(),
            equipos: [],
            goles: 0,
            amarillas: 0,
            rojas: 0,
          });
        }
        const item = mapa.get(key)!;
        if (!item.equipos.includes(ev.equipo)) item.equipos.push(ev.equipo);
        if (ev.tipo === 'gol') item.goles++;
        else if (ev.tipo === 'amarilla') item.amarillas++;
        else if (ev.tipo === 'roja') item.rojas++;
      }
    }

    return Array.from(mapa.values()).sort(
      (a, b) => b.goles - a.goles || a.rojas - b.rojas || a.amarillas - b.amarillas || a.nombre.localeCompare(b.nombre)
    );
  });

  readonly historialEquipoSeleccionado = computed(() => {
    const eq = this.equipoSeleccionadoHistorial();
    const p = this.partido();
    if (!eq || !p) return null;

    const encuentros = this.torneoConfig().encuentros;
    let pj = 0, pg = 0, pe = 0, pp = 0, gf = 0, gc = 0;
    let instancia = 'Fase de Grupos';
    const lista: { id: string; etapa: string; horario: string; rival: string; marcador: string; resultado: string }[] = [];

    encuentros.forEach((enc, idx) => {
      if (enc.equipoA !== eq && enc.equipoB !== eq) return;
      const esA = enc.equipoA === eq;
      const rival = esA ? enc.equipoB : enc.equipoA;
      if (rival === 'BYE') return;

      const etapa = enc.etapa ?? (enc.grupo ? `Grupo ${enc.grupo}` : 'Partido');
      if (enc.etapa) instancia = enc.etapa;

      const gPropio = Number(esA ? (enc.golesA ?? 0) : (enc.golesB ?? 0));
      const gRival = Number(esA ? (enc.golesB ?? 0) : (enc.golesA ?? 0));
      let resultado = 'Pendiente';

      if (enc.ganador) {
        pj++;
        gf += gPropio;
        gc += gRival;
        if (enc.ganador === 'EMPATE') {
          pe++;
          resultado = 'Empate';
        } else if (enc.ganador === eq) {
          pg++;
          resultado = 'Ganó';
        } else {
          pp++;
          resultado = 'Perdió';
        }
      }

      lista.push({
        id: enc.id,
        etapa,
        horario: enc.fechaHora ? this.formatearFecha(enc.fechaHora) : this.calcularHoraEncuentro(p.fecha_hora, idx),
        rival,
        marcador: `${gPropio} - ${gRival}`,
        resultado,
      });
    });

    if (this.campeonEliminatorias() === eq || this.torneoConfig().bracket?.campeon === eq) {
      instancia = '🏆 Campeón';
    }

    return { pj, pg, pe, pp, gf, gc, dg: gf - gc, instancia, partidos: lista };
  });

  readonly esOrganizadorAutorizado = computed(() => {
    if (this.adminVerificado()) return true;
    const uid = this.usuarioId();
    const p = this.partido();
    if (!uid || !p) return false;
    if (p.creador_id && p.creador_id === uid) return true;
    const delegados = this.torneoConfig().delegados ?? [];
    return delegados.includes(uid);
  });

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
        if (enc.equipoA === 'BYE' || enc.equipoB === 'BYE') continue;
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

  readonly clasificadosPorGrupoResumen = computed(() => {
    const cfg = this.torneoConfig();
    if (!cfg.gruposActivos || cfg.encuentros.length === 0) return [];
    const partidosGrupo = cfg.encuentros.filter((e) => !!e.grupo);
    const cant = cfg.clasificadosPorGrupo ?? 1;
    const res: { grupo: string; equipos: string[]; empatePendiente: string[] | null }[] = [];

    for (const g of this.gruposDisponibles()) {
      const delGrupo = partidosGrupo.filter((e) => e.grupo === g);
      if (delGrupo.length === 0) continue;
      const resuelto = delGrupo.every((e) => !!e.ganador);
      if (!resuelto) continue;
      const tabla = this.calcularTablaDeLista(delGrupo);

      if (tabla.length > cant) {
        const corte = tabla[cant - 1];
        const siguiente = tabla[cant];
        const criterio = cfg.criterioDesempate ?? 'dg_gf';
        if (this.sonEmpatadosEnCorte(corte, siguiente, criterio)) {
          const empatados = tabla
            .filter((t) => this.sonEmpatadosEnCorte(t, corte, criterio))
            .map((t) => `Eq. ${t.equipo}`);
          res.push({ grupo: g, equipos: [], empatePendiente: empatados });
          continue;
        }
      }

      const top = tabla.slice(0, cant).map((t) => `Eq. ${t.equipo}`);
      if (top.length > 0) {
        res.push({ grupo: g, equipos: top, empatePendiente: null });
      }
    }
    return res;
  });

  readonly campeonEliminatorias = computed(() => {
    const cfg = this.torneoConfig();
    if (cfg.encuentros.length === 0) return null;
    const elim = cfg.gruposActivos
      ? cfg.encuentros.filter((e) => !e.grupo)
      : cfg.modalidad === 'eliminatorias'
        ? cfg.encuentros
        : [];
    if (elim.length === 0) return null;
    const maxRonda = Math.max(...elim.map((e) => e.ronda ?? 1));
    const ultimos = elim.filter((e) => (e.ronda ?? 1) === maxRonda);
    if (ultimos.length === 1 && ultimos[0].ganador && ultimos[0].ganador !== 'EMPATE') {
      return ultimos[0].ganador;
    }
    return null;
  });

  async ngOnInit(): Promise<void> {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', this.onOnlineHandler);
      window.addEventListener('offline', this.onOfflineHandler);
    }
    this.usuarioId.set(await this.supabase.obtenerUsuarioActualId());
    const codigo = this.route.snapshot.paramMap.get('codigo') ?? '';
    if (!codigo) {
      this.errorMsg.set('Código de partido no válido.');
      this.cargando.set(false);
      return;
    }

    await this.cargarPartido(codigo);
  }

  ngOnDestroy(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', this.onOnlineHandler);
      window.removeEventListener('offline', this.onOfflineHandler);
    }
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
    }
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
      this.restaurarCronometro(partido.codigo);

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

  solicitarCodigoProWhatsApp(): void {
    const p = this.partido();
    const msg = `Hola, quiero activar el Plan Pro en PichangaPro para mi torneo "${p?.titulo ?? ''}" (Código: ${p?.codigo ?? ''}).`;
    window.open(`https://wa.me/51926424814?text=${encodeURIComponent(msg)}`, '_blank');
  }

  async activarPro(): Promise<void> {
    const p = this.partido();
    const codigo = this.codigoProInput().trim();
    if (!p || !codigo) return;

    this.activandoPro.set(true);
    this.errorPro.set(null);
    try {
      await this.supabase.activarCodigoPro(p.id, codigo);
      this.partido.set({ ...p, es_pro: true });
      this.mostrarModalPro.set(false);
      this.codigoProInput.set('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo activar el Código Pro.';
      this.errorPro.set(msg);
    } finally {
      this.activandoPro.set(false);
    }
  }

  desbloquearOrganizador(): void {
    const p = this.partido();
    if (!p) return;
    const pin = this.pinOrganizadorIngresado().trim();
    const pinOrg = this.torneoConfig().pinOrganizador;
    if (pin && (pin === p.pin_admin || (pinOrg && pin === pinOrg))) {
      this.adminVerificado.set(true);
      this.pinIngresado.set(pin);
      this.mostrarModalOrganizador.set(false);
      this.errorMsg.set(null);
    } else {
      this.errorMsg.set('PIN de organizador incorrecto.');
    }
  }

  bloquearEdicion(): void {
    this.adminVerificado.set(false);
    this.pinOrganizadorIngresado.set('');
    this.pinIngresado.set('');
    this.mostrarModalOrganizador.set(false);
  }

  guardarClaveAdmin(): void {
    const clave = this.nuevaClaveAdmin().trim();
    if (!clave || !this.esOrganizadorAutorizado()) return;
    void this.guardarTorneoConfig({ ...this.torneoConfig(), pinOrganizador: clave });
    this.nuevaClaveAdmin.set('');
  }

  private getOfflineKey(codigo: string): string {
    return `pichangapro_offline_${codigo}`;
  }

  private encolarOffline(codigo: string, config: TorneoConfig): void {
    try {
      localStorage.setItem(this.getOfflineKey(codigo), JSON.stringify(config));
      this.cambiosPendientes.update((c) => c + 1);
    } catch {
      // Ignorar errores de localStorage
    }
  }

  async sincronizarPendientes(): Promise<void> {
    const p = this.partido();
    if (!p || !this.estaOnline() || this.sincronizando()) return;

    let raw: string | null = null;
    try {
      raw = localStorage.getItem(this.getOfflineKey(p.codigo));
    } catch {
      return;
    }
    if (!raw) {
      this.cambiosPendientes.set(0);
      return;
    }

    const revInicio = this.syncRevision;
    this.sincronizando.set(true);
    try {
      const configPendiente = JSON.parse(raw) as TorneoConfig;
      const pin = this.pinIngresado().trim() || this.pinOrganizadorIngresado().trim();
      if (this.adminVerificado() && pin) {
        await this.supabase.actualizarTorneoConPin(p.id, pin, configPendiente);
      } else {
        await this.supabase.actualizarTorneoConfig(p.id, configPendiente);
      }

      if (this.syncRevision === revInicio) {
        localStorage.removeItem(this.getOfflineKey(p.codigo));
        this.cambiosPendientes.set(0);
        this.mensajeSync.set('✅ Sincronizado con la nube');
        setTimeout(() => this.mensajeSync.set(null), 3000);
      }
    } catch {
      // Mantener en cola para el siguiente intento
    } finally {
      this.sincronizando.set(false);
    }
  }

  private async guardarTorneoConfig(nueva: TorneoConfig): Promise<void> {
    const p = this.partido();
    if (!this.esOrganizadorAutorizado()) {
      this.errorMsg.set('Debes desbloquear el Modo Admin con la clave para guardar cambios.');
      return;
    }
    this.syncRevision++;
    this.torneoConfig.set(nueva);
    if (!p) return;

    if (!this.estaOnline()) {
      this.encolarOffline(p.codigo, nueva);
      return;
    }

    try {
      const pin = this.pinIngresado().trim() || this.pinOrganizadorIngresado().trim();
      if (this.adminVerificado() && pin) {
        await this.supabase.actualizarTorneoConPin(p.id, pin, nueva);
      } else {
        await this.supabase.actualizarTorneoConfig(p.id, nueva);
      }
    } catch {
      this.encolarOffline(p.codigo, nueva);
    }
  }

  cambiarModalidad(modalidad: Modalidad): void {
    void this.guardarTorneoConfig({ ...this.torneoConfig(), modalidad });
  }

  cambiarDuracion(minutos: number): void {
    const duracionMinutos = Math.max(5, Math.min(60, minutos || 10));
    void this.guardarTorneoConfig({ ...this.torneoConfig(), duracionMinutos });
  }

  cambiarCantidadCanchas(cantidad: number): void {
    const cantidadCanchas = Math.min(4, Math.max(1, cantidad || 1));
    this.filtroCancha.set('TODAS');
    void this.guardarTorneoConfig({ ...this.torneoConfig(), cantidadCanchas });
  }

  reasignarCanchaEncuentro(encuentroId: string, cancha: string): void {
    if (!this.esOrganizadorAutorizado()) return;
    const cfg = this.torneoConfig();
    const encuentros = cfg.encuentros.map((e) =>
      e.id === encuentroId ? { ...e, cancha } : e
    );
    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
  }

  toggleGrupos(gruposActivos: boolean): void {
    void this.guardarTorneoConfig({ ...this.torneoConfig(), gruposActivos });
  }

  cambiarCantidadGrupos(cantidadGrupos: number): void {
    void this.guardarTorneoConfig({ ...this.torneoConfig(), cantidadGrupos });
  }

  cambiarClasificadosPorGrupo(cantidad: number): void {
    const clasificadosPorGrupo: 1 | 2 = cantidad === 2 ? 2 : 1;
    const cfg = { ...this.torneoConfig(), clasificadosPorGrupo };
    if (cfg.gruposActivos && cfg.encuentros.length > 0) {
      cfg.encuentros = this.procesarProgresionGrupos(cfg.encuentros, cfg, true);
    }
    void this.guardarTorneoConfig(cfg);
  }

  cambiarCriterioDesempate(criterio: 'dg_gf' | 'solo_puntos'): void {
    const cfg: TorneoConfig = { ...this.torneoConfig(), criterioDesempate: criterio };
    if (cfg.gruposActivos && cfg.encuentros.length > 0) {
      const sinDesempatesPrevios = cfg.encuentros.filter((e) => e.etapa !== 'Desempate');
      cfg.encuentros = this.procesarProgresionGrupos(sinDesempatesPrevios, cfg, true);
    }
    void this.guardarTorneoConfig(cfg);
  }

  private sonEmpatadosEnCorte(
    a: TablaPosicion,
    b: TablaPosicion,
    criterio: 'dg_gf' | 'solo_puntos'
  ): boolean {
    if (criterio === 'solo_puntos') {
      return a.pts === b.pts;
    }
    return a.pts === b.pts && a.dg === b.dg && a.gf === b.gf;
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
      const etapa = this.etapaPorCantidad(eqs.length);
      for (let i = 0; i < eqs.length; i += 2) {
        const a = eqs[i];
        const b = eqs[i + 1] ?? 'BYE';
        encuentros.push({
          id: `enc-r1-${counter++}`,
          equipoA: a,
          equipoB: b,
          ronda: 1,
          etapa,
          ganador: b === 'BYE' ? a : null,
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

    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
  }

  private etapaPorCantidad(cantidadEquipos: number): string {
    if (cantidadEquipos <= 2) return 'Final';
    if (cantidadEquipos <= 4) return 'Semifinal';
    if (cantidadEquipos <= 8) return 'Cuartos de final';
    if (cantidadEquipos <= 16) return 'Octavos de final';
    return '16avos de final';
  }

  private procesarProgresionEliminatorias(
    encuentros: Encuentro[],
    rondaEditada?: number
  ): Encuentro[] {
    let lista =
      rondaEditada !== undefined
        ? encuentros.filter((e) => (e.ronda ?? 1) <= rondaEditada)
        : [...encuentros];

    if (lista.length === 0) return lista;

    const maxRonda = Math.max(...lista.map((e) => e.ronda ?? 1));
    const rondaActual = lista.filter((e) => (e.ronda ?? 1) === maxRonda);

    if (rondaActual.length <= 1) return lista;

    const todosResueltos = rondaActual.every(
      (e) => e.ganador && e.ganador !== 'EMPATE'
    );
    if (!todosResueltos) return lista;

    const ganadores = rondaActual.map((e) => e.ganador!);
    const siguienteRonda = maxRonda + 1;
    const etapa = this.etapaPorCantidad(ganadores.length);
    const nuevos: Encuentro[] = [];

    for (let i = 0; i < ganadores.length; i += 2) {
      const a = ganadores[i];
      const b = ganadores[i + 1] ?? 'BYE';
      nuevos.push({
        id: `enc-r${siguienteRonda}-${i / 2 + 1}`,
        equipoA: a,
        equipoB: b,
        ronda: siguienteRonda,
        etapa,
        ganador: b === 'BYE' ? a : null,
      });
    }

    return [...lista, ...nuevos];
  }

  private calcularTablaDeLista(lista: Encuentro[]): TablaPosicion[] {
    const stats = new Map<string, TablaPosicion>();
    const ensure = (eq: string) => {
      if (!stats.has(eq)) {
        stats.set(eq, { equipo: eq, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, dg: 0, pts: 0 });
      }
      return stats.get(eq)!;
    };

    for (const enc of lista) {
      if (enc.equipoA === 'BYE' || enc.equipoB === 'BYE') continue;
      const a = ensure(enc.equipoA);
      const b = ensure(enc.equipoB);
      if (!enc.ganador) continue;

      const gA = Number(enc.golesA ?? 0);
      const gB = Number(enc.golesB ?? 0);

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
  }

  private procesarProgresionGrupos(
    encuentros: Encuentro[],
    cfg: TorneoConfig,
    editadoEnGrupo: boolean,
    rondaEditada?: number
  ): Encuentro[] {
    const partidosGrupo = encuentros.filter((e) => !!e.grupo);
    const partidosElim = encuentros.filter((e) => !e.grupo);

    if (partidosGrupo.length === 0) return encuentros;

    const clasificadosPorGrupo = cfg.clasificadosPorGrupo ?? 1;
    const grupos = this.gruposDisponibles();
    const nuevosDesempates: Encuentro[] = [];

    for (const g of grupos) {
      const delGrupo = partidosGrupo.filter((e) => e.grupo === g);
      if (delGrupo.length === 0 || !delGrupo.every((e) => !!e.ganador)) continue;

      const tabla = this.calcularTablaDeLista(delGrupo);
      if (tabla.length > clasificadosPorGrupo) {
        const corte = tabla[clasificadosPorGrupo - 1];
        const siguiente = tabla[clasificadosPorGrupo];
        const criterio = cfg.criterioDesempate ?? 'dg_gf';
        if (this.sonEmpatadosEnCorte(corte, siguiente, criterio)) {
          const empatados = tabla
            .filter((t) => this.sonEmpatadosEnCorte(t, corte, criterio))
            .map((t) => t.equipo);

          const yaTieneDesempate = delGrupo.some((e) => e.etapa === 'Desempate');
          if (!yaTieneDesempate && empatados.length >= 2) {
            for (let i = 0; i < empatados.length; i++) {
              for (let j = i + 1; j < empatados.length; j++) {
                nuevosDesempates.push({
                  id: `enc-desempate-${g}-${Date.now()}-${i}-${j}`,
                  equipoA: empatados[i],
                  equipoB: empatados[j],
                  grupo: g,
                  etapa: 'Desempate',
                  ganador: null,
                });
              }
            }
          }
        }
      }
    }

    if (nuevosDesempates.length > 0) {
      return [...partidosGrupo, ...nuevosDesempates];
    }

    const gruposCompletos = partidosGrupo.every((e) => !!e.ganador);
    if (!gruposCompletos) {
      return partidosGrupo;
    }

    if (!editadoEnGrupo && partidosElim.length > 0) {
      const elimActualizados = this.procesarProgresionEliminatorias(partidosElim, rondaEditada);
      return [...partidosGrupo, ...elimActualizados];
    }

    const porGrupo: string[][] = [];
    for (const g of grupos) {
      const delGrupo = partidosGrupo.filter((e) => e.grupo === g);
      if (delGrupo.length === 0) continue;
      const tabla = this.calcularTablaDeLista(delGrupo);
      const top = tabla.slice(0, clasificadosPorGrupo).map((t) => t.equipo);
      if (top.length > 0) porGrupo.push(top);
    }

    const ordenados: string[] = [];
    if (clasificadosPorGrupo === 2 && porGrupo.length >= 2) {
      for (let i = 0; i < porGrupo.length; i += 2) {
        const g1 = porGrupo[i];
        const g2 = porGrupo[i + 1];
        if (g1 && g2) {
          ordenados.push(g1[0], g2[1] ?? g2[0]);
          if (g1[1]) ordenados.push(g2[0], g1[1]);
        } else if (g1) {
          ordenados.push(...g1);
        }
      }
    } else {
      for (const g of porGrupo) {
        ordenados.push(...g);
      }
    }

    if (ordenados.length < 2) return partidosGrupo;

    const etapa = this.etapaPorCantidad(ordenados.length);
    const elimRonda1: Encuentro[] = [];
    for (let i = 0; i < ordenados.length; i += 2) {
      const a = ordenados[i];
      const b = ordenados[i + 1] ?? 'BYE';
      elimRonda1.push({
        id: `enc-elim-r1-${i / 2 + 1}`,
        equipoA: a,
        equipoB: b,
        ronda: 1,
        etapa,
        ganador: b === 'BYE' ? a : null,
      });
    }

    return [...partidosGrupo, ...elimRonda1];
  }

  registrarGanador(encuentroId: string, ganador: string): void {
    const cfg = this.torneoConfig();
    const actual = cfg.encuentros.find((e) => e.id === encuentroId);
    if (!actual) return;

    const desmarcando = actual.ganador === ganador;
    const requiereMarcador =
      cfg.modalidad === 'puntos' ||
      actual.golesA !== null && actual.golesA !== undefined ||
      actual.golesB !== null && actual.golesB !== undefined;

    if (!desmarcando && requiereMarcador) {
      const gA = actual.golesA ?? 0;
      const gB = actual.golesB ?? 0;

      if (ganador === 'EMPATE') {
        if (gA !== gB) {
          this.errorMsg.set(
            `Para marcar Empate, ambos equipos deben tener los mismos goles (actualmente ${gA} - ${gB}).`
          );
          return;
        }
      } else if (ganador === actual.equipoA && gA <= gB) {
        this.errorMsg.set(
          `Para marcar ganador a Eq. ${actual.equipoA}, registra primero sus goles mayores que los del rival (${gA} - ${gB}).`
        );
        return;
      } else if (ganador === actual.equipoB && gB <= gA) {
        this.errorMsg.set(
          `Para marcar ganador a Eq. ${actual.equipoB}, registra primero sus goles mayores que los del rival (${gA} - ${gB}).`
        );
        return;
      }
    }

    this.errorMsg.set(null);
    let rondaEditada: number | undefined;
    let editadoEnGrupo = false;
    let encuentros = cfg.encuentros.map((e) => {
      if (e.id !== encuentroId) return e;
      editadoEnGrupo = !!e.grupo;
      rondaEditada = e.ronda ?? 1;
      const nuevoGanador = desmarcando ? null : ganador;
      const golesA =
        nuevoGanador === 'EMPATE' && e.golesA == null && e.golesB == null ? 0 : e.golesA;
      const golesB =
        nuevoGanador === 'EMPATE' && e.golesA == null && e.golesB == null ? 0 : e.golesB;
      return { ...e, golesA, golesB, ganador: nuevoGanador };
    });

    if (cfg.gruposActivos) {
      encuentros = this.procesarProgresionGrupos(encuentros, cfg, editadoEnGrupo, rondaEditada);
    } else if (cfg.modalidad === 'eliminatorias') {
      encuentros = this.procesarProgresionEliminatorias(encuentros, rondaEditada);
    }

    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
  }

  actualizarGoles(encuentroId: string, lado: 'A' | 'B', valor: number | string): void {
    const cfg = this.torneoConfig();
    const num = valor === '' || valor === null ? null : Math.max(0, Number(valor));
    let rondaEditada: number | undefined;
    let editadoEnGrupo = false;
    let encuentros = cfg.encuentros.map((e) => {
      if (e.id !== encuentroId) return e;
      editadoEnGrupo = !!e.grupo;
      rondaEditada = e.ronda ?? 1;
      const golesA = lado === 'A' ? num : (e.golesA ?? null);
      const golesB = lado === 'B' ? num : (e.golesB ?? null);
      let ganador = e.ganador ?? null;
      if (golesA !== null && golesB !== null) {
        ganador = golesA > golesB ? e.equipoA : golesB > golesA ? e.equipoB : 'EMPATE';
      }
      return { ...e, golesA, golesB, ganador };
    });

    if (cfg.gruposActivos) {
      encuentros = this.procesarProgresionGrupos(encuentros, cfg, editadoEnGrupo, rondaEditada);
    } else if (cfg.modalidad === 'eliminatorias') {
      encuentros = this.procesarProgresionEliminatorias(encuentros, rondaEditada);
    }

    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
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

  async guardarProgresoManual(): Promise<void> {
    const p = this.partido();
    if (!p) return;
    this.guardandoProgreso.set(true);
    this.errorMsg.set(null);
    try {
      const nueva: TorneoConfig = {
        ...this.torneoConfig(),
        ultimoGuardado: new Date().toISOString(),
      };
      this.torneoConfig.set(nueva);
      await this.supabase.actualizarTorneoConfig(p.id, nueva);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo guardar el progreso.';
      this.errorMsg.set(msg);
    } finally {
      this.guardandoProgreso.set(false);
    }
  }

  async guardarFechaPartido(): Promise<void> {
    const p = this.partido();
    const nueva = this.nuevaFechaPartido();
    if (!p || !nueva) return;
    try {
      const iso = new Date(nueva).toISOString();
      await this.supabase.actualizarFechaPartido(p.id, iso);
      this.partido.set({ ...p, fecha_hora: iso });
      this.editandoFechaPartido.set(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar la fecha.';
      this.errorMsg.set(msg);
    }
  }

  actualizarFechaEncuentro(encuentroId: string, fechaHora: string): void {
    const cfg = this.torneoConfig();
    const encuentros = cfg.encuentros.map((e) =>
      e.id === encuentroId ? { ...e, fechaHora: fechaHora || null } : e
    );
    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
  }

  private nombreRonda(totalEquiposEnRonda: number): string {
    if (totalEquiposEnRonda >= 32) return '16avos de final';
    if (totalEquiposEnRonda >= 16) return 'Octavos de final';
    if (totalEquiposEnRonda >= 8) return 'Cuartos de final';
    if (totalEquiposEnRonda >= 4) return 'Semifinal';
    return 'Final';
  }

  generarBracket(): void {
    const eqs = this.equiposFormados().map((e) => e.codigo);
    if (eqs.length < 2) return;

    let size = 2;
    while (size < eqs.length && size < 32) {
      size *= 2;
    }

    if (size === 2) {
      const bracket: BracketEstado = {
        rondasIzquierda: [],
        rondasDerecha: [],
        final: { id: 'final', equipoA: eqs[0], equipoB: eqs[1], ganador: null },
        campeon: null,
      };
      void this.guardarTorneoConfig({ ...this.torneoConfig(), bracket });
      return;
    }

    const half = size / 2;
    const slots: string[] = [...eqs];
    while (slots.length < size) {
      slots.push('BYE');
    }

    const construirLado = (ladoSlots: string[], prefijo: string): BracketRonda[] => {
      const rondas: BracketRonda[] = [];
      const inicial: Encuentro[] = [];

      for (let i = 0; i < ladoSlots.length; i += 2) {
        const a = ladoSlots[i];
        const b = ladoSlots[i + 1] ?? 'BYE';
        const ganadorAuto = a !== 'BYE' && b === 'BYE' ? a : b !== 'BYE' && a === 'BYE' ? b : null;
        inicial.push({
          id: `${prefijo}-r0-${i / 2}`,
          equipoA: a,
          equipoB: b,
          ganador: ganadorAuto,
        });
      }

      rondas.push({ nombre: this.nombreRonda(size), encuentros: inicial });

      let totalEnRonda = half;
      let rIdx = 1;
      while (totalEnRonda > 2) {
        const prev = rondas[rIdx - 1].encuentros;
        const siguientes: Encuentro[] = [];
        for (let i = 0; i < prev.length; i += 2) {
          const a = prev[i]?.ganador ?? '?';
          const b = prev[i + 1]?.ganador ?? '?';
          siguientes.push({
            id: `${prefijo}-r${rIdx}-${i / 2}`,
            equipoA: a,
            equipoB: b,
            ganador: null,
          });
        }
        rondas.push({ nombre: this.nombreRonda(totalEnRonda), encuentros: siguientes });
        totalEnRonda /= 2;
        rIdx++;
      }

      return rondas;
    };

    const rondasIzquierda = construirLado(slots.slice(0, half), 'izq');
    const rondasDerecha = construirLado(slots.slice(half), 'der');

    const ultIzq = rondasIzquierda[rondasIzquierda.length - 1]?.encuentros[0];
    const ultDer = rondasDerecha[rondasDerecha.length - 1]?.encuentros[0];

    const final: Encuentro = {
      id: 'final',
      equipoA: ultIzq?.ganador ?? '?',
      equipoB: ultDer?.ganador ?? '?',
      ganador: null,
    };

    const bracket: BracketEstado = { rondasIzquierda, rondasDerecha, final, campeon: null };
    void this.guardarTorneoConfig({ ...this.torneoConfig(), bracket });
  }

  seleccionarGanadorBracket(
    lado: 'izquierda' | 'derecha',
    rondaIdx: number,
    encIdx: number,
    ganador: string
  ): void {
    if (ganador === 'BYE' || ganador === '?') return;
    const cfg = this.torneoConfig();
    const br = cfg.bracket;
    if (!br) return;

    const clonarRondas = (rondas: BracketRonda[]) =>
      rondas.map((r) => ({ ...r, encuentros: r.encuentros.map((e) => ({ ...e })) }));

    const rondasIzquierda = clonarRondas(br.rondasIzquierda);
    const rondasDerecha = clonarRondas(br.rondasDerecha);
    const target = lado === 'izquierda' ? rondasIzquierda : rondasDerecha;

    target[rondaIdx].encuentros[encIdx].ganador = ganador;

    if (rondaIdx + 1 < target.length) {
      const nextEncIdx = Math.floor(encIdx / 2);
      const nextEnc = target[rondaIdx + 1].encuentros[nextEncIdx];
      if (encIdx % 2 === 0) {
        nextEnc.equipoA = ganador;
      } else {
        nextEnc.equipoB = ganador;
      }
      nextEnc.ganador = null;
    }

    const ultIzq = rondasIzquierda[rondasIzquierda.length - 1]?.encuentros[0];
    const ultDer = rondasDerecha[rondasDerecha.length - 1]?.encuentros[0];

    const final: Encuentro = {
      ...(br.final ?? { id: 'final', equipoA: '?', equipoB: '?', ganador: null }),
      equipoA: ultIzq?.ganador ?? '?',
      equipoB: ultDer?.ganador ?? '?',
      ganador: null,
    };

    void this.guardarTorneoConfig({
      ...cfg,
      bracket: { rondasIzquierda, rondasDerecha, final, campeon: null },
    });
  }

  seleccionarGanadorFinal(ganador: string): void {
    if (ganador === '?') return;
    const cfg = this.torneoConfig();
    const br = cfg.bracket;
    if (!br || !br.final) return;

    void this.guardarTorneoConfig({
      ...cfg,
      bracket: {
        ...br,
        final: { ...br.final, ganador },
        campeon: ganador,
      },
    });
  }

  contarPagadosEquipo(lista: Jugador[]): number {
    return lista.filter((j) => j.pagado).length;
  }

  equipoTodoPagado(lista: Jugador[]): boolean {
    return lista.length > 0 && lista.every((j) => j.pagado);
  }

  async togglePagoEquipo(lista: Jugador[]): Promise<void> {
    const p = this.partido();
    if (!p || lista.length === 0) return;
    if (p.pin_admin && !this.adminVerificado()) {
      this.errorMsg.set('Debes ingresar el PIN de administrador primero.');
      return;
    }

    const nuevoEstado = !this.equipoTodoPagado(lista);
    const ids = lista.map((j) => j.id);

    this.accionCargando.set(true);
    this.errorMsg.set(null);
    try {
      await this.supabase.actualizarPagosLote(ids, nuevoEstado);
      const idSet = new Set(ids);
      this.jugadores.update((prev) =>
        prev.map((j) => (idSet.has(j.id) ? { ...j, pagado: nuevoEstado } : j))
      );

      const equipoCodigo = lista[0]?.equipo;
      const fin = this.finanzasConfig();
      if (equipoCodigo && equipoCodigo !== 'COMODIN' && fin.inscripcionPorEquipo > 0) {
        this.registrarPagoEquipo(
          equipoCodigo,
          nuevoEstado ? fin.inscripcionPorEquipo : 0
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo actualizar el pago del equipo.';
      this.errorMsg.set(msg);
    } finally {
      this.accionCargando.set(false);
    }
  }

  claseTarjetaFixture(grupo?: string): string {
    const base = 'rounded-xl border border-slate-800 bg-slate-950/80 p-3';
    switch (grupo) {
      case 'A':
        return `${base} border-l-4 border-l-red-500`;
      case 'B':
        return `${base} border-l-4 border-l-sky-500`;
      case 'C':
        return `${base} border-l-4 border-l-amber-500`;
      case 'D':
        return `${base} border-l-4 border-l-purple-500`;
      default:
        return base;
    }
  }

  claseBadgeGrupo(grupo?: string): string {
    const base = 'rounded px-1.5 py-0.5 text-[10px] font-bold';
    switch (grupo) {
      case 'A':
        return `${base} bg-red-500/20 text-red-300 ring-1 ring-red-500/40`;
      case 'B':
        return `${base} bg-sky-500/20 text-sky-300 ring-1 ring-sky-500/40`;
      case 'C':
        return `${base} bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40`;
      case 'D':
        return `${base} bg-purple-500/20 text-purple-300 ring-1 ring-purple-500/40`;
      default:
        return `${base} bg-slate-800 text-slate-300`;
    }
  }

  calcularHoraEncuentro(fechaIso: string, indice: number): string {
    const inicio = new Date(fechaIso).getTime();
    const canchas = Math.max(1, this.torneoConfig().cantidadCanchas ?? 1);
    const franja = Math.floor(indice / canchas);
    const offsetMs = franja * this.torneoConfig().duracionMinutos * 60_000;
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

      const eq = actualizado.equipo;
      const fin = this.finanzasConfig();
      if (eq && eq !== 'COMODIN' && fin.inscripcionPorEquipo > 0) {
        const miembros = this.jugadores().filter((j) => j.equipo === eq);
        const pagados = miembros.filter((j) => j.pagado).length;
        const monto =
          miembros.length > 0
            ? Math.round((pagados / miembros.length) * fin.inscripcionPorEquipo * 100) / 100
            : 0;
        this.registrarPagoEquipo(eq, monto);
      }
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

  // --- Cronómetro en vivo ---
  private getTimerKey(codigo: string): string {
    return `pichangapro_timer_${codigo}`;
  }

  private restaurarCronometro(codigo: string): void {
    const defaultSeg = (this.torneoConfig().duracionMinutos || 10) * 60;
    try {
      const raw = localStorage.getItem(this.getTimerKey(codigo));
      if (!raw) {
        this.tiempoRestanteSeg.set(defaultSeg);
        return;
      }
      const saved = JSON.parse(raw) as {
        restante: number;
        corriendo: boolean;
        ultimoTick: number;
        cumplido: boolean;
      };
      let restante = saved.restante ?? defaultSeg;
      if (saved.corriendo && saved.ultimoTick) {
        const transcurrido = Math.floor((Date.now() - saved.ultimoTick) / 1000);
        restante = Math.max(0, restante - transcurrido);
      }
      this.tiempoRestanteSeg.set(restante);
      this.tiempoCumplido.set(restante === 0 || !!saved.cumplido);
      if (saved.corriendo && restante > 0) {
        this.iniciarIntervaloCronometro();
      }
    } catch {
      this.tiempoRestanteSeg.set(defaultSeg);
    }
  }

  private guardarEstadoCronometro(): void {
    const codigo = this.partido()?.codigo;
    if (!codigo) return;
    try {
      localStorage.setItem(
        this.getTimerKey(codigo),
        JSON.stringify({
          restante: this.tiempoRestanteSeg(),
          corriendo: this.cronometroCorriendo(),
          ultimoTick: Date.now(),
          cumplido: this.tiempoCumplido(),
        })
      );
    } catch {
      // Ignorar errores de localStorage
    }
  }

  toggleCronometro(): void {
    if (!this.esOrganizadorAutorizado()) return;
    if (this.cronometroCorriendo()) {
      if (this.timerInterval) clearInterval(this.timerInterval);
      this.timerInterval = null;
      this.cronometroCorriendo.set(false);
      this.guardarEstadoCronometro();
    } else {
      if (this.tiempoRestanteSeg() <= 0) {
        this.tiempoRestanteSeg.set((this.torneoConfig().duracionMinutos || 10) * 60);
      }
      this.tiempoCumplido.set(false);
      this.iniciarIntervaloCronometro();
    }
  }

  private iniciarIntervaloCronometro(): void {
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.cronometroCorriendo.set(true);
    this.guardarEstadoCronometro();
    this.timerInterval = setInterval(() => {
      const actual = this.tiempoRestanteSeg();
      if (actual <= 1) {
        this.tiempoRestanteSeg.set(0);
        this.cronometroCorriendo.set(false);
        this.tiempoCumplido.set(true);
        if (this.timerInterval) clearInterval(this.timerInterval);
        this.timerInterval = null;
        this.guardarEstadoCronometro();
        this.sonarSilbato();
      } else {
        this.tiempoRestanteSeg.set(actual - 1);
        this.guardarEstadoCronometro();
      }
    }, 1000);
  }

  sumarMinutoCronometro(): void {
    if (!this.esOrganizadorAutorizado()) return;
    this.tiempoRestanteSeg.update((s) => s + 60);
    this.tiempoCumplido.set(false);
    this.guardarEstadoCronometro();
  }

  reiniciarCronometro(): void {
    if (!this.esOrganizadorAutorizado()) return;
    if (this.timerInterval) clearInterval(this.timerInterval);
    this.timerInterval = null;
    this.cronometroCorriendo.set(false);
    this.tiempoCumplido.set(false);
    this.tiempoRestanteSeg.set((this.torneoConfig().duracionMinutos || 10) * 60);
    this.guardarEstadoCronometro();
  }

  formatearCronometro(seg: number): string {
    const m = Math.floor(seg / 60);
    const s = seg % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  private sonarSilbato(): void {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate([300, 100, 300, 100, 400]);
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(2800, ctx.currentTime);
      osc.frequency.linearRampToValueAtTime(2400, ctx.currentTime + 0.4);
      osc.frequency.linearRampToValueAtTime(2750, ctx.currentTime + 0.8);
      gain.gain.setValueAtTime(0.3, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.1);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 1.1);
    } catch {
      // Silencioso si el navegador bloquea AudioContext
    }
  }

  // --- Generador de Tarjeta PNG (Canvas) ---
  abrirGeneradorImagen(tipo: 'fixture' | 'tabla' | 'campeon'): void {
    this.tipoTarjeta.set(tipo);
    this.mostrarModalImagen.set(true);
    void this.renderizarTarjetaCanvas();
  }

  cambiarTipoTarjeta(tipo: 'fixture' | 'tabla' | 'campeon'): void {
    this.tipoTarjeta.set(tipo);
    void this.renderizarTarjetaCanvas();
  }

  private async renderizarTarjetaCanvas(): Promise<void> {
    const p = this.partido();
    if (!p) return;

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Fondo deportivo oscuro
    const grad = ctx.createLinearGradient(0, 0, 0, 1350);
    grad.addColorStop(0, '#090d16');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Borde sutil
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 6;
    ctx.strokeRect(24, 24, 1032, 1302);

    // Cabecera
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(`⚽ PICHANGAPRO • CÓDIGO ${p.codigo}`, 64, 96);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(p.titulo.slice(0, 32), 64, 160);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '26px sans-serif';
    ctx.fillText(`📍 ${p.cancha}  •  🗓️ ${this.formatearFecha(p.fecha_hora)}`, 64, 210);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(64, 245);
    ctx.lineTo(1016, 245);
    ctx.stroke();

    const tipo = this.tipoTarjeta();
    let y = 310;

    if (tipo === 'campeon') {
      const camp = this.campeonEliminatorias() ?? this.torneoConfig().bracket?.campeon ?? '?';
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 44px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏆 CAMPEÓN OFICIAL 🏆', 540, 480);

      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 110px sans-serif';
      ctx.fillText(`EQUIPO ${camp}`, 540, 640);

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '32px sans-serif';
      ctx.fillText(p.titulo, 540, 740);
      ctx.textAlign = 'left';
    } else if (tipo === 'tabla') {
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('📊 TABLA DE POSICIONES Y CLASIFICADOS', 64, y);
      y += 55;

      for (const grp of this.tablasPorGrupo().slice(0, 2)) {
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 28px sans-serif';
        ctx.fillText(grp.titulo, 64, y);
        y += 40;

        ctx.fillStyle = '#94a3b8';
        ctx.font = 'bold 24px monospace';
        ctx.fillText('POS  EQUIPO      PJ   PG   PE   PP   DG   PTS', 64, y);
        y += 38;

        for (let i = 0; i < Math.min(grp.filas.length, 6); i++) {
          const f = grp.filas[i];
          ctx.fillStyle = i === 0 ? '#34d399' : '#e2e8f0';
          ctx.font = '24px monospace';
          const line = `${String(i + 1).padEnd(4)} Eq. ${f.equipo.padEnd(7)} ${String(f.pj).padStart(2)}   ${String(f.pg).padStart(2)}   ${String(f.pe).padStart(2)}   ${String(f.pp).padStart(2)}   ${String(f.dg).padStart(3)}   ${String(f.pts).padStart(3)}`;
          ctx.fillText(line, 64, y);
          y += 38;
        }
        y += 30;
      }
    } else {
      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText('📅 FIXTURE Y RESULTADOS', 64, y);
      y += 55;

      const lista = this.torneoConfig().encuentros.slice(0, 12);
      for (let i = 0; i < lista.length; i++) {
        const enc = lista[i];
        const hora = enc.fechaHora ? this.formatearHora(enc.fechaHora) : this.calcularHoraEncuentro(p.fecha_hora, i);
        const marcador = enc.equipoB === 'BYE'
          ? `Eq. ${enc.equipoA} (Pasa directo BYE)`
          : `Eq. ${enc.equipoA}  ${enc.golesA ?? 0} - ${enc.golesB ?? 0}  Eq. ${enc.equipoB}`;
        const win = enc.ganador && enc.ganador !== 'EMPATE' ? `  🏆 Eq. ${enc.ganador}` : enc.ganador === 'EMPATE' ? '  🤝 Empate' : '';

        ctx.fillStyle = '#94a3b8';
        ctx.font = '22px sans-serif';
        ctx.fillText(`#${i + 1} (${hora})`, 64, y);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 26px sans-serif';
        ctx.fillText(`${marcador}${win}`, 230, y);
        y += 56;
      }
    }

    // Pie de página
    ctx.fillStyle = '#64748b';
    ctx.font = '22px sans-serif';
    ctx.textAlign = 'center';
    const pie =
      this.esPro() && this.torneoConfig().marcaPropia?.trim()
        ? this.torneoConfig().marcaPropia!.trim()
        : 'Generado con PichangaPro';
    ctx.fillText(pie, 540, 1295);
    ctx.textAlign = 'left';

    this.imagenPreviewUrl.set(canvas.toDataURL('image/png'));
    canvas.toBlob((blob) => {
      this.imagenBlob = blob;
    }, 'image/png');
  }

  async compartirImagenWhatsApp(): Promise<void> {
    if (!this.imagenBlob) return;
    const p = this.partido();
    const file = new File([this.imagenBlob], `pichangapro-${p?.codigo ?? 'tarjeta'}.png`, {
      type: 'image/png',
    });

    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: p?.titulo ?? 'PichangaPro',
          text: `Resumen de ${p?.titulo ?? 'la pichanga'}`,
        });
        return;
      } catch {
        // Usuario canceló o no soportado
      }
    }

    this.descargarImagenPng();
  }

  descargarImagenPng(): void {
    const url = this.imagenPreviewUrl();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `pichangapro-${this.partido()?.codigo ?? 'tarjeta'}.png`;
    a.click();
  }

  // --- Eventos de goles y tarjetas por partido ---
  jugadoresDeEquipo(equipo: string): Jugador[] {
    return this.jugadores().filter((j) => j.equipo === equipo);
  }

  eventosDeEquipo(enc: Encuentro, equipo: string): EventoPartido[] {
    return (enc.eventos ?? []).filter((e) => e.equipo === equipo);
  }

  contarGolesEventos(enc: Encuentro, equipo: string): number {
    return (enc.eventos ?? []).filter((e) => e.equipo === equipo && e.tipo === 'gol').length;
  }

  agregarEventoPartido(
    encuentroId: string,
    equipo: string,
    lado: 'A' | 'B',
    tipo: 'gol' | 'amarilla' | 'roja'
  ): void {
    if (!this.esOrganizadorAutorizado()) return;
    const jId = lado === 'A' ? this.eventoJugadorIdA() : this.eventoJugadorIdB();
    const nombreRapido = (lado === 'A' ? this.eventoNombreRapidoA() : this.eventoNombreRapidoB()).trim();
    const jugador = jId ? this.jugadores().find((j) => j.id === jId) : undefined;
    const jugadorNombre = jugador?.nombre ?? nombreRapido;
    if (!jugadorNombre) return;

    const nuevo: EventoPartido = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      jugadorNombre,
      jugadorId: jugador?.id ?? null,
      equipo,
      tipo,
    };

    const cfg = this.torneoConfig();
    const encuentros = cfg.encuentros.map((e) =>
      e.id === encuentroId ? { ...e, eventos: [...(e.eventos ?? []), nuevo] } : e
    );

    if (lado === 'A') {
      this.eventoNombreRapidoA.set('');
    } else {
      this.eventoNombreRapidoB.set('');
    }

    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
  }

  eliminarEventoPartido(encuentroId: string, eventoId: string): void {
    if (!this.esOrganizadorAutorizado()) return;
    const cfg = this.torneoConfig();
    const encuentros = cfg.encuentros.map((e) =>
      e.id === encuentroId
        ? { ...e, eventos: (e.eventos ?? []).filter((ev) => ev.id !== eventoId) }
        : e
    );
    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
  }

  sincronizarMarcadorConGoles(encuentroId: string): void {
    if (!this.esOrganizadorAutorizado()) return;
    const cfg = this.torneoConfig();
    const encuentros = cfg.encuentros.map((e) => {
      if (e.id !== encuentroId) return e;
      const golesA = this.contarGolesEventos(e, e.equipoA);
      const golesB = this.contarGolesEventos(e, e.equipoB);
      const ganador = golesA > golesB ? e.equipoA : golesB > golesA ? e.equipoB : 'EMPATE';
      return { ...e, golesA, golesB, ganador };
    });
    const canchas = Math.max(1, cfg.cantidadCanchas ?? 1);
    const encuentrosConCancha = encuentros.map((e, i) => ({
      ...e,
      cancha: e.cancha ?? `Cancha ${(i % canchas) + 1}`,
    }));

    void this.guardarTorneoConfig({ ...cfg, encuentros: encuentrosConCancha });
  }

  // --- Control de Cuotas y Cancha ---
  actualizarFinanzas(parcial: Partial<FinanzasConfig>): void {
    if (!this.esOrganizadorAutorizado()) return;
    const cfg = this.torneoConfig();
    const finanzas: FinanzasConfig = { ...this.finanzasConfig(), ...parcial };
    void this.guardarTorneoConfig({ ...cfg, finanzas });
  }

  registrarPagoEquipo(equipo: string, montoPagado: number): void {
    if (!this.esOrganizadorAutorizado()) return;
    const fin = this.finanzasConfig();
    const actual: PagoEquipo = fin.pagosEquipos[equipo] ?? { montoPagado: 0, metodo: 'Yape' };
    const pagosEquipos = {
      ...fin.pagosEquipos,
      [equipo]: { ...actual, montoPagado: Math.max(0, montoPagado) },
    };
    this.actualizarFinanzas({ pagosEquipos });
  }

  actualizarMetodoPago(equipo: string, metodo: string): void {
    if (!this.esOrganizadorAutorizado()) return;
    const fin = this.finanzasConfig();
    const actual: PagoEquipo = fin.pagosEquipos[equipo] ?? { montoPagado: 0, metodo: 'Yape' };
    const pagosEquipos = {
      ...fin.pagosEquipos,
      [equipo]: { ...actual, metodo },
    };
    this.actualizarFinanzas({ pagosEquipos });
  }

  saldoPendienteEquipo(equipo: string): number {
    const fin = this.finanzasConfig();
    const pagado = Number(fin.pagosEquipos[equipo]?.montoPagado ?? 0);
    return Math.max(0, fin.inscripcionPorEquipo - pagado);
  }

  estadoPagoEquipo(equipo: string): 'Pagado' | 'Parcial' | 'Pendiente' {
    const fin = this.finanzasConfig();
    if (fin.inscripcionPorEquipo <= 0) {
      const miembros = this.jugadoresDeEquipo(equipo);
      if (miembros.length > 0 && miembros.every((j) => j.pagado)) return 'Pagado';
      if (miembros.some((j) => j.pagado)) return 'Parcial';
      return 'Pendiente';
    }
    const pagado = Number(fin.pagosEquipos[equipo]?.montoPagado ?? 0);
    if (pagado >= fin.inscripcionPorEquipo) return 'Pagado';
    if (pagado > 0) return 'Parcial';
    return 'Pendiente';
  }

  actualizarMarcaPropia(marca: string): void {
    if (!this.esOrganizadorAutorizado() || !this.esPro()) return;
    void this.guardarTorneoConfig({ ...this.torneoConfig(), marcaPropia: marca });
  }

  exportarPagosCsv(): void {
    if (!this.esPro()) return;
    const fin = this.finanzasConfig();
    const filas = [
      ['Equipo', 'Cuota (S/)', 'Pagado (S/)', 'Saldo (S/)', 'Estado', 'Metodo'].join(','),
      ...this.equiposFormados().map((eq) => {
        const pagado = Number(fin.pagosEquipos[eq.codigo]?.montoPagado ?? 0);
        const saldo = this.saldoPendienteEquipo(eq.codigo);
        const estado = this.estadoPagoEquipo(eq.codigo);
        const metodo = fin.pagosEquipos[eq.codigo]?.metodo ?? 'Yape';
        return [`Equipo ${eq.codigo}`, fin.inscripcionPorEquipo, pagado, saldo, estado, metodo].join(',');
      }),
    ];
    const blob = new Blob([filas.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pagos-${this.partido()?.codigo ?? 'torneo'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
