import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-privacidad',
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 py-8 text-slate-300">
      <header class="mb-6 flex items-center justify-between">
        <h1 class="text-xl font-bold text-white">Política de Privacidad — PichangaPro</h1>
        <a
          routerLink="/nuevo"
          class="rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white hover:bg-slate-800"
        >
          ← Inicio
        </a>
      </header>

      <section class="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-5 text-sm leading-relaxed">
        <p>
          <strong>PichangaPro</strong> es una aplicación gratuita para organizar partidos y torneos
          de fútbol amateur. No solicitamos correo electrónico, contraseña, teléfono ni datos bancarios.
        </p>

        <h2 class="text-base font-semibold text-white">1. Datos que recopilamos</h2>
        <p>
          Únicamente almacenamos en nuestra base de datos (Supabase) la información que ingresas
          voluntariamente para organizar un partido: título, cancha, fecha/hora, nombres o apodos de
          los jugadores inscritos, nivel de juego, equipos, marcadores, tarjetas y estado de pago.
        </p>

        <h2 class="text-base font-semibold text-white">2. Uso y almacenamiento local</h2>
        <p>
          Utilizamos <code>localStorage</code> en tu dispositivo exclusivamente para recordar tus
          últimos partidos visitados, el cronómetro en curso y los cambios pendientes sin conexión.
        </p>

        <h2 class="text-base font-semibold text-white">3. Eliminación de datos</h2>
        <p>
          Los organizadores pueden eliminar jugadores inscritos en cualquier momento desde la vista
          del partido. No vendemos ni compartimos datos con terceros con fines publicitarios.
        </p>
      </section>
    </main>
  `,
})
export class PrivacidadComponent {}
