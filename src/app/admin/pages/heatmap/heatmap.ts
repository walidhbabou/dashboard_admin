import { CommonModule, isPlatformBrowser } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, OnDestroy, PLATFORM_ID, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { AdminApiService, AdminHeatmapZone } from '../../admin-api.service';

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
  private readonly platformId = inject(PLATFORM_ID);
  private readonly cdr = inject(ChangeDetectorRef);
  private mapInstance: any = null;
  private mapLayers: any[] = [];

  @ViewChild('mapContainer') private readonly mapContainer?: ElementRef<HTMLDivElement>;

  protected mapError = '';
  protected dataError = '';
  protected loading = false;
  protected readonly categories: PlaceCategory[] = ['Tous', 'Restaurants', 'Cafes', 'Hotels', 'Attractions'];
  protected readonly hourSlots = ['06h', '09h', '12h', '15h', '18h', '21h'];
  protected selectedCategory: PlaceCategory = 'Tous';
  protected selectedHour = '12h';
  protected zones: HeatZone[] = [];

  constructor(private readonly adminApiService: AdminApiService) {}

  protected get selectedHourIndex(): number {
    return this.hourSlots.indexOf(this.selectedHour);
  }

  protected get averageForSelectedHour(): number {
    if (!this.zones.length) return 0;
    const vals = this.zones.map(z => this.getValue(z, this.selectedHourIndex));
    return Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
  }

  protected get peakZoneForSelectedHour(): string {
    if (!this.zones.length) return '—';
    let peak = this.zones[0];
    for (const z of this.zones) {
      if (this.getValue(z, this.selectedHourIndex) > this.getValue(peak, this.selectedHourIndex)) {
        peak = z;
      }
    }
    return peak.label;
  }

  async ngAfterViewInit(): Promise<void> {
    if (!isPlatformBrowser(this.platformId)) return;
    await new Promise<void>(resolve => setTimeout(resolve));
    await this.loadHeatmapZones();
    this.cdr.detectChanges();
    await this.initLeaflet();
  }

  ngOnDestroy(): void {
    this.clearLayers();
    if (this.mapInstance) {
      this.mapInstance.remove();
      this.mapInstance = null;
    }
  }

  protected async onFilterChange(): Promise<void> {
    await this.loadHeatmapZones();
    if (this.mapInstance) {
      this.renderCircles();
    }
  }

  protected getValue(zone: HeatZone, hourIndex: number): number {
    if (this.selectedCategory === 'Tous') {
      const keys = Object.keys(zone.values) as ZoneCategory[];
      const total = keys.reduce((s, k) => s + (zone.values[k][hourIndex] ?? 0), 0);
      return Math.round(total / keys.length);
    }
    return zone.values[this.selectedCategory]?.[hourIndex] ?? 0;
  }

  private async initLeaflet(): Promise<void> {
    const el = this.mapContainer?.nativeElement;
    if (!el) {
      this.mapError = 'Conteneur carte introuvable.';
      return;
    }

    try {
      const L = await import('leaflet');

      // Fix default marker icons
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });

      this.mapInstance = L.map(el, {
        center: [31.6295, -7.9811],
        zoom: 12,
        zoomControl: true,
      });

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(this.mapInstance);

      if (this.zones.length > 0) {
        this.renderCircles();
      }
    } catch (e) {
      this.mapError = 'Impossible de charger la carte. Vérifiez votre connexion.';
      this.cdr.detectChanges();
    }
  }

  private async loadHeatmapZones(): Promise<void> {
    this.loading = true;
    this.dataError = '';
    try {
      const cat = this.selectedCategory === 'Tous' ? undefined : this.selectedCategory;
      const zones = await firstValueFrom(this.adminApiService.getHeatmapZones(cat, this.selectedHour));
      this.zones = zones.map(z => this.mapZone(z));
    } catch (err) {
      this.zones = [];
      const msg = err instanceof Error ? err.message : 'Impossible de charger les zones.';
      this.dataError = msg.toLowerCase().includes('session') || msg.toLowerCase().includes('refus')
        ? 'Accès refusé. Reconnectez-vous avec un compte admin.'
        : msg;
    } finally {
      this.loading = false;
    }
  }

  private async renderCircles(): Promise<void> {
    const L = await import('leaflet');
    this.clearLayers();

    for (const zone of this.zones) {
      const val = this.getValue(zone, this.selectedHourIndex);
      const color = this.colorByIntensity(val);

      const circle = L.circle([zone.lat, zone.lng], {
        color,
        fillColor: color,
        fillOpacity: 0.28,
        weight: 1.5,
        opacity: 0.75,
        radius: 200 + val * 12,
      }).bindTooltip(`<b>${zone.label}</b><br>Intensité: ${val}%`, { direction: 'top' });

      circle.addTo(this.mapInstance);
      this.mapLayers.push(circle);
    }

    if (this.zones.length > 0) {
      const bounds = this.zones.map(z => [z.lat, z.lng] as [number, number]);
      this.mapInstance.fitBounds(bounds, { padding: [40, 40] });
    }
  }

  private clearLayers(): void {
    for (const layer of this.mapLayers) {
      layer.remove();
    }
    this.mapLayers = [];
  }

  private mapZone(zone: AdminHeatmapZone): HeatZone {
    return {
      id: zone.id,
      label: zone.label,
      lat: zone.lat,
      lng: zone.lng,
      values: {
        Restaurants: zone.values['Restaurants'] ?? [0, 0, 0, 0, 0, 0],
        Cafes: zone.values['Cafes'] ?? [0, 0, 0, 0, 0, 0],
        Hotels: zone.values['Hotels'] ?? [0, 0, 0, 0, 0, 0],
        Attractions: zone.values['Attractions'] ?? [0, 0, 0, 0, 0, 0],
      }
    };
  }

  private colorByIntensity(val: number): string {
    if (val >= 80) return '#dc2626';
    if (val >= 60) return '#f97316';
    if (val >= 40) return '#eab308';
    if (val >= 20) return '#22c55e';
    return '#38bdf8';
  }
}
