import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';

import { AuthService } from './auth.service';

export const adminOnlyGuard: CanActivateFn = () => {
	const authService = inject(AuthService);
	const router = inject(Router);

	return authService.checkAdminAccess().pipe(
		map((isAdmin) => (isAdmin ? true : router.createUrlTree(['/login']))),
		catchError(() => of(router.createUrlTree(['/login']))),
	);
};

export const guestOnlyGuard: CanActivateFn = () => {
	const authService = inject(AuthService);
	const router = inject(Router);

	return authService.checkAdminAccess().pipe(
		map((isAdmin) => (isAdmin ? router.createUrlTree(['/dashboard']) : true)),
		catchError(() => of(true)),
	);
};