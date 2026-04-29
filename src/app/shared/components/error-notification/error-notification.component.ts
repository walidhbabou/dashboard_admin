import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ErrorService, ErrorNotification } from '../../../core/services/error.service';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
  selector: 'app-error-notification',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="notification-container">
      <div *ngFor="let notification of notifications"
           [@slideIn]
           [class]="'alert alert-' + notification.type"
           role="alert">
        <div class="alert-content">
          <span class="alert-icon">
            {{ getIcon(notification.type) }}
          </span>
          <span class="alert-message">{{ notification.message }}</span>
          <button type="button" class="alert-close" (click)="removeNotification(notification.id)">
            ×
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .notification-container {
      position: fixed;
      top: 20px;
      right: 20px;
      z-index: 9999;
      max-width: 400px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .alert {
      padding: 12px 16px;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      animation: slideIn 0.3s ease-out;
      margin: 0;
    }

    @keyframes slideIn {
      from {
        transform: translateX(400px);
        opacity: 0;
      }
      to {
        transform: translateX(0);
        opacity: 1;
      }
    }

    .alert-content {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .alert-icon {
      font-size: 1.2rem;
      flex-shrink: 0;
    }

    .alert-message {
      flex: 1;
      word-wrap: break-word;
    }

    .alert-close {
      background: none;
      border: none;
      color: inherit;
      cursor: pointer;
      font-size: 1.5rem;
      padding: 0;
      flex-shrink: 0;
      opacity: 0.7;
      transition: opacity 0.2s;
    }

    .alert-close:hover {
      opacity: 1;
    }

    .alert-error {
      background-color: #f8d7da;
      border: 1px solid #f5c6cb;
      color: #721c24;
    }

    .alert-warning {
      background-color: #fff3cd;
      border: 1px solid #ffeeba;
      color: #856404;
    }

    .alert-info {
      background-color: #d1ecf1;
      border: 1px solid #bee5eb;
      color: #0c5460;
    }

    .alert-success {
      background-color: #d4edda;
      border: 1px solid #c3e6cb;
      color: #155724;
    }
  `]
})
export class ErrorNotificationComponent implements OnInit, OnDestroy {
  private readonly errorService = inject(ErrorService);
  private destroy$ = new Subject<void>();

  notifications: ErrorNotification[] = [];

  ngOnInit(): void {
    this.errorService.error$
      .pipe(takeUntil(this.destroy$))
      .subscribe((notification) => {
        if (notification) {
          this.notifications.push(notification);
          // Auto-remove after 5 seconds
          setTimeout(() => this.removeNotification(notification.id), 5000);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  removeNotification(id: string): void {
    this.notifications = this.notifications.filter(n => n.id !== id);
  }

  getIcon(type: string): string {
    switch (type) {
      case 'error': return '❌';
      case 'warning': return '⚠️';
      case 'info': return 'ℹ️';
      case 'success': return '✅';
      default: return '';
    }
  }
}
