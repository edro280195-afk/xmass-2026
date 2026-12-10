import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.initialized()) {
    await auth.restoreSession();
  }
  if (auth.isAuthenticated()) {
    return true;
  }
  if (!auth.hasSeenLocalOnboarding()) {
    return router.createUrlTree(['/bienvenida']);
  }
  return router.createUrlTree(['/login']);
};

export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  if (!auth.initialized()) {
    await auth.restoreSession();
  }
  if (auth.isAdmin()) {
    return true;
  }
  return router.createUrlTree(['/']);
};
