import { Injectable, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { BehaviorSubject, Observable } from 'rxjs';

export interface ErrorNotification {
  message: string;
  type: 'error' | 'warning' | 'info' | 'success';
  timestamp: Date;
  id: string;
}

@Injectable({
  providedIn: 'root'
})
export class ErrorService {
  private errorSubject = new BehaviorSubject<ErrorNotification | null>(null);
  public error$ = this.errorSubject.asObservable();

  handleError(error: HttpErrorResponse): string {
    let errorMessage = 'Une erreur est survenue';

    if (error.error instanceof ErrorEvent) {
      // Client-side error
      errorMessage = `Erreur: ${error.error.message}`;
    } else {
      // Server-side error
      switch (error.status) {
        case 0:
          errorMessage = 'Impossible de se connecter au serveur';
          break;
        case 400:
          errorMessage = error.error?.message || 'Requête invalide';
          break;
        case 401:
          errorMessage = 'Session expirée. Veuillez vous reconnecter';
          break;
        case 403:
          errorMessage = 'Vous n\'avez pas la permission pour accéder à cette ressource';
          break;
        case 404:
          errorMessage = 'Ressource non trouvée';
          break;
        case 409:
          errorMessage = error.error?.message || 'Conflit: les données existent déjà';
          break;
        case 500:
          errorMessage = 'Erreur serveur. Veuillez réessayer plus tard';
          break;
        case 503:
          errorMessage = 'Service indisponible. Veuillez réessayer plus tard';
          break;
        default:
          errorMessage = `Erreur ${error.status}: ${error.statusText}`;
      }
    }

    this.notifyError(errorMessage);
    return errorMessage;
  }

  notifyError(message: string, type: 'error' | 'warning' | 'info' | 'success' = 'error'): void {
    const notification: ErrorNotification = {
      message,
      type,
      timestamp: new Date(),
      id: Math.random().toString(36).substr(2, 9)
    };
    this.errorSubject.next(notification);
  }

  clearError(): void {
    this.errorSubject.next(null);
  }
}
