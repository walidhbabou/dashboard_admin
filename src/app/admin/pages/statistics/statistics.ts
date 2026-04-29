import { CommonModule, isPlatformBrowser } from '@angular/common';
import { ChangeDetectorRef, Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { AdminApiService, AdminUser, HistoryRecord, ReviewRecord } from '../../admin-api.service';

interface StatCard {
  id: number;
  title: string;
  value: string;
  delta: string;
  trend: number[];
}

interface ChartLegendItem {
  label: string;
  value: string;
  color: string;
}

interface ChartPoint {
  x: number;
  y: number;
}

interface ChartGeometry {
  linePath: string;
  areaPath: string;
  lastPoint: ChartPoint;
}

interface ParsedHistoryRecord extends HistoryRecord {
  visitedAtDate: Date;
}

interface LineChartData {
  title: string;
  chip: string;
  summary: string;
  detailLeft: string;
  detailRight: string;
  projectedPath: string;
  projectedAreaPath: string;
  actualPath: string;
  actualAreaPath: string;
  projectedEndX: number;
  projectedEndY: number;
  actualEndX: number;
  actualEndY: number;
  legend: ChartLegendItem[];
}

interface DonutSegment {
  label: string;
  value: number;
  share: number;
  color: string;
  start: number;
  end: number;
}

interface DonutChartData {
  title: string;
  chip: string;
  summary: string;
  detailLeft: string;
  detailRight: string;
  centerValue: string;
  centerLabel: string;
  ringStyle: string;
  legend: ChartLegendItem[];
}

@Component({
  selector: 'app-statistics',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './statistics.html',
  styleUrl: './statistics.scss',
})
export class Statistics implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly changeDetectorRef = inject(ChangeDetectorRef);
  protected stats: StatCard[] = [];
  protected lineChart: LineChartData;
  protected donutChart: DonutChartData;
  protected loading = false;
  protected exportingPdf = false;
  protected errorMessage = '';
  protected readonly lineGridRows = [32, 78, 124, 170, 216];
  protected readonly lineGridColumns = [72, 164, 256, 348, 440, 532, 624, 716, 808];

  constructor(private readonly adminApiService: AdminApiService) {
    this.lineChart = this.buildPlaceholderLineChart();
    this.donutChart = this.buildPlaceholderDonutChart();
  }

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    void this.loadStats();
  }

  protected async loadStats(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    try {
      const [users, reviews, history] = await Promise.all([
        firstValueFrom(this.adminApiService.getUsers()),
        firstValueFrom(this.adminApiService.getReviews()),
        firstValueFrom(this.adminApiService.getHistory()),
      ]);

      this.stats = this.buildStats(users, reviews, history);
      this.lineChart = this.buildLineChart(history);
      this.donutChart = this.buildDonutChart(history);
    } catch (error) {
        this.errorMessage = error instanceof Error ? error.message : 'Impossible de charger les statistiques.';
      this.stats = [];
      this.lineChart = this.buildPlaceholderLineChart();
      this.donutChart = this.buildPlaceholderDonutChart();
    } finally {
      this.loading = false;
      this.changeDetectorRef.detectChanges();
    }
  }

  protected trackById(_: number, item: StatCard): number {
    return item.id;
  }

  protected exportStatisticsPdf(): void {
    if (!isPlatformBrowser(this.platformId) || this.exportingPdf) {
      return;
    }

    this.exportingPdf = true;
    this.adminApiService.exportStatisticsPdf().subscribe({
      next: (blob) => {
        this.downloadBlob(blob, `statistics-report-${this.formatFileDate()}.pdf`);
        this.exportingPdf = false;
        this.changeDetectorRef.detectChanges();
      },
      error: (error: Error) => {
        this.errorMessage = error?.message || 'Erreur lors de l\'export PDF des statistiques.';
        this.exportingPdf = false;
        this.changeDetectorRef.detectChanges();
      }
    });
  }

  private buildStats(users: AdminUser[], reviews: ReviewRecord[], history: HistoryRecord[]): StatCard[] {
    const totalUsers = users.length;
    const activeUsers = users.filter((user) => user.enabled).length;
    const inactiveUsers = Math.max(0, totalUsers - activeUsers);
    const reviewsCount = reviews.length;
    const averageRating = reviewsCount > 0 ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviewsCount : 0;
    const activityEvents = history.length;
    const activeUserRate = totalUsers > 0 ? Math.round((activeUsers / totalUsers) * 100) : 0;
    const uniqueActiveUsers = new Set(history.map((entry) => entry.userId)).size;

    return [
      {
        id: 1,
          title: "Taille de l'audience",
        value: this.formatNumber(totalUsers),
          delta: `${activeUserRate}% de part active`,
        trend: this.buildTrend(totalUsers, activeUsers),
      },
      {
        id: 2,
          title: 'Part active',
        value: this.formatNumber(activeUsers),
          delta: `${this.formatNumber(inactiveUsers)} inactifs`,
        trend: this.buildTrend(activeUsers, totalUsers),
      },
      {
        id: 3,
          title: 'Rythme des avis',
        value: this.formatNumber(reviewsCount),
          delta: `${averageRating.toFixed(1)}/5 en moyenne`,
        trend: this.buildTrend(reviewsCount, Math.round(averageRating * 10)),
      },
      {
        id: 4,
          title: 'Densité des événements',
        value: this.formatNumber(activityEvents),
          delta: `${this.formatNumber(uniqueActiveUsers)} contributeurs`,
        trend: this.buildTrend(activityEvents, uniqueActiveUsers),
      },
    ];
  }

  private buildTrend(primaryValue: number, secondaryValue: number): number[] {
    const safePrimary = Math.max(primaryValue, 1);
    const safeSecondary = Math.max(secondaryValue, 1);
    const anchors = [0.42, 0.56, 0.64, 0.78, 0.9, 1];

    return anchors.map((anchor, index) => {
      const offset = (safeSecondary % (index + 3)) + (index % 2 === 0 ? 1 : 0);
      return Math.max(4, Math.min(24, Math.round((safePrimary * anchor) / 2) + offset));
    });
  }

  private buildLineChart(history: HistoryRecord[]): LineChartData {
    const parsedHistory = this.parseHistory(history);
    const { counts, labels } = this.buildWeeklyBuckets(parsedHistory, 12);
    const projectedCounts = this.buildProjectedSeries(counts);
    const totalEvents = counts.reduce((sum, value) => sum + value, 0);
    const projectedTotal = projectedCounts.reduce((sum, value) => sum + value, 0);
    const maxValue = Math.max(...counts, ...projectedCounts, 1);
    const actualGeometry = this.buildSeriesGeometry(counts, maxValue);
    const projectedGeometry = this.buildSeriesGeometry(projectedCounts, maxValue);
    const peakValue = Math.max(...counts);
    const peakLabel = peakValue > 0 ? labels[counts.indexOf(peakValue)] : '';
    const averageWeekly = counts.length > 0 ? totalEvents / counts.length : 0;

    return {
        title: "Profil d'activité hebdomadaire",
        chip: '12 semaines glissantes',
        summary: totalEvents > 0 ? `${this.formatNumber(totalEvents)} actions cartographiées` : "En attente des données d'activité",
        detailLeft: peakLabel ? `Semaine de pic ${peakLabel}` : 'Pas encore de pic',
        detailRight: totalEvents > 0 ? `Moyenne ${averageWeekly.toFixed(1)} / semaine` : 'Aucun événement enregistré',
      projectedPath: projectedGeometry.linePath,
      projectedAreaPath: projectedGeometry.areaPath,
      actualPath: actualGeometry.linePath,
      actualAreaPath: actualGeometry.areaPath,
      projectedEndX: projectedGeometry.lastPoint.x,
      projectedEndY: projectedGeometry.lastPoint.y,
      actualEndX: actualGeometry.lastPoint.x,
      actualEndY: actualGeometry.lastPoint.y,
      legend: [
        {
            label: 'Projeté',
            value: `${this.formatNumber(projectedTotal)} estimés`,
          color: '#f59e0b',
        },
        {
            label: 'Réel',
            value: `${this.formatNumber(totalEvents)} événements`,
          color: '#1d4ed8',
        },
      ],
    };
  }

  private buildDonutChart(history: HistoryRecord[]): DonutChartData {
    const parsedHistory = this.parseHistory(history);
    const referenceDate = parsedHistory.length > 0 ? this.startOfDay(new Date(Math.max(...parsedHistory.map((record) => record.visitedAtDate.getTime())))) : this.startOfDay(new Date());
    const windowStart = new Date(referenceDate);
    windowStart.setDate(referenceDate.getDate() - 29);

    const recentRecords = parsedHistory.filter((record) => record.visitedAtDate >= windowStart && record.visitedAtDate <= referenceDate);
    const focusRecords = recentRecords.length > 0 ? recentRecords : parsedHistory;

    if (focusRecords.length === 0) {
      return this.buildPlaceholderDonutChart();
    }

    const actionCounts = new Map<string, number>();

    for (const record of focusRecords) {
      const label = this.formatActionLabel(record.action);
      actionCounts.set(label, (actionCounts.get(label) ?? 0) + 1);
    }

    const sortedEntries = [...actionCounts.entries()].sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]));
    const topEntries: Array<[string, number]> = sortedEntries.slice(0, 4);

    if (sortedEntries.length > 4) {
      const otherValue = sortedEntries.slice(4).reduce((sum, [, value]) => sum + value, 0);
        topEntries.push(['Autre', otherValue]);
    }

    const total = topEntries.reduce((sum, [, value]) => sum + value, 0);

    if (total === 0) {
      return this.buildPlaceholderDonutChart();
    }

    const palette = ['#1d4ed8', '#f59e0b', '#0ea5e9', '#7c3aed', '#10b981'];
    let currentAngle = -90;

    const segments = topEntries.map(([label, value], index) => {
      const share = value / total;
      const sweep = share * 360;
      const segment: DonutSegment = {
        label,
        value,
        share,
        color: palette[index % palette.length],
        start: currentAngle,
        end: currentAngle + sweep,
      };
      currentAngle += sweep;
      return segment;
    });

    const dominant = segments[0];

    return {
        title: 'Répartition des actions',
        chip: recentRecords.length > 0 ? '30 derniers jours' : 'Toute la période',
        summary: `${this.formatNumber(total)} actions suivies`,
      detailLeft: `${this.formatNumber(dominant.value)} ${dominant.label.toLowerCase()}`,
        detailRight: recentRecords.length > 0 ? `${this.formatNumber(recentRecords.length)} enregistrements sur 30 jours` : 'Répartition globale',
      centerValue: `${Math.round(dominant.share * 100)}%`,
      centerLabel: dominant.label,
      ringStyle: `conic-gradient(${segments.map((segment) => `${segment.color} ${segment.start}deg ${segment.end}deg`).join(', ')})`,
      legend: segments.map((segment) => ({
        label: segment.label,
        value: `${this.formatNumber(segment.value)} · ${Math.round(segment.share * 100)}%`,
        color: segment.color,
      })),
    };
  }

  private buildPlaceholderLineChart(): LineChartData {
    const geometry = this.buildSeriesGeometry(new Array(12).fill(0), 1);

    return {
        title: "Profil d'activité hebdomadaire",
        chip: '12 semaines glissantes',
        summary: 'En attente des données backend',
        detailLeft: 'Pas encore de pic',
        detailRight: 'Moyenne 0 / semaine',
      projectedPath: geometry.linePath,
      projectedAreaPath: geometry.areaPath,
      actualPath: geometry.linePath,
      actualAreaPath: geometry.areaPath,
      projectedEndX: geometry.lastPoint.x,
      projectedEndY: geometry.lastPoint.y,
      actualEndX: geometry.lastPoint.x,
      actualEndY: geometry.lastPoint.y,
      legend: [
        {
            label: 'Projeté',
            value: '0 estimé',
          color: '#f59e0b',
        },
        {
            label: 'Réel',
            value: '0 événement',
          color: '#1d4ed8',
        },
      ],
    };
  }

  private buildPlaceholderDonutChart(): DonutChartData {
    return {
        title: 'Répartition des actions',
        chip: '30 derniers jours',
        summary: 'En attente des données backend',
        detailLeft: '0 enregistrement',
        detailRight: '0 canal',
      centerValue: '0%',
        centerLabel: 'Aucune activité',
      ringStyle: 'conic-gradient(#cbd5e1 0deg 360deg)',
      legend: [
        {
            label: 'Aucune activité',
          value: '0 · 100%',
          color: '#cbd5e1',
        },
      ],
    };
  }

  private buildWeeklyBuckets(records: ParsedHistoryRecord[], bucketCount: number): { counts: number[]; labels: string[] } {
    const counts = new Array(bucketCount).fill(0);
    const referenceDate = records.length > 0 ? this.startOfWeek(new Date(Math.max(...records.map((record) => record.visitedAtDate.getTime())))) : this.startOfWeek(new Date());
    const startDate = new Date(referenceDate);
    startDate.setDate(referenceDate.getDate() - (bucketCount - 1) * 7);

    for (const record of records) {
      const week = this.startOfWeek(record.visitedAtDate);
      const offset = Math.floor((week.getTime() - startDate.getTime()) / 604_800_000);

      if (offset < 0 || offset >= bucketCount) {
        continue;
      }

      counts[offset] += 1;
    }

    const labels = counts.map((_, index) => {
      const week = new Date(startDate);
      week.setDate(startDate.getDate() + index * 7);
        return week.toLocaleDateString('fr-FR', { month: 'short', day: 'numeric' });
    });

    return { counts, labels };
  }

  private buildProjectedSeries(values: number[]): number[] {
    if (values.every((value) => value === 0)) {
      return values.slice();
    }

    return values.map((value, index, series) => {
      const windowStart = Math.max(0, index - 2);
      const window = series.slice(windowStart, index + 1);
      const windowAverage = window.reduce((sum, current) => sum + current, 0) / window.length;
      const trend = index > 0 ? value - series[index - 1] : 0;

      return Math.max(0, Math.round(windowAverage + Math.max(trend, 0) * 0.4 + Math.max(windowAverage * 0.08, 1)));
    });
  }

  private buildSeriesGeometry(values: number[], maxValue: number): ChartGeometry {
    const width = 900;
    const height = 260;
    const padding = {
      top: 28,
      right: 28,
      bottom: 34,
      left: 28,
    };
    const innerWidth = width - padding.left - padding.right;
    const innerHeight = height - padding.top - padding.bottom;
    const baselineY = padding.top + innerHeight;
    const safeMaxValue = Math.max(maxValue, 1);
    const points = values.map((value, index) => {
      const x = padding.left + (innerWidth * index) / Math.max(values.length - 1, 1);
      const y = baselineY - (value / safeMaxValue) * innerHeight;
      return { x, y };
    });
    const linePath = this.createSmoothPath(points);
    const areaPath = `${linePath} L ${points[points.length - 1].x} ${baselineY} L ${points[0].x} ${baselineY} Z`;

    return {
      linePath,
      areaPath,
      lastPoint: points[points.length - 1],
    };
  }

  private createSmoothPath(points: ChartPoint[]): string {
    if (points.length === 0) {
      return '';
    }

    if (points.length === 1) {
      return `M ${points[0].x} ${points[0].y}`;
    }

    let path = `M ${points[0].x} ${points[0].y}`;

    for (let index = 0; index < points.length - 1; index += 1) {
      const current = points[index];
      const next = points[index + 1];
      const controlX = (current.x + next.x) / 2;
      path += ` C ${controlX} ${current.y}, ${controlX} ${next.y}, ${next.x} ${next.y}`;
    }

    return path;
  }

  private parseHistory(history: HistoryRecord[]): ParsedHistoryRecord[] {
    return history
      .map((record) => ({
        ...record,
        visitedAtDate: new Date(record.visitedAt),
      }))
      .filter((record) => !Number.isNaN(record.visitedAtDate.getTime()));
  }

  private startOfWeek(date: Date): Date {
    const day = this.startOfDay(date);
    const offset = (day.getDay() + 6) % 7;
    day.setDate(day.getDate() - offset);
    return day;
  }

  private startOfDay(date: Date): Date {
    const day = new Date(date);
    day.setHours(0, 0, 0, 0);
    return day;
  }

  private formatActionLabel(action: string): string {
    return action
      .replace(/_/g, ' ')
      .trim()
      .toLowerCase()
      .split(' ')
      .filter((part) => part.length > 0)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }

  private formatNumber(value: number): string {
      return new Intl.NumberFormat('fr-FR').format(value);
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
}
