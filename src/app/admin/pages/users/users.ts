import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { AdminApiService, AdminUser } from '../../admin-api.service';

type UserStatus = 'Actif' | 'Inactif';

interface UserRecord {
  id: number;
  name: string;
  username: string;
  email: string;
  phone: string;
  role: string;
  status: UserStatus;
}

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './users.html',
  styleUrl: './users.scss',
})
export class Users implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  protected users: UserRecord[] = [];
  protected loading = false;
  protected inviteLoading = false;
  protected actionUserId: number | null = null;
  protected errorMessage = '';

  protected searchTerm = '';
  protected statusFilter: UserStatus | 'Tous' = 'Tous';
  protected roleFilter = 'Tous';
  protected readonly pageSize = 6;
  protected currentPage = 1;
  protected sortField: keyof UserRecord = 'name';
  protected sortDir: 'asc' | 'desc' = 'asc';

  constructor(private readonly adminApiService: AdminApiService) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    void this.loadUsers();
  }

  protected get roleOptions(): string[] {
    return Array.from(new Set(this.users.map((user) => user.role))).sort();
  }

  protected get availableRoles(): string[] {
    return this.roleOptions;
  }

  protected get filteredUsers(): UserRecord[] {
    const term = this.searchTerm.trim().toLowerCase();
    const filtered = this.users.filter((user) => {
      const matchesTerm =
        !term ||
        user.name.toLowerCase().includes(term) ||
        user.username.toLowerCase().includes(term) ||
        user.email.toLowerCase().includes(term);
      const matchesStatus = this.statusFilter === 'Tous' || user.status === this.statusFilter;
      const matchesRole = this.roleFilter === 'Tous' || user.role === this.roleFilter;
      return matchesTerm && matchesStatus && matchesRole;
    });
    return [...filtered].sort((a, b) => {
      const av = String(a[this.sortField] ?? '').toLowerCase();
      const bv = String(b[this.sortField] ?? '').toLowerCase();
      return this.sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av);
    });
  }

  protected sortBy(field: keyof UserRecord): void {
    if (this.sortField === field) { this.sortDir = this.sortDir === 'asc' ? 'desc' : 'asc'; }
    else { this.sortField = field; this.sortDir = 'asc'; }
  }

  protected exportCsv(): void {
    const headers = ['ID', 'Nom', 'Identifiant', 'Email', 'Téléphone', 'Rôle', 'Statut'];
    const rows = this.filteredUsers.map(u => [u.id, u.name, u.username, u.email, u.phone, u.role, u.status]);
    const csv = [headers, ...rows].map(r => r.map(v => `"${v}"`).join(',')).join('\n');
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `utilisateurs-${new Date().toISOString().slice(0,10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }

  protected get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredUsers.length / this.pageSize));
  }

  protected get pagedUsers(): UserRecord[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredUsers.slice(start, start + this.pageSize);
  }

  protected onFiltersChange(): void {
    this.currentPage = 1;
  }

  protected async loadUsers(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const backendUsers = await firstValueFrom(this.adminApiService.getUsers());
      this.users = backendUsers.map((user) => this.mapUser(user));
      this.currentPage = 1;
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Impossible de charger les utilisateurs.';
      this.errorMessage = message;
      void Swal.fire({
        icon: 'error',
          title: 'Utilisateurs indisponibles',
        text: message,
        confirmButtonText: 'OK',
      });
    } finally {
      this.loading = false;
      this.changeDetectorRef.detectChanges();
    }
  }

  protected async openInviteDialog(): Promise<void> {
		if (!isPlatformBrowser(this.platformId)) {
			return;
		}

	    const result = await Swal.fire({
	      title: 'Inviter un utilisateur',
      html: `
        <input id="invite-username" class="swal2-input" placeholder="Identifiant">
        <input id="invite-fullname" class="swal2-input" placeholder="Nom complet">
        <input id="invite-email" class="swal2-input" type="email" placeholder="E-mail">
        <input id="invite-phone" class="swal2-input" placeholder="Téléphone">
        <select id="invite-role" class="swal2-select" style="width: 100%; margin: 8px 0; padding: 10px; border: 1px solid #dbeafe; border-radius: 12px; background: #fff;">
          <option value="ROLE_USER">Utilisateur</option>
          <option value="ROLE_ADMIN">Administrateur</option>
        </select>
        <input id="invite-password" class="swal2-input" type="password" placeholder="Mot de passe temporaire">
      `,
      showCancelButton: true,
      confirmButtonText: 'Inviter',
      cancelButtonText: 'Annuler',
      focusConfirm: false,
      preConfirm: () => {
        const popup = Swal.getPopup();

        if (!popup) {
          return null;
        }

        const username = (popup.querySelector('#invite-username') as HTMLInputElement | null)?.value.trim();
        const fullName = (popup.querySelector('#invite-fullname') as HTMLInputElement | null)?.value.trim();
        const email = (popup.querySelector('#invite-email') as HTMLInputElement | null)?.value.trim();
        const phone = (popup.querySelector('#invite-phone') as HTMLInputElement | null)?.value.trim();
        const role = (popup.querySelector('#invite-role') as HTMLSelectElement | null)?.value.trim();
        const password = (popup.querySelector('#invite-password') as HTMLInputElement | null)?.value.trim();

          if (!username || !email || !password) {
            Swal.showValidationMessage("L'identifiant, l'e-mail et le mot de passe sont obligatoires.");
          return null;
        }

        return { username, fullName, email, phone, password, role };
      },
    });

    if (!result.isConfirmed || !result.value) {
      return;
    }

    this.inviteLoading = true;

    try {
      await firstValueFrom(this.adminApiService.inviteUser(result.value));
      await this.loadUsers();
      void Swal.fire({
        icon: 'success',
          title: 'Utilisateur invité',
          text: 'Le nouvel utilisateur a été créé avec succès.',
        confirmButtonText: 'OK',
      });
    } catch (error) {
        const message = error instanceof Error ? error.message : "L'invitation a échoué.";
      void Swal.fire({
        icon: 'error',
          title: "Échec de l'invitation",
        text: message,
        confirmButtonText: 'OK',
      });
    } finally {
      this.inviteLoading = false;
      this.changeDetectorRef.detectChanges();
    }
  }

  protected async toggleStatus(user: UserRecord): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const result = await Swal.fire({
      icon: 'question',
        title: `${user.status === 'Actif' ? 'Désactiver' : 'Activer'} l'accès de l'utilisateur ?`,
      text: `${user.name} (${user.email})`,
      showCancelButton: true,
        confirmButtonText: 'Confirmer',
        cancelButtonText: 'Annuler',
    });

    if (!result.isConfirmed) {
      return;
    }

    this.actionUserId = user.id;

    try {
        await firstValueFrom(this.adminApiService.updateUserStatus(user.id, user.status !== 'Actif'));
      await this.loadUsers();
      void Swal.fire({
        icon: 'success',
          title: 'Accès mis à jour',
          text: "Le statut de l'utilisateur a été mis à jour.",
        confirmButtonText: 'OK',
      });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'La mise à jour a échoué.';
      void Swal.fire({
        icon: 'error',
          title: 'Échec de la mise à jour',
        text: message,
        confirmButtonText: 'OK',
      });
    } finally {
      this.actionUserId = null;
      this.changeDetectorRef.detectChanges();
    }
  }

  protected viewUser(user: UserRecord): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    void Swal.fire({
      title: user.name,
      html: `
        <div style="text-align:left; line-height:1.8">
            <div><strong>Identifiant :</strong> ${user.username}</div>
            <div><strong>E-mail :</strong> ${user.email}</div>
            <div><strong>Téléphone :</strong> ${user.phone || '—'}</div>
            <div><strong>Rôle :</strong> ${user.role}</div>
            <div><strong>Statut :</strong> ${user.status}</div>
        </div>
      `,
        confirmButtonText: 'Fermer',
    });
  }

  protected goToPage(page: number): void {
    this.currentPage = Math.min(Math.max(page, 1), this.totalPages);
  }

  protected trackById(_: number, user: UserRecord): number {
    return user.id;
  }

  private mapUser(user: AdminUser): UserRecord {
    return {
      id: user.id,
      name: user.fullName?.trim() || user.username,
      username: user.username,
      email: user.email?.trim() || '—',
      phone: user.phone?.trim() || '—',
      role: this.normalizeRole(user.roles?.[0]?.name),
        status: user.enabled ? 'Actif' : 'Inactif',
    };
  }

  private normalizeRole(roleName?: string): string {
    if (!roleName) {
        return 'Utilisateur';
    }

      const normalizedRole = roleName
      .replace(/^ROLE_/, '')
      .toLowerCase()
      .split('_')
      .map((segment) => segment.charAt(0).toUpperCase() + segment.slice(1))
      .join(' ');

      if (normalizedRole === 'Admin') {
        return 'Administrateur';
      }

      if (normalizedRole === 'User') {
        return 'Utilisateur';
      }

      return normalizedRole;
  }
}
