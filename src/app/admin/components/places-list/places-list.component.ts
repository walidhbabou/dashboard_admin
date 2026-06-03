import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PlaceService } from '../../../core/services/place.service';
import { Place, PlaceResponse } from '../../../core/models/place.model';
import { LoadingComponent } from '../../../shared/components/loading/loading.component';

@Component({
  selector: 'app-places-list',
  standalone: true,
  imports: [CommonModule, LoadingComponent],
  template: `
    <div class="places-container">
      <div class="places-header">
        <h2>Gestion des Lieux</h2>
        <div class="filter-group">
          <input 
            type="text" 
            placeholder="Rechercher..." 
            class="form-control"
            (keyup.enter)="searchPlaces($event)"
          >
          <select class="form-select" (change)="filterByCity($event)" placeholder="Ville">
            <option value="">Toutes les villes</option>
            <option *ngFor="let city of cities" [value]="city">{{ city }}</option>
          </select>
          <button class="btn btn-primary" (click)="refreshPlaces()">Rafraîchir</button>
        </div>
      </div>

      <app-loading *ngIf="loading"></app-loading>

      <div *ngIf="!loading" class="places-content">
        <div *ngIf="error" class="alert alert-danger">{{ error }}</div>

        <div class="places-grid">
          <div *ngFor="let place of places" class="place-card">
            <div *ngIf="place.imageUrl" class="place-image">
              <img [src]="place.imageUrl" [alt]="place.name" />
            </div>
            <div class="place-info">
              <h5>{{ place.name }}</h5>
              <p class="place-description">{{ place.description || 'Pas de description' }}</p>
              <div class="place-meta">
                <span class="badge bg-secondary">{{ place.city }}</span>
                <span class="badge bg-info">{{ place.category }}</span>
                <span *ngIf="place.rating" class="badge bg-warning">⭐ {{ place.rating }}</span>
              </div>
              <div class="place-actions">
                <button class="btn btn-sm btn-warning" (click)="editPlace(place)">Modifier</button>
                <button class="btn btn-sm btn-danger" (click)="deletePlace(place.id!)">Supprimer</button>
              </div>
            </div>
          </div>
        </div>

        <div *ngIf="places.length === 0" class="alert alert-info">
          Aucun lieu trouvé
        </div>
      </div>
    </div>
  `,
  styles: [`
    .places-container {
      padding: 20px;
    }

    .places-header {
      margin-bottom: 20px;
    }

    .places-header h2 {
      margin-bottom: 15px;
    }

    .filter-group {
      display: flex;
      gap: 10px;
      margin-bottom: 20px;
    }

    .filter-group input,
    .filter-group select {
      flex: 1;
      max-width: 250px;
    }

    .places-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 20px;
    }

    .place-card {
      background: white;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
      transition: transform 0.2s;
    }

    .place-card:hover {
      transform: translateY(-4px);
      box-shadow: 0 4px 8px rgba(0, 0, 0, 0.15);
    }

    .place-image {
      width: 100%;
      height: 200px;
      overflow: hidden;
      background: #f0f0f0;
    }

    .place-image img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .place-info {
      padding: 15px;
    }

    .place-info h5 {
      margin-bottom: 8px;
      margin-top: 0;
    }

    .place-description {
      font-size: 0.9rem;
      color: #666;
      margin-bottom: 10px;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }

    .place-meta {
      display: flex;
      gap: 8px;
      margin-bottom: 12px;
      flex-wrap: wrap;
    }

    .place-actions {
      display: flex;
      gap: 8px;
    }

    .btn {
      margin-right: 5px;
    }

    .alert {
      border-radius: 8px;
      padding: 12px 16px;
    }
  `]
})
export class PlacesListComponent implements OnInit {
  private readonly placeService = inject(PlaceService);

  places: Place[] = [];
  cities: string[] = [];
  loading = false;
  error = '';

  ngOnInit(): void {
    this.loadPlaces();
  }

  loadPlaces(): void {
    this.loading = true;
    this.error = '';

    this.placeService.getAllPlaces().subscribe({
      next: (response: PlaceResponse) => {
        this.places = response.places || [];
        this.extractCities();
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement des lieux';
        console.error(err);
        this.loading = false;
      }
    });
  }

  extractCities(): void {
    const citySet = new Set(this.places.map(p => p.city).filter((c): c is string => !!c));
    this.cities = Array.from(citySet);
  }

  refreshPlaces(): void {
    this.loadPlaces();
  }

  searchPlaces(event: Event): void {
    const query = (event.target as HTMLInputElement).value;
    if (!query.trim()) {
      this.loadPlaces();
      return;
    }

    this.loading = true;
    this.placeService.searchPlaces(query).subscribe({
      next: (response) => {
        this.places = response.places || [];
        this.loading = false;
      },
      error: (err) => {
        console.error(err);
        this.loading = false;
      }
    });
  }

  filterByCity(event: Event): void {
    const city = (event.target as HTMLSelectElement).value;
    if (!city) {
      this.loadPlaces();
      return;
    }

    this.loading = true;
    this.placeService.getPlacesByCity(city).subscribe({
      next: (response) => {
        this.places = response.places || [];
        this.loading = false;
      },
      error: (err) => {
        console.error(err);
        this.loading = false;
      }
    });
  }

  editPlace(place: Place): void {
    console.log('Edit place:', place);
    // TODO: Open edit modal
  }

  deletePlace(id: number): void {
    if (!confirm('Êtes-vous sûr de vouloir supprimer ce lieu?')) {
      return;
    }

    this.placeService.deletePlace(id).subscribe({
      next: () => {
        this.places = this.places.filter(p => p.id !== id);
      },
      error: (err) => {
        console.error('Erreur lors de la suppression', err);
      }
    });
  }
}
