import { Injectable, inject } from '@angular/core';
import {
  HttpRequest,
  HttpHandler,
  HttpEvent,
  HttpInterceptor,
  HttpErrorResponse
} from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../auth/auth.service';
import { isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID } from '@angular/core';

@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  private readonly authService = inject(AuthService);
  private readonly platformId = inject(PLATFORM_ID);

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
        if (error instanceof HttpErrorResponse && error.status === 401) {
          return this.handleUnauthorized(request, next);
        }
        return throwError(() => error);
      })
    );
  }

  private handleUnauthorized(_request: HttpRequest<unknown>, _next: HttpHandler): Observable<HttpEvent<unknown>> {
    this.authService.logout();
    return throwError(() => new Error('Session expirée'));
  }

  private getSessionFromStorage(): any {
    if (isPlatformBrowser(this.platformId)) {
      try {
        const sessionData =
          localStorage.getItem('guid-admin-session') ??
          sessionStorage.getItem('guid-admin-session');
        return sessionData ? JSON.parse(sessionData) : null;
      } catch (e) {
        return null;
      }
    }
    return null;
  }
}
