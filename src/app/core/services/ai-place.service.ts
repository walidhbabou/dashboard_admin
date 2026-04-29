import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { Place } from '../models/place.model';
import { environment } from '../../../environments/environment';

export interface AiPlaceResponse {
  message?: string;
  places?: Place[];
  recommendations?: Place[];
  suggestions?: any[];
}

@Injectable({
  providedIn: 'root'
})
export class AiPlaceService {
  private readonly apiService = inject(ApiService);
  private readonly endpoint = environment.ai.endpoint;

  /**
   * Get AI recommendations for places
   */
  getRecommendations(query: string, city?: string, category?: string): Observable<AiPlaceResponse> {
    const params: any = { query };
    if (city) params.city = city;
    if (category) params.category = category;

    return this.apiService.get<AiPlaceResponse>(
      `${this.endpoint}/recommendations`,
      params
    );
  }

  /**
   * Suggest places based on user preferences
   */
  suggestPlaces(preferences: any): Observable<AiPlaceResponse> {
    return this.apiService.post<AiPlaceResponse>(
      `${this.endpoint}/suggest`,
      preferences
    );
  }

  /**
   * Get similar places
   */
  getSimilarPlaces(placeId: number): Observable<AiPlaceResponse> {
    return this.apiService.get<AiPlaceResponse>(
      `${this.endpoint}/similar/${placeId}`
    );
  }

  /**
   * Categorize place
   */
  categorizePlace(placeData: any): Observable<any> {
    return this.apiService.post<any>(
      `${this.endpoint}/categorize`,
      placeData
    );
  }

  /**
   * Get insights about places in a city
   */
  getCityInsights(city: string): Observable<AiPlaceResponse> {
    return this.apiService.get<AiPlaceResponse>(
      `${this.endpoint}/insights`,
      { city }
    );
  }
}
