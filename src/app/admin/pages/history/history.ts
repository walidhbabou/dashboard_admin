import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { AdminApiService, HistoryRecord } from '../../admin-api.service';

@Component({
  selector: 'app-history',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './history.html',
  styleUrl: './history.scss',
})
export class History implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly api = inject(AdminApiService);

  protected records: HistoryRecord[] = [];
  protected loading = false;
  protected errorMessage = '';
  protected deletingId: number | null = null;

  protected searchTerm = '';
  protected actionFilter = '';
  protected readonly pageSize = 15;
  protected currentPage = 1;

  protected get actions(): string[] {
    return [...new Set(this.records.map(r => r.action).filter(Boolean))].sort();
  }

  protected get filtered(): HistoryRecord[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.records.filter(r => {
      const matchTerm = !term ||
        r.userId.toString().includes(term) ||
        r.placeId.toString().includes(term) ||
        r.action.toLowerCase().includes(term);
      const matchAction = !this.actionFilter || r.action === this.actionFilter;
      return matchTerm && matchAction;
    });
  }

  protected get paged(): HistoryRecord[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filtered.slice(start, start + this.pageSize);
  }

  protected get totalPages(): number {
    return Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
  }

  protected get pages(): number[] {
    const total = this.totalPages;
    const cur = this.currentPage;
    const delta = 2;
    const range: number[] = [];
    for (let i = Math.max(1, cur - delta); i <= Math.min(total, cur + delta); i++) range.push(i);
    return range;
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.load();
  }

  protected onFilterChange(): void { this.currentPage = 1; }
  protected goToPage(p: number): void { this.currentPage = Math.min(Math.max(p, 1), this.totalPages); }

  protected async load(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      this.records = await firstValueFrom(this.api.getHistory());
      this.records.sort((a, b) => new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime());
      this.currentPage = 1;
    } catch (e) {
      this.errorMessage = e instanceof Error ? e.message : 'Impossible de charger l\'historique.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  protected async deleteRecord(record: HistoryRecord): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const res = await Swal.fire({
      icon: 'warning',
      title: 'Supprimer cette entrée ?',
      text: `Action: ${record.action} — Utilisateur #${record.userId}`,
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
    });
    if (!res.isConfirmed) return;
    this.deletingId = record.id;
    try {
      await firstValueFrom(this.api.deleteHistory(record.id));
      await this.load();
    } catch (e) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: e instanceof Error ? e.message : 'Suppression échouée.', confirmButtonText: 'OK' });
    } finally {
      this.deletingId = null;
      this.cdr.detectChanges();
    }
  }

  protected formatDate(d: string): string {
    return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  }

  protected actionLabel(action: string): string {
    return action.replace(/_/g, ' ').toLowerCase()
      .split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
  }

  protected actionTone(action: string): 'visit' | 'search' | 'review' | 'default' {
    const a = action.toLowerCase();
    if (a.includes('visit') || a.includes('view')) return 'visit';
    if (a.includes('search') || a.includes('query')) return 'search';
    if (a.includes('review') || a.includes('rating')) return 'review';
    return 'default';
  }

  protected trackById(_: number, r: HistoryRecord): number { return r.id; }
}
