import { Routes } from '@angular/router';
import { HistorialEquiposComponent } from './pages/historial-equipos/historial-equipos.component';
import { NuevoPartidoComponent } from './pages/nuevo-partido/nuevo-partido.component';
import { PartidoDetalleComponent } from './pages/partido-detalle/partido-detalle.component';

export const routes: Routes = [
  { path: '', redirectTo: 'nuevo', pathMatch: 'full' },
  { path: 'nuevo', component: NuevoPartidoComponent },
  { path: 'historial', component: HistorialEquiposComponent },
  { path: 'historial-equipos', redirectTo: 'historial', pathMatch: 'full' },
  { path: 'p/:codigo', component: PartidoDetalleComponent },
];
