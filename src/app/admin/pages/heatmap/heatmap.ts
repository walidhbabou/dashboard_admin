import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, PLATFORM_ID, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { environment } from '../../../../environments/environment';

type PlaceCategory = 'Tous' | 'Restaurants' | 'Cafes' | 'Hotels' | 'Attractions';
type ZoneCategory = Exclude<PlaceCategory, 'Tous'>;

interface HeatZone {
  id: string;
  label: string;
  lat: number;
  lng: number;
  values: Record<ZoneCategory, number[]>;
}

@Component({
  selector: 'app-heatmap',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './heatmap.html',
  styleUrl: './heatmap.scss',
})
export class Heatmap implements AfterViewInit, OnDestroy {
  private static googleMapsLoader: Promise<void> | null = null;
  private readonly platformId = inject(PLATFORM_ID);
  private mapInstance: any | null = null;
  private mapCircles: any[] = [];
  private mapMarkers: any[] = [];

  @ViewChild('googleMapContainer') private readonly googleMapContainer?: ElementRef<HTMLDivElement>;

  protected mapError = '';
  protected readonly categories: PlaceCategory[] = ['Tous', 'Restaurants', 'Cafes', 'Hotels', 'Attractions'];
  protected readonly hourSlots = ['06h', '09h', '12h', '15h', '18h', '21h'];
  protected selectedCategory: PlaceCategory = 'Tous';
  protected selectedHour = '12h';

  protected readonly zones: HeatZone[] = [
    {
      id: 'medina',
      label: 'Medina',
      lat: 31.6295,
      lng: -7.9811,
      values: {
        Restaurants: [28, 42, 88, 71, 94, 52],
        Cafes: [18, 35, 59, 63, 74, 41],
        Hotels: [16, 27, 48, 57, 62, 36],
        Attractions: [22, 38, 66, 72, 58, 31],
      },
    },
    {
      id: 'gueliz',
      label: 'Gueliz',
      lat: 31.6347,
      lng: -8.0097,
      values: {
        Restaurants: [20, 39, 72, 68, 86, 47],
        Cafes: [21, 40, 61, 70, 80, 45],
        Hotels: [14, 23, 44, 54, 60, 34],
        Attractions: [17, 29, 51, 58, 49, 27],
      },
    },
    {
      id: 'hivernage',
      label: 'Hivernage',
      lat: 31.6214,
      lng: -8.0123,
      values: {
        Restaurants: [24, 34, 64, 62, 81, 44],
        Cafes: [15, 29, 50, 57, 68, 38],
        Hotels: [19, 33, 57, 65, 76, 49],
        Attractions: [12, 24, 40, 46, 37, 22],
      },
    },
    {
      id: 'palmeraie',
      label: 'Palmeraie',
      lat: 31.6666,
      lng: -7.9561,
      values: {
        Restaurants: [12, 21, 47, 55, 63, 35],
        Cafes: [10, 18, 36, 44, 57, 31],
        Hotels: [20, 31, 52, 61, 73, 46],
        Attractions: [14, 25, 49, 59, 64, 39],
      },
    },
  ];

  protected get selectedHourIndex(): number {
    return this.hourSlots.indexOf(this.selectedHour);
  }

  protected get averageForSelectedHour(): number {
    const values = this.zones.map((zone) => this.getValue(zone, this.selectedHourIndex));
    return values.length === 0 ? 0 : Math.round(values.reduce((sum, current) => sum + current, 0) / values.length);
  }

  protected get peakZoneForSelectedHour(): string {
    let peakZone = this.zones[0];
    for (const zone of this.zones) {
      if (this.getValue(zone, this.selectedHourIndex) > this.getValue(peakZone, this.selectedHourIndex)) {
        peakZone = zone;
      }
    }
    return peakZone.label;
  }

  public async ngAfterViewInit(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }
    await this.initializeGoogleMap();
  }

  public ngOnDestroy(): void {
    this.clearMapOverlays();
  }

  protected async onFilterChange(): Promise<void> {
    if (!this.mapInstance) {
      return;
    }
    this.renderHeatCircles();
  }

  protected getValue(zone: HeatZone, hourIndex: number): number {
    if (this.selectedCategory === 'Tous') {
      const categoryKeys = Object.keys(zone.values) as ZoneCategory[];
      const total = categoryKeys.reduce((sum, key) => sum + (zone.values[key][hourIndex] ?? 0), 0);
      return Math.round(total / categoryKeys.length);
    }
    return zone.values[this.selectedCategory][hourIndex] ?? 0;
  }

  private async initializeGoogleMap(): Promise<void> {
    const apiKey = (environment as { googleMapsApiKey?: string }).googleMapsApiKey?.trim();
    if (!apiKey) {
      this.mapError = 'Google Maps API key manquante. Ajoute-la dans environment.googleMapsApiKey.';
      return;
    }
    if (!this.googleMapContainer?.nativeElement) {
      this.mapError = 'Conteneur Google Map introuvable.';
      return;
    }

    try {
      await this.loadGoogleMapsScript(apiKey);
      const googleObject = (window as any).google;
      this.mapInstance = new googleObject.maps.Map(this.googleMapContainer.nativeElement, {
        center: { lat: 31.6295, lng: -7.9811 },
        zoom: 12,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
      });
      this.renderHeatCircles();
    } catch {
      this.mapError = 'Impossible de charger Google Maps. Verifie la cle API et les autorisations.';
    }
  }

  private loadGoogleMapsScript(apiKey: string): Promise<void> {
    const googleObject = (window as any).google;
    if (googleObject?.maps) {
      return Promise.resolve();
    }
    if (Heatmap.googleMapsLoader) {
      return Heatmap.googleMapsLoader;
    }

    Heatmap.googleMapsLoader = new Promise<void>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}`;
      script.async = true;
      script.defer = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('maps-load-error'));
      document.head.appendChild(script);
    });

    return Heatmap.googleMapsLoader;
  }

  private renderHeatCircles(): void {
    if (!this.mapInstance) {
      return;
    }

    const googleObject = (window as any).google;
    this.clearMapOverlays();

    for (const zone of this.zones) {
      const value = this.getValue(zone, this.selectedHourIndex);
      const color = this.getColorByIntensity(value);

      const circle = new googleObject.maps.Circle({
        strokeColor: color,
        strokeOpacity: 0.8,
        strokeWeight: 1.6,
        fillColor: color,
        fillOpacity: 0.25,
        map: this.mapInstance,
        center: { lat: zone.lat, lng: zone.lng },
        radius: 150 + value * 10,
      });
      this.mapCircles.push(circle);

      const marker = new googleObject.maps.Marker({
        map: this.mapInstance,
        position: { lat: zone.lat, lng: zone.lng },
        title: `${zone.label}: ${value}%`,
      });
      this.mapMarkers.push(marker);
    }
  }

  private clearMapOverlays(): void {
    for (const circle of this.mapCircles) {
      circle.setMap(null);
    }
    for (const marker of this.mapMarkers) {
      marker.setMap(null);
    }
    this.mapCircles = [];
    this.mapMarkers = [];
  }

  private getColorByIntensity(value: number): string {
    if (value >= 80) {
      return '#dc2626';
    }
    if (value >= 60) {
      return '#f97316';
    }
    if (value >= 40) {
      return '#eab308';
    }
    if (value >= 20) {
      return '#22c55e';
    }
    return '#38bdf8';
  }
}
