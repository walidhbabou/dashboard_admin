import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface TopFavorite {
  placeId: number;
  count: number;
}

@Injectable({
  providedIn: 'root'
})
export class FavoriteService {
  private readonly apiService = inject(ApiService);

  getTopFavorites(limit: number = 5): Observable<TopFavorite[]> {
    return this.apiService.get<TopFavorite[]>('/favorites/top', { limit });
  }
}
