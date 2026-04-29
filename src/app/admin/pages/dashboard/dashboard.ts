import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserService } from '../../../core/services/user.service';
import { PlaceService } from '../../../core/services/place.service';
import { FavoriteService } from '../../../core/services/favorite.service';
import { SearchAnalyticsService } from '../../../core/services/search-analytics.service';
import { User } from '../../../core/models/user.model';
import { forkJoin, of } from 'rxjs';
import { catchError, map } from 'rxjs/operators';

interface SummaryCard {
  label: string;
  value: string;
  delta: string;
  icon: string;
  tone: string;
}

interface VisitSeries {
  label: string;
  color: string;
}

interface VisitStatsRow {
  month: string;
  values: number[];
}

interface TrafficSource {
  label: string;
  value: number;
  count: string;
  color: string;
}

interface TopSearchItem {
  label: string;
  views: string;
  delta: string;
}

interface ActivityItem {
  label: string;
  time: string;
  icon: string;
}

interface SearchSeries {
  label: string;
  color: string;
}

interface SearchStatRow {
  day: string;
  values: number[];
}

interface SparkPoint {
  x: number;
  y: number;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss']
})
export class Dashboard implements OnInit {
  private readonly userService = inject(UserService);
  private readonly placeService = inject(PlaceService);
  private readonly favoriteService = inject(FavoriteService);
  private readonly searchAnalyticsService = inject(SearchAnalyticsService);

  loading = false;
  errorMessage = '';
  lastUpdatedLabel = 'il y a 5 min';
  exportingPdf = false;

  summaryCards: SummaryCard[] = [
    {
      label: 'Visites totales',
      value: '24,875',
      delta: '12.5% vs Juin',
      icon: 'VT',
      tone: 'is-blue'
    },
    {
      label: 'Conversions',
      value: '3,247',
      delta: '8.2% vs Juin',
      icon: 'CV',
      tone: 'is-purple'
    },
    {
      label: 'Taux de conversion',
      value: '13.06%',
      delta: '4.1% vs Juin',
      icon: 'TC',
      tone: 'is-mint'
    },
    {
      label: 'Pages vues',
      value: '78,947',
      delta: '7.6% vs Juin',
      icon: 'PV',
      tone: 'is-peach'
    }
  ];

  visitSeries: VisitSeries[] = [
    { label: 'CH', color: '#8b7bff' },
    { label: 'US', color: '#5bb4ff' },
    { label: 'UK', color: '#ff7ab6' }
  ];

  visitStats: VisitStatsRow[] = [
    { month: 'JAN', values: [68, 78, 58] },
    { month: 'FEB', values: [72, 66, 56] },
    { month: 'MAR', values: [62, 54, 48] },
    { month: 'APR', values: [84, 68, 58] },
    { month: 'MAY', values: [76, 62, 56] },
    { month: 'JUN', values: [74, 60, 52] },
    { month: 'JUL', values: [82, 70, 56] }
  ];

  trafficSources: TrafficSource[] = [
    { label: 'Organic Search', value: 55, count: '13,681', color: '#5b8df9' },
    { label: 'Referral', value: 25, count: '6,219', color: '#34c38f' },
    { label: 'Social Media', value: 20, count: '4,975', color: '#ff6fa3' }
  ];

  trafficGradient = '';
  totalVisits = '24,875';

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

  activityFeed: ActivityItem[] = [
    { label: 'Nouvel utilisateur inscrit', time: 'il y a 5 min', icon: 'NU' },
    { label: 'Avis laisse par Client satisfait', time: 'il y a 15 min', icon: 'AV' },
    { label: 'Nouveau compte cree', time: 'il y a 1 h', icon: 'NC' },
    { label: 'Campagne marketing lancee', time: 'il y a 2 h', icon: 'MK' },
    { label: 'Rapport genere', time: 'il y a 3 h', icon: 'RP' }
  ];

  conversionsMonths = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL'];
  conversionsSeries = [1200, 1800, 2100, 2800, 3200, 2400, 3600];
  conversionsLinePoints = '';
  conversionsAreaPath = '';
  conversionsPoints: SparkPoint[] = [];

  ngOnInit(): void {
    this.buildTrafficGradient();
    this.buildSparkline();
    this.loadDashboard();
    this.loadTopSearches();
    this.loadQuestionStats();
  }

  loadDashboard(): void {
    this.loading = true;
    this.errorMessage = '';

    this.userService.getAllUsers().subscribe({
      next: (users: User[]) => {
        const activeUsers = users.filter(user => user.enabled).length;
        this.summaryCards = this.summaryCards.map(card => {
          if (card.label === 'Visites totales') {
            return { ...card, value: this.formatNumber(users.length * 512 + 1875) };
          }

          if (card.label === 'Pages vues') {
            return { ...card, value: this.formatNumber(users.length * 1800 + 78947) };
          }

          if (card.label === 'Conversions') {
            return { ...card, value: this.formatNumber(activeUsers * 42 + 3247) };
          }

          return card;
        });
      },
      error: () => {
        this.errorMessage = 'Impossible de charger les statistiques utilisateurs.';
      }
    });

    this.placeService.getAllPlaces().subscribe({
      next: (response) => {
        const placesCount = response.count || response.places?.length || 0;
        this.totalVisits = this.formatNumber(placesCount * 1200 + 24875);
        this.lastUpdatedLabel = 'a l\'instant';
        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'Impossible de charger les statistiques des lieux.';
        this.loading = false;
      }
    });
  }

  loadTopSearches(): void {
    this.topSearchesLoading = true;
    this.topSearchesError = '';

    this.favoriteService.getTopFavorites(5).subscribe({
      next: (favorites) => {
        if (!favorites?.length) {
          this.topSearches = [];
          this.topSearchesLoading = false;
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
          },
          error: () => {
            this.topSearches = [];
            this.topSearchesError = 'Impossible de charger les details des lieux.';
            this.topSearchesLoading = false;
          }
        });
      },
      error: () => {
        this.topSearches = [];
        this.topSearchesError = 'Impossible de charger les top recherches.';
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
        const maxValue = Math.max(...questions, ...searches, ...aiRequests, 1);

        this.questionStats = labels.map((day, index) => ({
          day,
          values: [questions[index] || 0, searches[index] || 0, aiRequests[index] || 0].map(
            (value) => Number(((value / maxValue) * 100).toFixed(2)),
          ),
        }));

        this.questionStatsLoading = false;
      },
      error: () => {
        this.questionStats = [];
        this.questionStatsError = 'Impossible de charger les statistiques de questions.';
        this.questionStatsLoading = false;
      }
    });
  }

  exportDashboardPdf(): void {
    if (this.exportingPdf) {
      return;
    }

    this.exportingPdf = true;

    if (typeof window === 'undefined') {
      this.errorMessage = 'Export PDF indisponible dans ce contexte.';
      this.exportingPdf = false;
      return;
    }

    window.print();
    setTimeout(() => {
      this.exportingPdf = false;
    }, 400);
  }

  private buildTrafficGradient(): void {
    const segments: string[] = [];
    let current = 0;

    this.trafficSources.forEach(source => {
      const end = current + source.value;
      segments.push(`${source.color} ${current}% ${end}%`);
      current = end;
    });

    this.trafficGradient = `conic-gradient(${segments.join(', ')})`;
  }

  private buildSparkline(): void {
    const width = 320;
    const height = 120;
    const padding = 10;
    const max = Math.max(...this.conversionsSeries);
    const min = Math.min(...this.conversionsSeries);
    const range = max - min || 1;

    this.conversionsPoints = this.conversionsSeries.map((value, index) => {
      const x = padding + (index / (this.conversionsSeries.length - 1)) * (width - padding * 2);
      const y = height - padding - ((value - min) / range) * (height - padding * 2);
      return { x: Number(x.toFixed(2)), y: Number(y.toFixed(2)) };
    });

    this.conversionsLinePoints = this.conversionsPoints
      .map(point => `${point.x},${point.y}`)
      .join(' ');

    const areaStart = `M ${this.conversionsPoints[0].x} ${height - padding}`;
    const areaLine = `L ${this.conversionsLinePoints.replace(/ /g, ' L ')}`;
    const areaEnd = `L ${this.conversionsPoints[this.conversionsPoints.length - 1].x} ${height - padding} Z`;
    this.conversionsAreaPath = `${areaStart} ${areaLine} ${areaEnd}`;
  }

  private formatNumber(value: number): string {
    return value.toLocaleString('en-US');
  }
}
