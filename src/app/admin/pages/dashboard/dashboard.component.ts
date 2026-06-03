import { Component, OnInit, OnDestroy, inject, ChangeDetectorRef, ChangeDetectionStrategy, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { RouterLink } from '@angular/router';
import { UserService } from '../../../core/services/user.service';
import { PlaceService } from '../../../core/services/place.service';
import { AdminService } from '../../../core/services/admin.service';
import { DashboardService } from '../../../core/services/dashboard.service';
import { AdminApiService, HistoryRecord } from '../../admin-api.service';
import { FavoriteService } from '../../../core/services/favorite.service';
import { SearchAnalyticsService } from '../../../core/services/search-analytics.service';
import { Subject, takeUntil, interval, forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

interface DashboardStats {
  totalUsers: number;
  totalPlaces: number;
  activeUsers: number;
  placesLoaded: boolean;
}

interface HighlightCard {
  label: string;
  value: string | number;
  detail: string;
}

interface SummaryCard {
  label: string;
  value: string | number;
  delta: string;
  tone: 'is-peach' | 'is-blue' | 'is-mint';
  icon: string;
}

interface BarSeries {
  label: string;
  color: string;
}

interface VisitStat {
  month: string;
  values: number[];
}

interface TrafficSource {
  label: string;
  value: number;
  color: string;
  count: number;
}

interface TopSearchItem {
  label: string;
  views: string;
  delta: string;
}

interface StatCard {
  label: string;
  value: string | number;
  delta: string;
  deltaPositive: boolean;
  color: string;
  icon: 'users' | 'places' | 'reviews' | 'searches';
}

interface SearchSeries {
  label: string;
  color: string;
}

interface SearchStatRow {
  day: string;
  values: number[];
}

interface ConversionPoint {
  x: number;
  y: number;
}

interface KPICard {
  label: string;
  value: string | number;
  detail: string;
  trend: string;
  trendDirection: 'up' | 'down' | 'neutral';
}

interface ReviewCard {
  avatar: string;
  title: string;
  subtitle: string;
  stars: string;
  timeLabel: string;
  comment: string;
  tone: 'active' | 'pending' | 'risk';
}

interface ActivityItem {
  title: string;
  subtitle: string;
  kind: string;
  status: string;
  timeLabel: string;
  tone: 'active' | 'pending' | 'risk';
}

interface AccountRow {
  account: string;
  subtitle: string;
  roles: string;
  reviews: string;
  health: string;
  lastActivity: string;
  healthTone: 'active' | 'pending' | 'risk';
}

interface MetricItem {
  title: string;
  value: string | number;
  detail: string;
  tone: 'active' | 'pending' | 'risk';
}

interface UserItem {
  name: string;
  email: string;
  avatar: string;
  initials: string;
  registeredDate: string;
  status: string;
  statusLabel: string;
}

interface NewsItem {
  title: string;
  content: string;
  category: 'update' | 'alert' | 'feature' | 'maintenance';
  date: string;
  author: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardComponent implements OnInit, OnDestroy {
  private readonly dashboardService = inject(DashboardService);
  private readonly userService = inject(UserService);
  private readonly placeService = inject(PlaceService);
  private readonly adminService = inject(AdminService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly searchAnalyticsService = inject(SearchAnalyticsService);
  private readonly adminApiService = inject(AdminApiService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);
  private destroy$ = new Subject<void>();

  avgRating = 0;
  loading = false;
  exportingPdf = false;
  activityLoading = false;
  lastUpdatedLabel = 'À l\'instant';
  errorMessage = '';
  autoRefresh = false;
  private autoRefreshIntervalId: any = null;
  statCards: StatCard[] = [];

  summaryCards: SummaryCard[] = [];
  visitSeries: BarSeries[] = [
    { label: 'Visites', color: '#60a5fa' }
  ];
  visitStats: VisitStat[] = [];
  trafficSources: TrafficSource[] = [];
  trafficGradient = '';
  totalVisits = 0;
  topSearches: TopSearchItem[] = [];
  topSearchesLoading = false;
  topSearchesError = '';
  questionSeries: SearchSeries[] = [
    { label: 'Questions posées', color: '#8b7bff' },
    { label: 'Recherches', color: '#60a5fa' },
    { label: 'Requêtes AI', color: '#f472b6' }
  ];
  questionStats: SearchStatRow[] = [];
  questionStatsLoading = false;
  questionStatsError = '';
  questionStatsTotal = {
    questions: 0,
    searches: 0,
    aiRequests: 0
  };
  conversionsMonths: string[] = [];
  conversionsPoints: ConversionPoint[] = [];
  conversionsLinePoints = '';
  conversionsAreaPath = '';
  activityFeed: Array<{ icon: string; label: string; time: string }> = [];

  // KPI Data
  heroHighlights: HighlightCard[] = [];
  overviewCards: KPICard[] = [];
  priorityReviews: ReviewCard[] = [];
  activityItems: ActivityItem[] = [];
  watchlistRows: AccountRow[] = [];
  escalationItems: MetricItem[] = [];
  operationalSignals: MetricItem[] = [];
  recentUsers: UserItem[] = [];
  newsItems: NewsItem[] = [];

  stats: DashboardStats = {
    totalUsers: 0,
    totalPlaces: 0,
    activeUsers: 0,
    placesLoaded: false
  };

  ngOnInit(): void {
    this.loadDashboard();
    this.loadTopSearches();
    
    // Auto-refresh every 30 seconds
    interval(30000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => this.loadDashboard());
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    if (this.autoRefreshIntervalId) clearInterval(this.autoRefreshIntervalId);
  }

  toggleAutoRefresh(): void {
    this.autoRefresh = !this.autoRefresh;
    if (this.autoRefresh) {
      this.autoRefreshIntervalId = setInterval(() => this.loadDashboard(), 60000);
    } else {
      if (this.autoRefreshIntervalId) { clearInterval(this.autoRefreshIntervalId); this.autoRefreshIntervalId = null; }
    }
  }

  loadDashboard(): void {
    this.loading = true;
    this.errorMessage = '';
    // Don't call markForCheck() here - wait for async operations to complete
    this.loadQuestionStats();
    this.loadVisitStats();

    this.dashboardService.getDashboardData()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (data) => {
          this.updateDashboardData(data);
          this.lastUpdatedLabel = new Date().toLocaleTimeString('fr-FR');
          this.loading = false;
          this.cdr.markForCheck();
        },
        error: (err) => {
          console.error('Error loading dashboard data:', err);
          this.errorMessage = 'Erreur lors du chargement des données du serveur.';
          this.loading = false;
          // Initialize with empty/default data to keep UI functional
          this.initializeDefaultData();
          this.cdr.markForCheck();
        }
      });
  }

  exportDashboardPdf(): void {
    if (!isPlatformBrowser(this.platformId) || this.exportingPdf) {
      return;
    }

    this.exportingPdf = true;
    this.adminService.exportDashboardPdf()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (blob) => {
          this.downloadBlob(blob, `dashboard-report-${this.formatFileDate()}.pdf`);
          this.exportingPdf = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.errorMessage = 'Erreur lors de l\'export PDF du dashboard.';
          this.exportingPdf = false;
          this.cdr.markForCheck();
        }
      });
  }

  private updateDashboardData(data: any): void {
    const { metrics, recentUsers, activityLogs, systemStats } = data;

    // Update stats
    this.stats = {
      totalUsers: metrics.totalUsers,
      totalPlaces: metrics.totalPlaces,
      activeUsers: metrics.activeUsers,
      placesLoaded: true
    };

    // Update hero highlights
    this.heroHighlights = [
      {
        label: 'Total Utilisateurs',
        value: metrics.totalUsers,
        detail: `${metrics.activeUsers} actifs en ce moment`
      },
      {
        label: 'Utilisateurs Actifs',
        value: metrics.activeUsers,
        detail: `${Math.round((metrics.activeUsers / Math.max(metrics.totalUsers, 1)) * 100)}% d'activité`
      },
      {
        label: 'Total Lieux',
        value: metrics.totalPlaces,
        detail: 'Enregistrés dans la base'
      }
    ];

    this.summaryCards = [
      {
        label: 'Total Utilisateurs',
        value: metrics.totalUsers,
        delta: `+${metrics.growthRate.toFixed(1)}% ce mois`,
        tone: 'is-peach',
        icon: '💡'
      },
      {
        label: 'Utilisateurs Actifs',
        value: metrics.activeUsers,
        delta: `${Math.round((metrics.activeUsers / Math.max(metrics.totalUsers, 1)) * 100)}% actifs`,
        tone: 'is-blue',
        icon: '👥'
      },
      {
        label: 'Total Lieux',
        value: metrics.totalPlaces,
        delta: 'Catalogue en expansion',
        tone: 'is-mint',
        icon: '📍'
      }
    ];

    this.statCards = [
      { label: 'Total Utilisateurs', value: metrics.totalUsers, delta: `+${metrics.growthRate.toFixed(1)}% ce mois`, deltaPositive: true, color: '#f97316', icon: 'users' },
      { label: 'Utilisateurs Actifs', value: metrics.activeUsers, delta: `${Math.round((metrics.activeUsers / Math.max(metrics.totalUsers, 1)) * 100)}% actifs`, deltaPositive: true, color: '#60a5fa', icon: 'users' },
      { label: 'Total Lieux', value: metrics.totalPlaces, delta: 'Catalogue en expansion', deltaPositive: true, color: '#34d399', icon: 'places' }
    ];

    // Update KPI cards with real data
    this.overviewCards = [
      {
        label: 'Taux de Croissance',
        value: `+${metrics.growthRate.toFixed(1)}%`,
        detail: 'Comparé au mois dernier',
        trend: `↑ +${(metrics.growthRate / 10).toFixed(1)}%`,
        trendDirection: 'up'
      },
      {
        label: 'Satisfaction Clients',
        value: `${metrics.satisfactionRate.toFixed(1)}/5`,
        detail: 'Basé sur les avis récents',
        trend: metrics.satisfactionRate >= 4.5 ? '↑ Excellent' : '↓ À améliorer',
        trendDirection: metrics.satisfactionRate >= 4.5 ? 'up' : 'down'
      },
      {
        label: 'Taux de Conversion',
        value: `${metrics.conversionRate.toFixed(2)}%`,
        detail: 'Visiteurs → Utilisateurs',
        trend: '↑ +0.8%',
        trendDirection: 'up'
      },
      {
        label: 'Temps Réponse API',
        value: `${metrics.apiResponseTime}ms`,
        detail: 'Performance API moyenne',
        trend: metrics.apiResponseTime < 300 ? '↓ Rapide' : '↑ À optimiser',
        trendDirection: metrics.apiResponseTime < 300 ? 'down' : 'up'
      }
    ];

    // Update recent users
    this.recentUsers = recentUsers || [];

    // Update activity logs
    this.activityItems = (activityLogs || []).slice(0, 4);
    this.activityFeed = (activityLogs || []).slice(0, 4).map((log: any) => ({
      icon: this.getActivityIcon(log),
      label: log.title || 'Activite systeme',
      time: log.timeLabel || 'A l\'instant'
    }));

    // Update traffic sources based on backend totals
    const favoritesCount = Number(systemStats?.totalFavorites ?? 0);
    const reviewsCount = Number(systemStats?.totalReviews ?? 0);
    const historyCount = Number(systemStats?.totalHistory ?? 0);
    this.trafficSources = [
      { label: 'Favoris', value: 0, color: '#60a5fa', count: favoritesCount },
      { label: 'Avis', value: 0, color: '#34d399', count: reviewsCount },
      { label: 'Visites', value: 0, color: '#f472b6', count: historyCount }
    ];
    this.updateTrafficStats();

    // Update escalation items
    this.escalationItems = [
      {
        title: 'Tickets ouverts',
        value: metrics.openTickets,
        detail: `${metrics.openTickets > 10 ? '↑' : '↓'} ${Math.abs(metrics.openTickets - 10)} depuis hier`,
        tone: metrics.openTickets > 10 ? 'pending' : 'active'
      },
      {
        title: 'Performance API',
        value: `${metrics.apiPerformance.toFixed(1)}%`,
        detail: metrics.apiPerformance > 98 ? '↑ +0.5%' : '↓ -0.5%',
        tone: metrics.apiPerformance > 98 ? 'active' : 'pending'
      },
      {
        title: 'Stockage utilisé',
        value: `${metrics.storageUsed}%`,
        detail: `↑ +5% depuis semaine dernière`,
        tone: metrics.storageUsed > 80 ? 'risk' : 'pending'
      }
    ];

    // Update operational signals
    this.operationalSignals = [
      {
        title: 'Utilisateurs en ligne',
        value: metrics.onlineUsers,
        detail: `↑ +${Math.floor(metrics.activeUsers * 0.15)} peak today`,
        tone: 'active'
      },
      {
        title: 'Requêtes/min',
        value: Math.floor(metrics.onlineUsers * 9.46),
        detail: '↓ -12% excellent!',
        tone: 'active'
      },
      {
        title: 'Erreurs API',
        value: metrics.openTickets > 0 ? Math.floor(metrics.openTickets * 0.25) : 0,
        detail: '↓ -50% excellent!',
        tone: 'active'
      }
    ];

    // Initialize mock data for sections without backend integration yet
    this.updateMockPriorityReviews();
    this.updateMockWatchlist();
    this.initializeNewsItems();
  }

  private initializeDefaultData(): void {
    this.heroHighlights = [
      { label: 'Total Utilisateurs', value: 0, detail: 'Connexion au serveur échouée' },
      { label: 'Utilisateurs Actifs', value: 0, detail: 'Veuillez réessayer' },
      { label: 'Total Lieux', value: 0, detail: 'Réessayez plus tard' }
    ];

    this.summaryCards = [
      { label: 'Total Utilisateurs', value: 0, delta: 'En attente des données', tone: 'is-peach', icon: '💡' },
      { label: 'Utilisateurs Actifs', value: 0, delta: 'En attente des données', tone: 'is-blue', icon: '👥' },
      { label: 'Total Lieux', value: 0, delta: 'En attente des données', tone: 'is-mint', icon: '📍' }
    ];

    this.statCards = [
      { label: 'Total Utilisateurs', value: 0, delta: 'En attente des données', deltaPositive: false, color: '#f97316', icon: 'users' },
      { label: 'Utilisateurs Actifs', value: 0, delta: 'En attente des données', deltaPositive: false, color: '#60a5fa', icon: 'users' },
      { label: 'Total Lieux', value: 0, delta: 'En attente des données', deltaPositive: false, color: '#34d399', icon: 'places' }
    ];

    this.overviewCards = [
      { label: 'Taux de Croissance', value: 'N/A', detail: '', trend: '', trendDirection: 'neutral' },
      { label: 'Satisfaction Clients', value: 'N/A', detail: '', trend: '', trendDirection: 'neutral' },
      { label: 'Taux de Conversion', value: 'N/A', detail: '', trend: '', trendDirection: 'neutral' },
      { label: 'Temps Réponse API', value: 'N/A', detail: '', trend: '', trendDirection: 'neutral' }
    ];

    this.recentUsers = [];
    this.activityItems = [];
    this.activityFeed = [];
    this.escalationItems = [];
    this.operationalSignals = [];
    this.topSearches = [];
    this.topSearchesError = 'Impossible de charger les top recherches.';
    this.topSearchesLoading = false;
    this.trafficSources = [];
    this.updateTrafficStats();
    this.visitStats = [];
    this.initializeConversions();
    this.initializeActivityFeed();
    this.updateMockPriorityReviews();
    this.updateMockWatchlist();
    this.initializeNewsItems();
  }

  private updateTrafficGradient(): void {
    const total = this.trafficSources.reduce((sum, source) => sum + source.value, 0) || 1;
    let cursor = 0;
    const segments = this.trafficSources.map((source) => {
      const start = (cursor / total) * 100;
      cursor += source.value;
      const end = (cursor / total) * 100;
      return `${source.color} ${start.toFixed(2)}% ${end.toFixed(2)}%`;
    });
    this.trafficGradient = `conic-gradient(${segments.join(', ')})`;
  }

  private updateTrafficStats(): void {
    this.totalVisits = this.trafficSources.reduce((sum, source) => sum + source.count, 0);
    const total = this.totalVisits || 1;
    this.trafficSources = this.trafficSources.map((source) => ({
      ...source,
      value: Math.round((source.count / total) * 100)
    }));
    this.updateTrafficGradient();
  }

  private loadTopSearches(): void {
    this.topSearchesLoading = true;
    this.topSearchesError = '';
    this.cdr.markForCheck();

    this.favoriteService.getTopFavorites(5).subscribe({
      next: (favorites) => {
        if (!favorites?.length) {
          this.topSearches = [];
          this.topSearchesLoading = false;
          this.cdr.markForCheck();
          return;
        }

        const detailRequests = favorites.map(item =>
          this.placeService.getPlaceById(item.placeId).pipe(
            map(place => ({
              label: place?.name || `Lieu #${item.placeId}`,
              views: this.formatNumber(item.count),
              delta: '--'
            })),
            catchError(() => of({
              label: `Lieu #${item.placeId}`,
              views: this.formatNumber(item.count),
              delta: '--'
            }))
          )
        );

        forkJoin(detailRequests).subscribe({
          next: (items) => {
            this.topSearches = items;
            this.topSearchesLoading = false;
            this.cdr.markForCheck();
          },
          error: () => {
            this.topSearches = [];
            this.topSearchesError = 'Impossible de charger les details des lieux.';
            this.topSearchesLoading = false;
            this.cdr.markForCheck();
          }
        });
      },
      error: () => {
        this.topSearches = [];
        this.topSearchesError = 'Impossible de charger les top recherches.';
        this.topSearchesLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private loadQuestionStats(): void {
    this.questionStatsLoading = true;
    this.questionStatsError = '';
    this.cdr.markForCheck();

    this.searchAnalyticsService.getQuestionStats(7).pipe(takeUntil(this.destroy$)).subscribe({
      next: (stats) => {
        const labels = stats.labels || [];
        const questions = stats.questions || [];
        const searches = stats.searches || [];
        const aiRequests = stats.aiRequests || [];
        const maxValue = Math.max(...questions, ...searches, ...aiRequests, 1);

        this.questionStats = labels.map((day, index) => ({
          day,
          values: [questions[index] || 0, searches[index] || 0, aiRequests[index] || 0].map(
            value => Number(((value / maxValue) * 100).toFixed(2))
          )
        }));

        this.questionStatsTotal = {
          questions: stats.totalQuestions || 0,
          searches: stats.totalSearches || 0,
          aiRequests: stats.totalAiRequests || 0
        };

        this.questionStatsLoading = false;
        this.cdr.markForCheck();
      },
      error: () => {
        this.questionStats = [];
        this.questionStatsError = 'Impossible de charger les statistiques de questions.';
        this.questionStatsLoading = false;
        this.cdr.markForCheck();
      }
    });
  }

  private loadVisitStats(): void {
    this.adminApiService.getHistory()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (items: HistoryRecord[]) => {
          const days = this.getRecentDays(7);
          const counts = this.countVisitsByDay(items, days);
          const maxCount = Math.max(...Object.values(counts), 1);

          this.visitSeries = [{ label: 'Visites', color: '#60a5fa' }];
          this.visitStats = days.map((day) => {
            const key = this.formatDayKey(day);
            const raw = counts[key] || 0;
            return {
              month: this.formatDayLabel(day),
              values: [Number(((raw / maxCount) * 100).toFixed(2))]
            };
          });

          this.cdr.markForCheck();
        },
        error: () => {
          this.visitStats = [];
          this.cdr.markForCheck();
        }
      });
  }

  private getRecentDays(days: number): Date[] {
    const result: Date[] = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const date = new Date(today);
      date.setDate(today.getDate() - offset);
      result.push(date);
    }

    return result;
  }

  private countVisitsByDay(items: HistoryRecord[], days: Date[]): Record<string, number> {
    const counts: Record<string, number> = {};
    days.forEach((day) => {
      counts[this.formatDayKey(day)] = 0;
    });

    items.forEach((item) => {
      if (!item?.visitedAt) return;
      const date = new Date(item.visitedAt);
      if (Number.isNaN(date.getTime())) return;
      const key = this.formatDayKey(date);
      if (counts[key] !== undefined) {
        counts[key] += 1;
      }
    });

    return counts;
  }

  private formatDayLabel(date: Date): string {
    return date
      .toLocaleDateString('fr-FR', { weekday: 'short' })
      .replace('.', '')
      .toUpperCase();
  }

  private formatDayKey(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private formatNumber(value: number): string {
    return value.toLocaleString('en-US');
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  private formatFileDate(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private initializeConversions(): void {
    const values = [24, 36, 28, 42, 38, 52, 46];
    this.conversionsMonths = ['Jan', 'Fev', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil'];
    this.buildConversionChart(values, 320, 120, 14);
  }

  private buildConversionChart(values: number[], width: number, height: number, padding: number): void {
    const min = Math.min(...values);
    const max = Math.max(...values);
    const range = max - min || 1;
    const stepX = values.length > 1 ? (width - padding * 2) / (values.length - 1) : 0;
    this.conversionsPoints = values.map((value, index) => {
      const x = padding + index * stepX;
      const normalized = (value - min) / range;
      const y = height - padding - normalized * (height - padding * 2);
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
    });

    this.conversionsLinePoints = this.conversionsPoints.map((point) => `${point.x},${point.y}`).join(' ');
    const areaPath = [
      `M ${this.conversionsPoints[0].x} ${height - padding}`,
      `L ${this.conversionsPoints.map((point) => `${point.x} ${point.y}`).join(' L ')}`,
      `L ${this.conversionsPoints[this.conversionsPoints.length - 1].x} ${height - padding}`,
      'Z'
    ];
    this.conversionsAreaPath = areaPath.join(' ');
  }

  private initializeActivityFeed(): void {
    this.activityFeed = [
      { icon: '🟢', label: 'Nouveau guide valide', time: 'Il y a 12 min' },
      { icon: '🟡', label: 'Signalement en attente', time: 'Il y a 34 min' },
      { icon: '🔵', label: 'Mise a jour des tarifs', time: 'Il y a 1h' },
      { icon: '🟣', label: 'Audit securite termine', time: 'Il y a 2h' }
    ];
  }

  private getActivityIcon(log: any): string {
    const kind = String(log?.kind || log?.type || '').toUpperCase();
    if (kind.includes('REVIEW')) return 'RV';
    if (kind.includes('FAVORITE')) return 'FV';
    if (kind.includes('HISTORY')) return 'HS';
    return 'SYS';
  }

  private updateMockPriorityReviews(): void {
    this.priorityReviews = [
      {
        avatar: 'MR',
        title: 'Mohamed Rhali',
        subtitle: 'Guide Touristique',
        stars: '★★★★★',
        timeLabel: 'Il y a 2h',
        comment: 'Excellente plateforme, très intuitive et complète. Les guides sont vraiment utiles !',
        tone: 'active'
      },
      {
        avatar: 'SB',
        title: 'Sophie Bernard',
        subtitle: 'Voyageur',
        stars: '★★★★',
        timeLabel: 'Hier',
        comment: 'Bonne expérience globale, mais quelques lenteurs lors du chargement des cartes.',
        tone: 'pending'
      },
      {
        avatar: 'AK',
        title: 'Amina Kaoui',
        subtitle: 'Hôtelier',
        stars: '★★★',
        timeLabel: 'Il y a 3j',
        comment: 'Besoin de plus de filtres de recherche pour les établissements. Important pour notre activité.',
        tone: 'risk'
      }
    ];
  }

  private updateMockWatchlist(): void {
    this.watchlistRows = [
      {
        account: 'Mohamed Rhali',
        subtitle: 'guide_rhali@example.com',
        roles: 'Guide, Admin',
        reviews: '127',
        health: 'Excellent',
        lastActivity: 'Il y a 2m',
        healthTone: 'active'
      },
      {
        account: 'Sophie Bernard',
        subtitle: 'sophie.b@example.com',
        roles: 'Voyageur',
        reviews: '45',
        health: 'Bon',
        lastActivity: 'Il y a 1h',
        healthTone: 'active'
      },
      {
        account: 'Amina Kaoui',
        subtitle: 'amina.kaoui@example.com',
        roles: 'Hôtelier',
        reviews: '89',
        health: 'À surveiller',
        lastActivity: 'Il y a 3h',
        healthTone: 'pending'
      }
    ];
  }

  private initializeNewsItems(): void {
    this.newsItems = [
      {
        title: 'Nouvelle fonctionnalité: Cartes interactives',
        content: 'Découvrez la nouvelle interface de cartographie avec filtres avancés et visualisation en temps réel.',
        category: 'feature',
        date: 'Aujourd\'hui',
        author: 'Équipe Produit'
      },
      {
        title: 'Maintenance programmée',
        content: 'Les serveurs seront en maintenance le 25 avril de 2h à 4h. Nous nous excusons pour le désagrément.',
        category: 'maintenance',
        date: 'Demain',
        author: 'Équipe Infra'
      },
      {
        title: 'Alerte: Activité suspecte détectée',
        content: 'Nous avons détecté une tentative d\'accès non autorisée. Vos données sont sécurisées.',
        category: 'alert',
        date: 'Aujourd\'hui',
        author: 'Équipe Sécurité'
      },
      {
        title: 'Mise à jour de sécurité disponible',
        content: 'Version 2.1.0 publiée avec corrections de sécurité critiques. Mise à jour recommandée.',
        category: 'update',
        date: 'Hier',
        author: 'Équipe DevOps'
      }
    ];
  }

  trackById(index: number, item: any): any {
    return item.id || index;
  }

  statusClass(tone: 'active' | 'pending' | 'risk' | string | undefined): string {
    const classMap: Record<string, string> = {
      active: 'is-active',
      pending: 'is-pending',
      risk: 'is-risk',
      'Actif': 'is-active',
      'Inactif': 'is-pending'
    };
    return classMap[tone || 'active'] || 'is-active';
  }

  trendClass(tone: 'active' | 'pending' | 'risk' | string | undefined): string {
    const classMap: Record<string, string> = {
      active: 'is-up',
      pending: 'is-neutral',
      risk: 'is-down'
    };
    return classMap[tone || 'active'] || 'is-up';
  }
}
