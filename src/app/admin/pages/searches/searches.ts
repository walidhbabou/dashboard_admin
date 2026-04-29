import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SearchAnalyticsService } from '../../../core/services/search-analytics.service';

type SortDirection = 'desc' | 'asc';

interface SearchMetric {
  id: number;
  keyword: string;
  count: number;
  lastSearched: string;
  trend: number[];
}

@Component({
  selector: 'app-searches',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './searches.html',
  styleUrl: './searches.scss',
})
export class Searches implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  private readonly searchAnalyticsService = inject(SearchAnalyticsService);

  protected searches: SearchMetric[] = [];
  protected loading = false;
  protected errorMessage = '';

  protected searchTerm = '';
  protected sortDirection: SortDirection = 'desc';

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.loadSearches();
  }

  protected get topSearches(): SearchMetric[] {
    return [...this.searches].sort((a, b) => b.count - a.count).slice(0, 3);
  }

  protected get filteredSearches(): SearchMetric[] {
    const term = this.searchTerm.trim().toLowerCase();
    const filtered = this.searches.filter((item) =>
      !term ? true : item.keyword.toLowerCase().includes(term),
    );
    return filtered.sort((a, b) =>
      this.sortDirection === 'desc' ? b.count - a.count : a.count - b.count,
    );
  }

  protected toggleSort(): void {
    this.sortDirection = this.sortDirection === 'desc' ? 'asc' : 'desc';
  }

  protected trackById(_: number, item: SearchMetric): number {
    return item.id;
  }

  private loadSearches(): void {
    this.loading = true;
    this.errorMessage = '';

    this.searchAnalyticsService.getTopSearchKeywords(30, 12, 6).subscribe({
      next: (results) => {
        this.searches = (results || []).map((item, index) => ({
          id: index + 1,
          keyword: item.keyword,
          count: item.count,
          lastSearched: this.formatDate(item.lastSearched),
          trend: item.trend || []
        }));
        this.loading = false;
        this.changeDetectorRef.detectChanges();
      },
      error: (error: Error) => {
        this.errorMessage = error?.message || 'Impossible de charger les recherches.';
        this.searches = [];
        this.loading = false;
        this.changeDetectorRef.detectChanges();
      }
    });
  }

  private formatDate(value: string): string {
    if (!value) {
      return '-';
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      return value;
    }

    return parsed.toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }
}
