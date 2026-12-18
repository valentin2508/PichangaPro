import { Routes } from '@angular/router';
import { HistorialEquiposComponent } from './pages/historial-equipos/historial-equipos.component';
import { NuevoPartidoComponent } from './pages/nuevo-partido/nuevo-partido.component';
import { PartidoDetalleComponent } from './pages/partido-detalle/partido-detalle.component';
import { PrivacidadComponent } from './pages/privacidad/privacidad.component';
import { TvMarcadorComponent } from './pages/tv-marcador/tv-marcador.component';

export const routes: Routes = [
  { path: '', redirectTo: 'nuevo', pathMatch: 'full' },
  { path: 'nuevo', component: NuevoPartidoComponent },
  { path: 'historial', component: HistorialEquiposComponent },
  { path: 'historial-equipos', redirectTo: 'historial', pathMatch: 'full' },
  { path: 'privacidad', component: PrivacidadComponent },
  { path: 'tv/:codigo', component: TvMarcadorComponent },
  { path: 'p/:codigo', component: PartidoDetalleComponent },
];
