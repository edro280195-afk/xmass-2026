import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.guard';
import { ShellComponent } from './shared/shell.component';

export const routes: Routes = [
  {
    path: 'bienvenida',
    loadComponent: () =>
      import('./features/onboarding/onboarding.component').then((m) => m.OnboardingComponent),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./features/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'reunion',
        loadComponent: () =>
          import('./features/reunion/reunion.component').then((m) => m.ReunionComponent),
      },
      {
        path: 'compras',
        loadComponent: () =>
          import('./features/shopping/shopping.component').then((m) => m.ShoppingComponent),
      },
      {
        path: 'actividades',
        loadComponent: () =>
          import('./features/activities/activities.component').then((m) => m.ActivitiesComponent),
      },
      {
        path: 'gastos',
        loadComponent: () =>
          import('./features/expenses/expenses.component').then((m) => m.ExpensesComponent),
      },
      {
        path: 'intercambio',
        loadComponent: () =>
          import('./features/secret-santa/secret-santa.component').then(
            (m) => m.SecretSantaComponent,
          ),
      },
      {
        path: 'playlist',
        loadComponent: () =>
          import('./features/playlist/playlist.component').then((m) => m.PlaylistComponent),
      },
      {
        path: 'admin',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/admin.component').then((m) => m.AdminComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
