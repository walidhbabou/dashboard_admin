import { Component, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { forkJoin, of, interval, Subscription } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { firstValueFrom } from 'rxjs';

import { AdminApiService, HistoryRecord } from '../../admin-api.service';
import { FavoriteService } from '../../../core/services/favorite.service';
import { PlaceService } from '../../../core/services/place.service';
import { SearchAnalyticsService } from '../../../core/services/search-analytics.service';

interface StatCard {
  label: string;
  value: string;
  delta: string;
  deltaPositive: boolean;
  icon: 'users' | 'places' | 'reviews' | 'searches';
  color: string;
}

interface TopSearchItem {
  label: string;
  views: string;
  rank: number;
}

interface ActivityItem {
  label: string;
  time: string;
  icon: 'user' | 'review' | 'visit' | 'search' | 'default';
  type: 'user' | 'review' | 'visit' | 'search' | 'default';
}

interface SearchSeries { label: string; color: string; }
interface SearchStatRow { day: string; values: number[]; }

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss']
})
export class Dashboard implements OnInit, OnDestroy {
  private readonly adminApiService = inject(AdminApiService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly placeService = inject(PlaceService);
  private readonly searchAnalyticsService = inject(SearchAnalyticsService);
  private autoRefreshSub?: Subscription;

  loading = false;
  errorMessage = '';
  lastUpdated = '';
  lastUpdatedLabel = '';
  exportingPdf = false;
  autoRefresh = false;
  conversionRate = 0;
  avgRating = 0;

  statCards: StatCard[] = [];

  topSearches: TopSearchItem[] = [];
  topSearchesLoading = false;
  topSearchesError = '';

  questionSeries: SearchSeries[] = [
    { label: 'Questions', color: '#3b82f6' },
    { label: 'Recherches', color: '#8b5cf6' },
    { label: 'Requêtes AI', color: '#f59e0b' }
  ];
  questionStats: SearchStatRow[] = [];
  questionStatsLoading = false;
  questionStatsError = '';

  activityFeed: ActivityItem[] = [];
  activityLoading = false;

  ngOnInit(): void {
    this.loadAll();
  }

  ngOnDestroy(): void {
    this.autoRefreshSub?.unsubscribe();
  }

  loadDashboard(): void { this.loadAll(); }

  loadAll(): void {
    this.loadStats();
    this.loadTopSearches();
    this.loadQuestionStats();
    this.loadActivity();
  }

  toggleAutoRefresh(): void {
    this.autoRefresh = !this.autoRefresh;
    if (this.autoRefresh) {
      this.autoRefreshSub = interval(60000).subscribe(() => this.loadAll());
    } else {
      this.autoRefreshSub?.unsubscribe();
    }
  }

  loadStats(): void {
    this.loading = true;
    this.errorMessage = '';

    forkJoin({
      users: this.adminApiService.getUsers().pipe(catchError(() => of([]))),
      reviews: this.adminApiService.getReviews().pipe(catchError(() => of([]))),
      history: this.adminApiService.getHistory().pipe(catchError(() => of([]))),
      places: this.placeService.getAllPlaces().pipe(
        map(r => r.count || r.places?.length || 0),
        catchError(() => of(0))
      )
    }).subscribe({
      next: ({ users, reviews, history, places }) => {
        const activeUsers = users.filter(u => u.enabled).length;
        const totalUsers = users.length;
        const totalReviews = reviews.length;
        const totalVisits = history.length;
        const placesCount = typeof places === 'number' ? places : 0;

        const avgRatingVal = totalReviews > 0
          ? reviews.reduce((s, r) => s + r.rating, 0) / totalReviews : 0;
        const avgRating = avgRatingVal.toFixed(1);
        this.avgRating = avgRatingVal;
        this.conversionRate = totalVisits > 0 ? Math.round((totalUsers / totalVisits) * 100) : 0;

        this.statCards = [
          {
            label: 'Utilisateurs totaux',
            value: this.fmt(totalUsers),
            delta: `${activeUsers} actifs`,
            deltaPositive: true,
            icon: 'users',
            color: '#3b82f6'
          },
          {
            label: 'Lieux référencés',
            value: this.fmt(placesCount),
            delta: 'dans la base',
            deltaPositive: true,
            icon: 'places',
            color: '#10b981'
          },
          {
            label: 'Avis publiés',
            value: this.fmt(totalReviews),
            delta: `Note moy. ${avgRating}/5`,
            deltaPositive: parseFloat(avgRating) >= 3.5,
            icon: 'reviews',
            color: '#f59e0b'
          },
          {
            label: 'Visites totales',
            value: this.fmt(totalVisits),
            delta: 'historique complet',
            deltaPositive: true,
            icon: 'searches',
            color: '#8b5cf6'
          }
        ];

        this.lastUpdated = new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        this.lastUpdatedLabel = this.lastUpdated;
        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'Impossible de charger les statistiques.';
        this.loading = false;
      }
    });
  }

  loadTopSearches(): void {
    this.topSearchesLoading = true;
    this.topSearchesError = '';

    this.favoriteService.getTopFavorites(6).subscribe({
      next: (favorites) => {
        if (!favorites?.length) {
          this.topSearches = [];
          this.topSearchesLoading = false;
          return;
        }

        const reqs = favorites.map(item =>
          this.placeService.getPlaceById(item.placeId).pipe(
            map(place => ({
              label: place?.name || `Lieu #${item.placeId}`,
              views: this.fmt(item.count),
              rank: 0
            })),
            catchError(() => of({
              label: `Lieu #${item.placeId}`,
              views: this.fmt(item.count),
              rank: 0
            }))
          )
        );

        forkJoin(reqs).subscribe({
          next: (items) => {
            this.topSearches = items.map((item, i) => ({ ...item, rank: i + 1 }));
            this.topSearchesLoading = false;
          },
          error: () => {
            this.topSearches = [];
            this.topSearchesError = 'Impossible de charger les favoris.';
            this.topSearchesLoading = false;
          }
        });
      },
      error: () => {
        this.topSearches = [];
        this.topSearchesError = 'Impossible de charger les données.';
        this.topSearchesLoading = false;
      }
    });
  }

  loadQuestionStats(): void {
    this.questionStatsLoading = true;
    this.questionStatsError = '';

    this.searchAnalyticsService.getQuestionStats(7).subscribe({
      next: (stats) => {
        const labels = stats.labels || [];
        const questions = stats.questions || [];
        const searches = stats.searches || [];
        const aiRequests = stats.aiRequests || [];
        const maxVal = Math.max(...questions, ...searches, ...aiRequests, 1);

        this.questionStats = labels.map((day, i) => ({
          day,
          values: [questions[i] || 0, searches[i] || 0, aiRequests[i] || 0]
            .map(v => +((v / maxVal) * 100).toFixed(1))
        }));

        this.questionStatsLoading = false;
      },
      error: () => {
        this.questionStats = [];
        this.questionStatsError = 'Impossible de charger les statistiques.';
        this.questionStatsLoading = false;
      }
    });
  }

  async loadActivity(): Promise<void> {
    this.activityLoading = true;

    try {
      const history = await firstValueFrom(
        this.adminApiService.getHistory().pipe(catchError(() => of([])))
      );

      const sorted = [...history].sort((a, b) =>
        new Date(b.visitedAt).getTime() - new Date(a.visitedAt).getTime()
      ).slice(0, 8);

      this.activityFeed = sorted.map(h => ({
        label: this.formatAction(h.action),
        time: this.relativeTime(h.visitedAt),
        icon: this.inferType(h.action),
        type: this.inferType(h.action)
      }));
    } catch {
      this.activityFeed = [];
    } finally {
      this.activityLoading = false;
    }
  }

  exportPdf(): void {
    if (this.exportingPdf) return;
    this.exportingPdf = true;
    if (typeof window !== 'undefined') {
      window.print();
    }
    setTimeout(() => { this.exportingPdf = false; }, 500);
  }

  exportDashboardPdf(): void {
    this.exportPdf();
  }

  private formatAction(action: string): string {
    return action.replace(/_/g, ' ').trim()
      .split(' ')
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  }

  private inferType(action: string): ActivityItem['type'] {
    const a = action.toLowerCase();
    if (a.includes('user') || a.includes('register') || a.includes('login')) return 'user';
    if (a.includes('review') || a.includes('rating')) return 'review';
    if (a.includes('visit') || a.includes('view') || a.includes('place')) return 'visit';
    if (a.includes('search') || a.includes('query') || a.includes('ai')) return 'search';
    return 'default';
  }

  private relativeTime(dateStr: string): string {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.round(diff / 60000);
    if (mins < 1) return 'à l\'instant';
    if (mins < 60) return `il y a ${mins} min`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `il y a ${hrs}h`;
    return `il y a ${Math.round(hrs / 24)} j`;
  }

  private fmt(n: number): string {
    return new Intl.NumberFormat('fr-FR').format(n);
  }
}
