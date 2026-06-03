import { isPlatformBrowser, CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import Swal from 'sweetalert2';

import { AdminApiService, ReviewRecord, UpdateReviewRequest } from '../../admin-api.service';

interface Review {
  id: number;
  userId: number;
  placeId: number;
  rating: number;
  comment: string;
  createdAt: string;
  updatedAt: string;
}

@Component({
  selector: 'app-reviews',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reviews.html',
  styleUrl: './reviews.scss',
})
export class Reviews implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  protected reviews: Review[] = [];
  protected loading = false;
  protected errorMessage = '';
  protected deletingReviewId: number | null = null;
  protected editingReviewId: number | null = null;

  protected searchTerm = '';
  protected ratingFilter: Review['rating'] | 'All' = 'All';
  protected activeTab: 'all' | 'negative' = 'all';

  constructor(private readonly adminApiService: AdminApiService) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    void this.loadReviews();
  }

  protected get negativeCount(): number {
    return this.reviews.filter(r => r.rating <= 2).length;
  }

  protected get ratingDistribution(): { star: number; count: number; pct: number }[] {
    return [5,4,3,2,1].map(star => {
      const count = this.reviews.filter(r => r.rating === star).length;
      return { star, count, pct: this.reviews.length ? Math.round((count / this.reviews.length) * 100) : 0 };
    });
  }

  protected get filteredReviews(): Review[] {
    const base = this.activeTab === 'negative' ? this.reviews.filter(r => r.rating <= 2) : this.reviews;
    const term = this.searchTerm.trim().toLowerCase();
    return base.filter((review) => {
      const matchesTerm =
        !term ||
        review.comment.toLowerCase().includes(term) ||
        review.userId.toString().includes(term) ||
        review.placeId.toString().includes(term);
      const matchesRating = this.ratingFilter === 'All' || review.rating === this.ratingFilter;
      return matchesTerm && matchesRating;
    });
  }

  protected get averageRating(): string {
    if (this.reviews.length === 0) {
      return '0.0';
    }

    const total = this.reviews.reduce((sum, review) => sum + review.rating, 0);
    return (total / this.reviews.length).toFixed(1);
  }

  protected get totalReviews(): number {
    return this.reviews.length;
  }

  protected async loadReviews(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const backendReviews = await firstValueFrom(this.adminApiService.getReviews());
      this.reviews = backendReviews.map((review) => this.mapReview(review));
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Impossible de charger les avis.';
      this.errorMessage = message;
    } finally {
      this.loading = false;
      this.changeDetectorRef.detectChanges();
    }
  }

  protected async editReview(review: Review): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const result = await Swal.fire({
        title: "Modifier l'avis",
      html: `
        <input id="review-rating" class="swal2-input" type="number" min="1" max="5" step="1" value="${review.rating}">
        <textarea id="review-comment" class="swal2-textarea" style="min-height:120px;">${review.comment}</textarea>
      `,
      showCancelButton: true,
        confirmButtonText: 'Enregistrer',
        cancelButtonText: 'Annuler',
      focusConfirm: false,
      preConfirm: () => {
        const popup = Swal.getPopup();

        if (!popup) {
          return null;
        }

        const ratingRaw = (popup.querySelector('#review-rating') as HTMLInputElement | null)?.value.trim();
        const comment = (popup.querySelector('#review-comment') as HTMLTextAreaElement | null)?.value.trim();
        const rating = Number(ratingRaw);

        if (!comment || Number.isNaN(rating) || rating < 1 || rating > 5) {
            Swal.showValidationMessage('La note doit être comprise entre 1 et 5 et le commentaire ne peut pas être vide.');
          return null;
        }

        return { comment, rating } satisfies UpdateReviewRequest;
      },
    });

    if (!result.isConfirmed || !result.value) {
      return;
    }

    this.editingReviewId = review.id;

    try {
      await firstValueFrom(this.adminApiService.updateReview(review.id, result.value));
      await this.loadReviews();
      void Swal.fire({
        icon: 'success',
          title: 'Avis mis à jour',
          text: "L'avis a été enregistré avec succès.",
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
      this.editingReviewId = null;
      this.changeDetectorRef.detectChanges();
    }
  }

  protected async deleteReview(review: Review): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    const result = await Swal.fire({
      icon: 'warning',
        title: "Supprimer l'avis ?",
        text: `Cette action supprimera définitivement l'avis de l'utilisateur #${review.userId}.`,
      showCancelButton: true,
        confirmButtonText: 'Supprimer',
        cancelButtonText: 'Annuler',
    });

    if (!result.isConfirmed) {
      return;
    }

    this.deletingReviewId = review.id;

    try {
      await firstValueFrom(this.adminApiService.deleteReview(review.id));
      await this.loadReviews();
      void Swal.fire({
        icon: 'success',
          title: 'Avis supprimé',
          text: "L'avis a été supprimé avec succès.",
        confirmButtonText: 'OK',
      });
    } catch (error) {
        const message = error instanceof Error ? error.message : 'La suppression a échoué.';
      void Swal.fire({
        icon: 'error',
          title: 'Échec de la suppression',
        text: message,
        confirmButtonText: 'OK',
      });
    } finally {
      this.deletingReviewId = null;
      this.changeDetectorRef.detectChanges();
    }
  }

  protected formatDate(value: string): string {
      return new Date(value).toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  }

  protected formatRelativeDate(value: string): string {
    const date = new Date(value);
    const diffMs = Date.now() - date.getTime();
    const diffHours = Math.max(0, Math.round(diffMs / (1000 * 60 * 60)));

    if (diffHours < 24) {
        return `Il y a ${Math.max(1, diffHours)} heure${diffHours === 1 ? '' : 's'}`;
    }

    const diffDays = Math.round(diffHours / 24);
      return `Il y a ${diffDays} jour${diffDays === 1 ? '' : 's'}`;
  }

  protected trackById(_: number, review: Review): number {
    return review.id;
  }

  private mapReview(review: ReviewRecord): Review {
    return {
      id: review.id,
      userId: review.userId,
      placeId: review.placeId,
      rating: Math.max(1, Math.min(5, Math.round(review.rating))),
      comment: review.comment,
      createdAt: review.createdAt,
      updatedAt: review.updatedAt,
    };
  }
}
