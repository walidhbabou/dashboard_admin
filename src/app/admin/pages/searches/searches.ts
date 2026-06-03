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

  protected get chartSeries(): number[] {
    if (this.searches.length === 0) {
      return [];
    }

    const maxTrendPoints = Math.max(...this.searches.map((item) => item.trend.length), 0);
    if (maxTrendPoints === 0) {
      return [];
    }

    const series: number[] = [];
    for (let index = 0; index < maxTrendPoints; index += 1) {
      const totalAtIndex = this.searches.reduce((sum, item) => sum + (item.trend[index] ?? 0), 0);
      series.push(totalAtIndex);
    }
    return series;
  }

  protected get chartMax(): number {
    const max = this.chartSeries.length > 0 ? Math.max(...this.chartSeries) : 0;
    return max > 0 ? max : 1;
  }

  protected get chartLabels(): string[] {
    return this.chartSeries.map((_, index, all) => `S-${all.length - index - 1}`);
  }

  protected get totalSearches(): number {
    return this.searches.reduce((sum, item) => sum + item.count, 0);
  }

  protected get activeKeywords(): number {
    return this.searches.length;
  }

  protected get latestSearchDate(): string {
    if (this.searches.length === 0) {
      return '-';
    }
    return this.searches.find((item) => item.lastSearched && item.lastSearched !== '-')?.lastSearched ?? '-';
  }

  protected toggleSort(): void {
    this.sortDirection = this.sortDirection === 'desc' ? 'asc' : 'desc';
  }

  protected trendDirection(trend: number[]): 'up' | 'down' | 'flat' {
    if (!trend || trend.length < 2) return 'flat';
    const last = trend[trend.length - 1] ?? 0;
    const prev = trend[trend.length - 2] ?? 0;
    if (last > prev) return 'up';
    if (last < prev) return 'down';
    return 'flat';
  }

  protected trendDelta(trend: number[]): string {
    if (!trend || trend.length < 2) return '';
    const last = trend[trend.length - 1] ?? 0;
    const prev = trend[trend.length - 2] ?? 0;
    if (prev === 0) return last > 0 ? '+∞' : '';
    const pct = Math.round(((last - prev) / prev) * 100);
    return (pct > 0 ? '+' : '') + pct + '%';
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
