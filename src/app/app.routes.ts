import { Routes } from '@angular/router';
import { adminGuard, authGuard } from './core/auth.guard';
import { ShellComponent } from './shared/shell.component';

export const routes: Routes = [
  {
    path: 'bienvenida',
    title: 'Bienvenida · Navidad 2026',
    loadComponent: () =>
      import('./features/onboarding/onboarding.component').then((m) => m.OnboardingComponent),
  },
  {
    path: 'privacidad',
    title: 'Privacidad · Navidad 2026',
    loadComponent: () =>
      import('./features/privacy/privacy.component').then((m) => m.PrivacyComponent),
  },
  {
    path: 'login',
    title: 'Entrar · Navidad 2026',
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
        title: 'Navidad 2026',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'invitacion',
        title: 'Invitar · Navidad 2026',
        loadComponent: () =>
          import('./features/invite/invite.component').then((m) => m.InviteComponent),
      },
      {
        path: 'reunion',
        title: 'La noche · Navidad 2026',
        loadComponent: () =>
          import('./features/reunion/reunion.component').then((m) => m.ReunionComponent),
      },
      {
        path: 'compras',
        title: 'La lista · Navidad 2026',
        loadComponent: () =>
          import('./features/shopping/shopping.component').then((m) => m.ShoppingComponent),
      },
      {
        path: 'actividades',
        title: 'Juegos · Navidad 2026',
        loadComponent: () =>
          import('./features/activities/activities.component').then((m) => m.ActivitiesComponent),
      },
      {
        path: 'gastos',
        title: 'Gastos · Navidad 2026',
        loadComponent: () =>
          import('./features/expenses/expenses.component').then((m) => m.ExpensesComponent),
      },
      {
        path: 'intercambio',
        title: 'Amigo secreto · Navidad 2026',
        loadComponent: () =>
          import('./features/secret-santa/secret-santa.component').then(
            (m) => m.SecretSantaComponent,
          ),
      },
      {
        path: 'playlist',
        title: 'Música · Navidad 2026',
        loadComponent: () =>
          import('./features/playlist/playlist.component').then((m) => m.PlaylistComponent),
      },
      {
        path: 'fotos',
        title: 'Fotos · Navidad 2026',
        loadComponent: () =>
          import('./features/photos/photos.component').then((m) => m.PhotosComponent),
      },
      {
        path: 'admin',
        title: 'Organizador · Navidad 2026',
        canActivate: [adminGuard],
        loadComponent: () =>
          import('./features/admin/admin.component').then((m) => m.AdminComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
