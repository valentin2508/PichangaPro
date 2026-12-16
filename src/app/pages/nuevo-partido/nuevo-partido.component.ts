import { Component, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Partido, PartidoReciente, SupabaseService } from '../../services/supabase.service';

@Component({
  selector: 'app-nuevo-partido',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <main class="mx-auto flex min-h-dvh w-full max-w-md flex-col px-4 py-6">
      <header class="mb-6 text-center">
        <div
          class="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/15 text-2xl ring-1 ring-emerald-500/30"
        >
          ⚽
        </div>
        <h1 class="text-2xl font-bold tracking-tight text-white">PichangaPro</h1>
        <p class="mt-1 text-sm text-slate-400">Arma tu pichanga en 30 segundos</p>
        <a
          routerLink="/historial-equipos"
          class="mt-2 inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1 text-xs font-medium text-emerald-400 hover:border-emerald-500/40"
        >
          📊 Historial Global de Equipos
        </a>
      </header>

      <section class="rounded-2xl border border-slate-800 bg-slate-900/90 p-5 shadow-xl">
        <h2 class="mb-4 text-lg font-semibold text-white">Nuevo Partido</h2>

        @if (errorMsg()) {
          <div
            class="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300"
          >
            {{ errorMsg() }}
          </div>
        }

        <form (ngSubmit)="crearPartido()" class="space-y-4">
          <div>
            <label for="titulo" class="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Título del partido
            </label>
            <input
              id="titulo"
              name="titulo"
              type="text"
              required
              [ngModel]="titulo()"
              (ngModelChange)="titulo.set($event)"
              placeholder="Ej. Pichanga de los Jueves"
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label for="cancha" class="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Cancha / Lugar
            </label>
            <input
              id="cancha"
              name="cancha"
              type="text"
              required
              [ngModel]="cancha()"
              (ngModelChange)="cancha.set($event)"
              placeholder="Ej. Complejo El Golazo - Cancha 2"
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div>
            <label for="fecha_hora" class="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              Fecha y hora
            </label>
            <input
              id="fecha_hora"
              name="fecha_hora"
              type="datetime-local"
              required
              [ngModel]="fechaHora()"
              (ngModelChange)="fechaHora.set($event)"
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div class="grid grid-cols-2 gap-3">
            <div>
              <label for="cupo" class="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Formato base (2 equipos)
              </label>
              <input
                id="cupo"
                name="cupo"
                type="number"
                min="2"
                max="30"
                required
                [ngModel]="cupoMaximo()"
                (ngModelChange)="cupoMaximo.set(+$event)"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
              <p class="mt-1 text-[11px] leading-tight text-slate-500">
                Ej. 12 = 6 vs 6 (equipos de 6). Si se anotan más, se arman Equipo C, D...
              </p>
            </div>

            <div>
              <label for="costo" class="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
                Costo total (S/)
              </label>
              <input
                id="costo"
                name="costo"
                type="number"
                min="0"
                step="0.5"
                required
                [ngModel]="costoTotal()"
                (ngModelChange)="costoTotal.set(+$event)"
                placeholder="180"
                class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div>
            <label for="pin" class="mb-1.5 block text-xs font-medium uppercase tracking-wider text-slate-400">
              PIN de administrador (4 dígitos)
            </label>
            <input
              id="pin"
              name="pin"
              type="password"
              inputmode="numeric"
              maxlength="4"
              pattern="[0-9]{4}"
              required
              [ngModel]="pinAdmin()"
              (ngModelChange)="pinAdmin.set($event)"
              placeholder="Ej. 1234"
              class="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm tracking-widest text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
            <p class="mt-1 text-xs text-slate-500">Se usará para marcar pagos en la pestaña Caja.</p>
          </div>

          <button
            type="submit"
            [disabled]="cargando()"
            class="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            @if (cargando()) {
              <span class="h-4 w-4 animate-spin rounded-full border-2 border-slate-950 border-t-transparent"></span>
              Creando partido...
            } @else {
              Crear partido y generar enlace
            }
          </button>
        </form>
      </section>

      @if (partidosDisponibles().length > 0) {
        <section class="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h3 class="mb-3 text-xs font-semibold uppercase tracking-wider text-emerald-400">
            ⚽ Partidos disponibles
          </h3>
          <div class="space-y-2">
            @for (item of partidosDisponibles(); track item.id) {
              <a
                [routerLink]="['/p', item.codigo]"
                class="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 transition hover:border-emerald-500/40 hover:bg-slate-900"
              >
                <div class="min-w-0 pr-3">
                  <p class="truncate text-sm font-medium text-white">{{ item.titulo }}</p>
                  <p class="truncate text-xs text-slate-400">{{ item.cancha }}</p>
                </div>
                <span
                  class="shrink-0 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold tracking-wider text-emerald-400"
                >
                  {{ item.codigo }}
                </span>
              </a>
            }
          </div>
        </section>
      }

      @if (ultimosPartidos().length > 0) {
        <section class="mt-6 rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
          <h3 class="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
            Tus últimos partidos
          </h3>
          <div class="space-y-2">
            @for (item of ultimosPartidos(); track item.codigo) {
              <a
                [routerLink]="['/p', item.codigo]"
                class="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3.5 py-2.5 transition hover:border-emerald-500/40 hover:bg-slate-900"
              >
                <div class="min-w-0 pr-3">
                  <p class="truncate text-sm font-medium text-white">{{ item.titulo }}</p>
                  <p class="truncate text-xs text-slate-400">{{ item.cancha }}</p>
                </div>
                <span
                  class="shrink-0 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-xs font-semibold tracking-wider text-emerald-400"
                >
                  {{ item.codigo }}
                </span>
              </a>
            }
          </div>
        </section>
      }
    </main>
  `,
})
export class NuevoPartidoComponent implements OnInit {
  private readonly supabase = inject(SupabaseService);
  private readonly router = inject(Router);

  readonly titulo = signal('');
  readonly cancha = signal('');
  readonly fechaHora = signal('');
  readonly cupoMaximo = signal(12);
  readonly costoTotal = signal(180);
  readonly pinAdmin = signal('');

  readonly cargando = signal(false);
  readonly errorMsg = signal<string | null>(null);
  readonly ultimosPartidos = signal<PartidoReciente[]>(
    this.supabase.obtenerPartidosRecientes()
  );
  readonly partidosDisponibles = signal<Partido[]>([]);

  async ngOnInit(): Promise<void> {
    try {
      const todos = await this.supabase.listarPartidos();
      this.partidosDisponibles.set(todos.slice(0, 10));
    } catch {
      // Silencioso si no hay conexión
    }
  }

  async crearPartido(): Promise<void> {
    this.errorMsg.set(null);

    if (!this.titulo().trim() || !this.cancha().trim() || !this.fechaHora()) {
      this.errorMsg.set('Completa el título, la cancha y la fecha/hora.');
      return;
    }

    if (!/^\d{4}$/.test(this.pinAdmin().trim())) {
      this.errorMsg.set('El PIN de administrador debe tener exactamente 4 dígitos.');
      return;
    }

    this.cargando.set(true);
    try {
      const partido = await this.supabase.crearPartido({
        titulo: this.titulo(),
        cancha: this.cancha(),
        fecha_hora: new Date(this.fechaHora()).toISOString(),
        cupo_maximo: this.cupoMaximo(),
        costo_total: this.costoTotal(),
        pin_admin: this.pinAdmin(),
      });

      this.supabase.guardarPartidoReciente({
        codigo: partido.codigo,
        titulo: partido.titulo,
        cancha: partido.cancha,
        fecha_hora: partido.fecha_hora,
      });

      await this.router.navigate(['/p', partido.codigo]);
    } catch (err) {
      const mensaje = err instanceof Error ? err.message : 'No se pudo crear el partido.';
      this.errorMsg.set(mensaje);
    } finally {
      this.cargando.set(false);
    }
  }
}
