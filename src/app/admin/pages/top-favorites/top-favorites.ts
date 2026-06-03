import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { firstValueFrom } from 'rxjs';

import { FavoriteService } from '../../../core/services/favorite.service';
import { PlaceService } from '../../../core/services/place.service';

interface FavoriteRank {
  rank: number;
  placeId: number;
  name: string;
  city: string;
  category: string;
  rating: number;
  photoUrl: string;
  count: number;
  share: number;
}

@Component({
  selector: 'app-top-favorites',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './top-favorites.html',
  styleUrl: './top-favorites.scss',
})
export class TopFavorites implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly favoriteService = inject(FavoriteService);
  private readonly placeService = inject(PlaceService);

  protected ranking: FavoriteRank[] = [];
  protected loading = false;
  protected errorMessage = '';

  protected get podium(): FavoriteRank[] { return this.ranking.slice(0, 3); }
  protected get rest(): FavoriteRank[] { return this.ranking.slice(3); }
  protected get totalFavorites(): number { return this.ranking.reduce((s, r) => s + r.count, 0); }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.load();
  }

  protected async load(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      const favorites = await firstValueFrom(this.favoriteService.getTopFavorites(20));
      if (!favorites?.length) { this.ranking = []; this.loading = false; this.cdr.detectChanges(); return; }

      const total = favorites.reduce((s, f) => s + f.count, 0);

      const reqs = favorites.map(f =>
        this.placeService.getPlaceById(f.placeId).pipe(
          map(place => ({
            placeId: f.placeId,
            name: place?.name || `Lieu #${f.placeId}`,
            city: place?.city || '—',
            category: place?.category || '—',
            rating: place?.rating || 0,
            photoUrl: place?.photoUrl || '',
            count: f.count,
          })),
          catchError(() => of({
            placeId: f.placeId, name: `Lieu #${f.placeId}`,
            city: '—', category: '—', rating: 0, photoUrl: '', count: f.count,
          }))
        )
      );

      const results = await firstValueFrom(forkJoin(reqs));
      this.ranking = results.map((r, i) => ({
        ...r,
        rank: i + 1,
        share: total > 0 ? Math.round((r.count / total) * 100) : 0,
      }));
    } catch (e) {
      this.errorMessage = e instanceof Error ? e.message : 'Impossible de charger les favoris.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  protected starsArray(rating: number): boolean[] {
    return Array.from({ length: 5 }, (_, i) => i < Math.round(rating));
  }

  protected podiumHeight(rank: number): string {
    if (rank === 1) return '120px';
    if (rank === 2) return '90px';
    return '70px';
  }

  protected podiumColor(rank: number): string {
    if (rank === 1) return 'linear-gradient(135deg,#f59e0b,#d97706)';
    if (rank === 2) return 'linear-gradient(135deg,#94a3b8,#64748b)';
    return 'linear-gradient(135deg,#b45309,#92400e)';
  }

  protected medalIcon(rank: number): string {
    if (rank === 1) return '🥇';
    if (rank === 2) return '🥈';
    return '🥉';
  }

  protected trackByRank(_: number, r: FavoriteRank): number { return r.rank; }
}
