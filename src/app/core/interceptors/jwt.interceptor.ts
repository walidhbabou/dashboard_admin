import { Injectable, inject } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError, BehaviorSubject } from 'rxjs';
import { catchError, filter, take, switchMap } from 'rxjs/operators';
import { AuthService } from '../../auth/auth.service';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  private readonly authService = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);
  private isRefreshing = false;
  private refreshTokenSubject: BehaviorSubject<string | null> = new BehaviorSubject<string | null>(null);

  intercept(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (isPlatformBrowser(this.platformId)) {
      // Add JWT token to requests
      const session = this.getSessionFromStorage();
      if (session && session.accessToken) {
        request = request.clone({
          setHeaders: {
            Authorization: `Bearer ${session.accessToken}`
          }
        });
      }
    }

    return next.handle(request).pipe(
      catchError(error => {
        if (error instanceof HttpErrorResponse) {
          switch (error.status) {
            case 401:
              return this.handleUnauthorized(request, next);
            case 403:
              return throwError(() => new Error('Accès refusé'));
            case 404:
              return throwError(() => new Error('Ressource non trouvée'));
            case 500:
              return throwError(() => new Error('Erreur serveur'));
            default:
              return throwError(() => error);
          }
        }
        return throwError(() => error);
      })
    );
  }

  private handleUnauthorized(request: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    if (!this.isRefreshing) {
      this.isRefreshing = true;
      this.refreshTokenSubject.next(null);

      const session = this.getSessionFromStorage();
      if (session && session.refreshToken) {
        // TODO: Implement refresh token logic here
        // For now, we'll just logout
        this.authService.logout();
        return throwError(() => new Error('Session expirée'));
      }
    }

    return this.refreshTokenSubject.pipe(
      filter(token => token !== null),
      take(1),
      switchMap(token => {
        const clonedRequest = request.clone({
          setHeaders: {
            Authorization: `Bearer ${token}`
          }
        });
        return next.handle(clonedRequest);
      }),
      catchError(error => {
        this.authService.logout();
        return throwError(() => error);
      })
    );
  }

  private getSessionFromStorage(): any {
    if (isPlatformBrowser(this.platformId)) {
      try {
        const sessionData = localStorage.getItem('guid-admin-session');
        return sessionData ? JSON.parse(sessionData) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  }
}
