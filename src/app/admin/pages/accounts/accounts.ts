import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { AdminApiService, AdminUser } from '../../admin-api.service';

type AccountStatus = 'Actif' | 'Bloqué';

interface AccountRecord {
  id: number;
  name: string;
  email: string;
  status: AccountStatus;
  createdAt: string;
}

@Component({
  selector: 'app-accounts',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './accounts.html',
  styleUrl: './accounts.scss',
})
export class Accounts implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly adminApiService = inject(AdminApiService);

  protected accounts: AccountRecord[] = [];
  protected loading = false;
  protected errorMessage = '';

  protected searchTerm = '';
  protected statusFilter: AccountStatus | 'Tous' = 'Tous';
  protected readonly pageSize = 6;
  protected currentPage = 1;

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    void this.loadAccounts();
  }

  protected get filteredAccounts(): AccountRecord[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.accounts.filter((account) => {
      const matchesTerm =
        !term ||
        account.name.toLowerCase().includes(term) ||
        account.email.toLowerCase().includes(term);
        const matchesStatus = this.statusFilter === 'Tous' || account.status === this.statusFilter;

      return matchesTerm && matchesStatus;
    });
  }

  protected get totalPages(): number {
    return Math.max(1, Math.ceil(this.filteredAccounts.length / this.pageSize));
  }

  protected get pagedAccounts(): AccountRecord[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filteredAccounts.slice(start, start + this.pageSize);
  }

  protected onFiltersChange(): void {
    this.currentPage = 1;
  }

  protected goToPage(page: number): void {
    this.currentPage = Math.min(Math.max(page, 1), this.totalPages);
  }

  protected async toggleStatus(account: AccountRecord): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const enable = account.status !== 'Actif';

    try {
      await firstValueFrom(this.adminApiService.updateUserStatus(account.id, enable));
      account.status = enable ? 'Actif' : 'Bloqué';
    } catch (error) {
      const message = error instanceof Error ? error.message : 'La mise a jour a echoue.';
      void Swal.fire({
        icon: 'error',
        title: 'Echec de mise a jour',
        text: message,
        confirmButtonText: 'OK',
      });
    } finally {
      this.changeDetectorRef.detectChanges();
    }
  }

  protected trackById(_: number, account: AccountRecord): number {
    return account.id;
  }

  private async loadAccounts(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const backendUsers = await firstValueFrom(this.adminApiService.getUsers());
      this.accounts = backendUsers.map((user) => this.mapAccount(user));
      this.currentPage = 1;
    } catch (error) {
      this.errorMessage = error instanceof Error ? error.message : 'Impossible de charger les comptes.';
      this.accounts = [];
    } finally {
      this.loading = false;
      this.changeDetectorRef.detectChanges();
    }
  }

  private mapAccount(user: AdminUser): AccountRecord {
    return {
      id: user.id,
      name: user.fullName?.trim() || user.username,
      email: user.email?.trim() || '-',
      status: user.enabled ? 'Actif' : 'Bloqué',
      createdAt: '-'
    };
  }
}
