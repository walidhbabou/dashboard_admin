import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { AdminApiService, AdminUser, CreateNotificationRequest } from '../../admin-api.service';

interface NotificationFormModel {
  title: string;
  message: string;
  type: CreateNotificationRequest['type'];
  target: CreateNotificationRequest['target'];
  userId: string;
  scheduledAt: string;
}

@Component({
  selector: 'app-user-notifications',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './user-notifications.html',
  styleUrl: './user-notifications.scss',
})
export class UserNotifications implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);

  protected users: AdminUser[] = [];
  protected usersLoading = false;
  protected submitLoading = false;
  protected errorMessage = '';

  protected form: NotificationFormModel = {
    title: '',
    message: '',
    type: 'INFO',
    target: 'ALL',
    userId: '',
    scheduledAt: '',
  };

  constructor(private readonly adminApiService: AdminApiService) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    void this.loadUsers();
  }

  protected async submitNotification(): Promise<void> {
    if (!this.validateForm()) {
      return;
    }

    this.submitLoading = true;
    this.errorMessage = '';

    try {
      const request = this.buildRequest();
      await firstValueFrom(this.adminApiService.createNotification(request));

      this.form.title = '';
      this.form.message = '';
      this.form.userId = '';
      this.form.scheduledAt = '';

      await Swal.fire({
        icon: 'success',
        title: 'Notification creee',
        text: 'La notification a ete enregistree dans la base de donnees.',
        confirmButtonText: 'OK',
      });
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'La creation de notification a echoue.';
      await Swal.fire({
        icon: 'error',
        title: 'Echec',
        text: this.errorMessage,
        confirmButtonText: 'OK',
      });
    } finally {
      this.submitLoading = false;
      this.changeDetectorRef.detectChanges();
    }
  }

  private async loadUsers(): Promise<void> {
    this.usersLoading = true;
    try {
      this.users = await firstValueFrom(this.adminApiService.getUsers());
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Impossible de charger les utilisateurs.';
    } finally {
      this.usersLoading = false;
      this.changeDetectorRef.detectChanges();
    }
  }

  private validateForm(): boolean {
    if (!this.form.title.trim() || !this.form.message.trim()) {
      this.errorMessage = 'Le titre et le message sont obligatoires.';
      return false;
    }
    if (this.form.target === 'USER' && !this.form.userId) {
      this.errorMessage = 'Selectionnez un utilisateur cible.';
      return false;
    }
    this.errorMessage = '';
    return true;
  }

  private buildRequest(): CreateNotificationRequest {
    return {
      title: this.form.title.trim(),
      message: this.form.message.trim(),
      type: this.form.type,
      target: this.form.target,
      userId: this.form.target === 'USER' ? Number(this.form.userId) : undefined,
      scheduledAt: this.form.scheduledAt || null,
    };
  }
}
