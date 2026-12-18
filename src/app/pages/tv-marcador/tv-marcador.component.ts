import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { RealtimeChannel } from '@supabase/supabase-js';
import { Encuentro, Partido, SupabaseService } from '../../services/supabase.service';

@Component({
  selector: 'app-tv-marcador',
  standalone: true,
  imports: [CommonModule, RouterLink],
  template: `
    <main class="flex min-h-dvh flex-col bg-slate-950 px-6 py-6 text-white">
      @if (cargando()) {
        <div class="flex flex-1 items-center justify-center text-slate-400">Cargando Modo TV...</div>
      } @else if (partido(); as p) {
        <header class="mb-6 flex items-center justify-between border-b border-slate-800 pb-4">
          <div>
            <span class="rounded-lg bg-amber-400/20 px-2.5 py-1 text-xs font-bold text-amber-300">
              📺 MODO TV EN VIVO
            </span>
            <h1 class="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{{ p.titulo }}</h1>
            <p class="text-sm text-slate-400">📍 {{ p.cancha }}</p>
          </div>
          <a
            [routerLink]="['/p', p.codigo]"
            class="rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            ← Volver
          </a>
        </header>

        @if (encuentroActivo(); as enc) {
          <section class="mb-6 rounded-3xl border border-emerald-500/30 bg-slate-900/90 p-6 text-center shadow-2xl">
            <p class="mb-3 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              {{ enc.etapa ?? (enc.grupo ? 'Grupo ' + enc.grupo : 'Partido en curso') }}
              @if (enc.cancha) {
                • 🏟️ {{ enc.cancha }}
              }
            </p>
            <div class="grid grid-cols-3 items-center gap-4">
              <div>
                <p class="text-2xl font-extrabold sm:text-4xl">Eq. {{ enc.equipoA }}</p>
              </div>
              <div class="rounded-2xl bg-slate-950 py-4 font-mono text-4xl font-black text-emerald-400 sm:text-6xl">
                {{ enc.golesA ?? 0 }} - {{ enc.golesB ?? 0 }}
              </div>
              <div>
                <p class="text-2xl font-extrabold sm:text-4xl">Eq. {{ enc.equipoB }}</p>
              </div>
            </div>
          </section>
        }

        @if (tabla().length > 0) {
          <section class="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
            <h2 class="mb-3 text-sm font-bold uppercase tracking-wider text-emerald-400">
              🏆 Tabla de Posiciones
            </h2>
            <table class="w-full text-left text-sm">
              <thead>
                <tr class="border-b border-slate-800 text-slate-400">
                  <th class="py-2">#</th>
                  <th class="py-2">Equipo</th>
                  <th class="py-2 text-center">PJ</th>
                  <th class="py-2 text-center">PG</th>
                  <th class="py-2 text-center">DG</th>
                  <th class="py-2 text-right text-emerald-300">PTS</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/70">
                @for (f of tabla(); track f.equipo; let i = $index) {
                  <tr>
                    <td class="py-2.5 text-slate-400">{{ i + 1 }}</td>
                    <td class="py-2.5 font-bold">Eq. {{ f.equipo }}</td>
                    <td class="py-2.5 text-center">{{ f.pj }}</td>
                    <td class="py-2.5 text-center">{{ f.pg }}</td>
                    <td class="py-2.5 text-center">{{ f.dg }}</td>
                    <td class="py-2.5 text-right font-extrabold text-emerald-400">{{ f.pts }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        }
      }
    </main>
  `,
})
export class TvMarcadorComponent implements OnInit, OnDestroy {
  private readonly route = inject(ActivatedRoute);
  private readonly supabase = inject(SupabaseService);
  private canal: RealtimeChannel | null = null;

  readonly cargando = signal(true);
  readonly partido = signal<Partido | null>(null);

  readonly encuentroActivo = computed<Encuentro | null>(() => {
    const lista = this.partido()?.torneo_config?.encuentros ?? [];
    return lista.find((e) => !e.ganador && e.equipoB !== 'BYE') ?? lista[lista.length - 1] ?? null;
  });

  readonly tabla = computed(() => {
    const lista = this.partido()?.torneo_config?.encuentros ?? [];
    const stats = new Map<string, { equipo: string; pj: number; pg: number; dg: number; pts: number }>();
    const ensure = (eq: string) => {
      if (!stats.has(eq)) stats.set(eq, { equipo: eq, pj: 0, pg: 0, dg: 0, pts: 0 });
      return stats.get(eq)!;
    };
    for (const enc of lista) {
      if (enc.equipoA === 'BYE' || enc.equipoB === 'BYE' || !enc.ganador) continue;
      const a = ensure(enc.equipoA);
      const b = ensure(enc.equipoB);
      const gA = Number(enc.golesA ?? 0);
      const gB = Number(enc.golesB ?? 0);
      a.pj++;
      b.pj++;
      a.dg += gA - gB;
      b.dg += gB - gA;
      if (enc.ganador === enc.equipoA) {
        a.pg++;
        a.pts += 3;
      } else if (enc.ganador === enc.equipoB) {
        b.pg++;
        b.pts += 3;
      }
    }
    return Array.from(stats.values()).sort((x, y) => y.pts - x.pts || y.dg - x.dg);
  });

  async ngOnInit(): Promise<void> {
    const codigo = this.route.snapshot.paramMap.get('codigo') ?? '';
    if (codigo) {
      const p = await this.supabase.obtenerPartidoPorCodigo(codigo);
      this.partido.set(p);
      if (p) {
        this.canal = this.supabase.suscribirPartido(p.id, async () => {
          const act = await this.supabase.obtenerPartidoPorCodigo(p.codigo);
          if (act) this.partido.set(act);
        });
      }
    }
    this.cargando.set(false);
  }

  ngOnDestroy(): void {
    if (this.canal) void this.supabase.desuscribirCanal(this.canal);
  }
}
