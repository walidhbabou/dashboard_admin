import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Place, PlaceResponse, CreatePlaceRequest, UpdatePlaceRequest, AiSearchResponse } from '../models/place.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class PlaceService {
  private readonly apiService = inject(ApiService);
  private readonly endpoint = environment.places.endpoint;

  /**
   * Get all places with optional filters
   */
  getAllPlaces(city?: string, category?: string, q?: string): Observable<PlaceResponse> {
    const params: any = {};
    if (city) params.city = city;
    if (category) params.category = category;
    if (q) params.q = q;

    return this.apiService.get<PlaceResponse>(this.endpoint, params);
  }

  /**
   * Get place by ID
   */
  getPlaceById(id: number): Observable<Place> {
    return this.apiService.get<Place>(`${this.endpoint}/${id}`);
  }

  /**
   * Get place by place ID (external ID)
   */
  getPlaceByPlaceId(placeId: string): Observable<Place> {
    return this.apiService.get<Place>(`${this.endpoint}/by-place-id/${placeId}`);
  }

  /**
   * Get places by city
   */
  getPlacesByCity(city: string): Observable<PlaceResponse> {
    return this.apiService.get<PlaceResponse>(this.endpoint, { city });
  }

  /**
   * Get places by category
   */
  getPlacesByCategory(category: string): Observable<PlaceResponse> {
    return this.apiService.get<PlaceResponse>(this.endpoint, { category });
  }

  /**
   * Get places by city and category
   */
  getPlacesByCityAndCategory(city: string, category: string): Observable<PlaceResponse> {
    return this.apiService.get<PlaceResponse>(this.endpoint, { city, category });
  }

  /**
   * Search places
   */
  searchPlaces(query: string): Observable<PlaceResponse> {
    return this.apiService.get<PlaceResponse>(this.endpoint, { q: query });
  }

  /**
   * Create new place
   */
  createPlace(place: CreatePlaceRequest): Observable<Place> {
    return this.apiService.post<Place>(this.endpoint, place);
  }

  /**
   * Update place
   */
  updatePlace(id: number, place: UpdatePlaceRequest): Observable<Place> {
    return this.apiService.put<Place>(`${this.endpoint}/${id}`, place);
  }

  /**
   * Delete place
   */
  deletePlace(id: number): Observable<any> {
    return this.apiService.delete<any>(`${this.endpoint}/${id}`);
  }

  /**
   * Get places nearby (if coordinates are provided)
   */
  getNearbyPlaces(latitude: number, longitude: number, radius: number = 5): Observable<PlaceResponse> {
    return this.apiService.get<PlaceResponse>(`${this.endpoint}/nearby`, {
      lat: latitude,
      lng: longitude,
      radius
    });
  }

  /**
   * Search places via LLM (Morocco AI Guide) — auto-saves discovered places to DB
   */
  aiSearch(query: string, userLatitude?: number, userLongitude?: number): Observable<AiSearchResponse> {
    const params: Record<string, any> = { query };
    if (userLatitude != null) params['user_latitude'] = userLatitude;
    if (userLongitude != null) params['user_longitude'] = userLongitude;
    return this.apiService.get<AiSearchResponse>('/search', params);
  }
}
