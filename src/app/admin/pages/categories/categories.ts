import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { AdminApiService, CategoryRecord } from '../../admin-api.service';

@Component({
  selector: 'app-categories',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './categories.html',
  styleUrl: './categories.scss',
})
export class Categories implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly api = inject(AdminApiService);

  protected categories: CategoryRecord[] = [];
  protected loading = false;
  protected errorMessage = '';
  protected deletingId: number | null = null;

  protected searchTerm = '';

  protected get filtered(): CategoryRecord[] {
    const term = this.searchTerm.trim().toLowerCase();
    return !term ? this.categories : this.categories.filter(c =>
      c.name.toLowerCase().includes(term) || c.description?.toLowerCase().includes(term)
    );
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      this.categories = await firstValueFrom(this.api.getCategories());
    } catch (e) {
      this.errorMessage = e instanceof Error ? e.message : 'Impossible de charger les catégories.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  protected async openCreate(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const result = await Swal.fire({
      title: 'Nouvelle catégorie',
      html: `
        <input id="c-name" class="swal2-input" placeholder="Nom *">
        <input id="c-desc" class="swal2-input" placeholder="Description">
      `,
      showCancelButton: true,
      confirmButtonText: 'Créer',
      cancelButtonText: 'Annuler',
      focusConfirm: false,
      preConfirm: () => {
        const pop = Swal.getPopup();
        if (!pop) return null;
        const name = (pop.querySelector('#c-name') as HTMLInputElement)?.value.trim();
        const description = (pop.querySelector('#c-desc') as HTMLInputElement)?.value.trim();
        if (!name) { Swal.showValidationMessage('Le nom est obligatoire.'); return null; }
        return { name, description: description || '' };
      },
    });
    if (!result.isConfirmed || !result.value) return;
    try {
      await firstValueFrom(this.api.createCategory(result.value));
      await this.load();
      void Swal.fire({ icon: 'success', title: 'Catégorie créée', confirmButtonText: 'OK' });
    } catch (e) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: e instanceof Error ? e.message : 'Création échouée.', confirmButtonText: 'OK' });
    }
  }

  protected async editCategory(cat: CategoryRecord): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const result = await Swal.fire({
      title: 'Modifier la catégorie',
      html: `
        <input id="c-name" class="swal2-input" value="${cat.name}" placeholder="Nom *">
        <input id="c-desc" class="swal2-input" value="${cat.description || ''}" placeholder="Description">
      `,
      showCancelButton: true,
      confirmButtonText: 'Enregistrer',
      cancelButtonText: 'Annuler',
      focusConfirm: false,
      preConfirm: () => {
        const pop = Swal.getPopup();
        if (!pop) return null;
        const name = (pop.querySelector('#c-name') as HTMLInputElement)?.value.trim();
        const description = (pop.querySelector('#c-desc') as HTMLInputElement)?.value.trim();
        if (!name) { Swal.showValidationMessage('Le nom est obligatoire.'); return null; }
        return { name, description: description || '' };
      },
    });
    if (!result.isConfirmed || !result.value) return;
    try {
      await firstValueFrom(this.api.updateCategory(cat.id, result.value));
      await this.load();
      void Swal.fire({ icon: 'success', title: 'Catégorie mise à jour', confirmButtonText: 'OK' });
    } catch (e) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: e instanceof Error ? e.message : 'Mise à jour échouée.', confirmButtonText: 'OK' });
    }
  }

  protected async deleteCategory(cat: CategoryRecord): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    const res = await Swal.fire({
      icon: 'warning',
      title: 'Supprimer cette catégorie ?',
      text: cat.name,
      showCancelButton: true,
      confirmButtonText: 'Supprimer',
      cancelButtonText: 'Annuler',
    });
    if (!res.isConfirmed) return;
    this.deletingId = cat.id;
    try {
      await firstValueFrom(this.api.deleteCategory(cat.id));
      await this.load();
      void Swal.fire({ icon: 'success', title: 'Catégorie supprimée', confirmButtonText: 'OK' });
    } catch (e) {
      void Swal.fire({ icon: 'error', title: 'Erreur', text: e instanceof Error ? e.message : 'Suppression échouée.', confirmButtonText: 'OK' });
    } finally {
      this.deletingId = null;
      this.cdr.detectChanges();
    }
  }

  protected trackById(_: number, c: CategoryRecord): number { return c.id; }
}
