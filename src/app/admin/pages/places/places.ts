import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';

import { PlaceService } from '../../../core/services/place.service';
import { SearchAnalyticsService } from '../../../core/services/search-analytics.service';
import { Place, AiSearchResultItem } from '../../../core/models/place.model';

interface TrendingPlace extends Place {
  searchKeyword: string;
  searchCount: number;
}

@Component({
  selector: 'app-places',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './places.html',
  styleUrl: './places.scss',
})
export class Places implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly placeService = inject(PlaceService);
  private readonly searchAnalyticsService = inject(SearchAnalyticsService);

  protected places: Place[] = [];
  protected loading = false;
  protected errorMessage = '';

  protected trendingPlaces: TrendingPlace[] = [];
  protected trendingLoading = false;

  protected aiQuery = '';
  protected aiSearching = false;
  protected aiResults: AiSearchResultItem[] = [];
  protected aiAssistantReply = '';
  protected aiError = '';
  protected aiSearchDone = false;
  protected aiCity = '';
  protected aiCategory = '';

  protected searchTerm = '';
  protected cityFilter = '';
  protected categoryFilter = '';
  protected readonly pageSize = 9;
  protected currentPage = 1;

  protected get cities(): string[] {
    return [...new Set(this.places.map(p => p.city).filter((c): c is string => !!c))].sort();
  }

  protected get categories(): string[] {
    return [...new Set(this.places.map(p => p.category).filter((c): c is string => !!c))].sort();
  }

  protected get filtered(): Place[] {
    const term = this.searchTerm.trim().toLowerCase();
    return this.places.filter(p => {
      const matchTerm = !term || p.name?.toLowerCase().includes(term) || p.address?.toLowerCase().includes(term);
      const matchCity = !this.cityFilter || p.city === this.cityFilter;
      const matchCat = !this.categoryFilter || p.category === this.categoryFilter;
      return matchTerm && matchCity && matchCat;
    });
  }

  protected get paged(): Place[] {
    const start = (this.currentPage - 1) * this.pageSize;
    return this.filtered.slice(start, start + this.pageSize);
  }

  protected get totalPages(): number {
    return Math.max(1, Math.ceil(this.filtered.length / this.pageSize));
  }

  protected get pages(): number[] {
    return Array.from({ length: this.totalPages }, (_, i) => i + 1);
  }

  protected get totalTrendingSearches(): number {
    return this.trendingPlaces.reduce((sum, p) => sum + p.searchCount, 0);
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.load();
    void this.loadTrending();
  }

  protected onFilterChange(): void { this.currentPage = 1; }
  protected goToPage(p: number): void { this.currentPage = Math.min(Math.max(p, 1), this.totalPages); }

  protected async performAiSearch(): Promise<void> {
    if (!this.aiQuery.trim()) return;
    this.aiSearching = true;
    this.aiError = '';
    this.aiSearchDone = false;
    this.aiResults = [];
    this.aiAssistantReply = '';
    try {
      const res = await firstValueFrom(this.placeService.aiSearch(this.aiQuery.trim()));
      this.aiResults = res.results || [];
      this.aiAssistantReply = res.assistant_reply || '';
      this.aiCity = res.city || '';
      this.aiCategory = res.category || '';
      this.aiSearchDone = true;
      await this.load();
    } catch (e) {
      this.aiError = e instanceof Error ? e.message : 'Erreur lors de la recherche IA.';
    } finally {
      this.aiSearching = false;
      this.cdr.detectChanges();
    }
  }

  protected clearAiSearch(): void {
    this.aiQuery = '';
    this.aiResults = [];
    this.aiAssistantReply = '';
    this.aiError = '';
    this.aiSearchDone = false;
    this.aiCity = '';
    this.aiCategory = '';
  }

  protected async load(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';
    try {
      const res = await firstValueFrom(this.placeService.getAllPlaces());
      this.places = res.places || [];
      this.currentPage = 1;
    } catch (e) {
      this.errorMessage = e instanceof Error ? e.message : 'Impossible de charger les lieux.';
    } finally {
      this.loading = false;
      this.cdr.detectChanges();
    }
  }

  private async loadTrending(): Promise<void> {
    this.trendingLoading = true;
    try {
      const keywords = await firstValueFrom(
        this.searchAnalyticsService.getTopSearchKeywords(30, 8, 6)
      );
      if (!keywords?.length) return;

      const results = await Promise.allSettled(
        keywords.map(k =>
          firstValueFrom(this.placeService.searchPlaces(k.keyword))
            .then(res => ({ keyword: k.keyword, count: k.count, places: res.places || [] }))
        )
      );

      const seen = new Set<number | string>();
      const trending: TrendingPlace[] = [];
      for (const r of results) {
        if (r.status !== 'fulfilled') continue;
        const { keyword, count, places } = r.value;
        for (const p of places) {
          const key = p.id ?? p.placeId;
          if (!key || seen.has(key)) continue;
          seen.add(key);
          trending.push({ ...p, searchKeyword: keyword, searchCount: count });
          break;
        }
      }
      this.trendingPlaces = trending;
    } catch {
      // Trending section is non-critical
    } finally {
      this.trendingLoading = false;
      this.cdr.detectChanges();
    }
  }

  protected starsArray(rating: number): boolean[] {
    return Array.from({ length: 5 }, (_, i) => i < Math.round(rating));
  }

  protected trackById(_: number, p: Place): number { return p.id!; }
  protected trackByKeyword(_: number, p: TrendingPlace): string { return p.searchKeyword + (p.id ?? p.placeId ?? ''); }
}
