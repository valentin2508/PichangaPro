import { Routes } from '@angular/router';
import { NuevoPartidoComponent } from './pages/nuevo-partido/nuevo-partido.component';
import { PartidoDetalleComponent } from './pages/partido-detalle/partido-detalle.component';

export const routes: Routes = [
  { path: '', redirectTo: 'nuevo', pathMatch: 'full' },
  { path: 'nuevo', component: NuevoPartidoComponent },
  { path: 'p/:codigo', component: PartidoDetalleComponent },
];
