import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';

export interface SearchStatsResponse {
  periodDays: number;
  labels: string[];
  questions: number[];
  searches: number[];
  aiRequests: number[];
  totalQuestions: number;
  totalSearches: number;
  totalAiRequests: number;
}

export interface SearchKeywordStats {
  keyword: string;
  count: number;
  lastSearched: string;
  trend: number[];
}

@Injectable({
  providedIn: 'root'
})
export class SearchAnalyticsService {
  private readonly apiService = inject(ApiService);

  getQuestionStats(days: number = 7): Observable<SearchStatsResponse> {
    return this.apiService.get<SearchStatsResponse>('/ai/search/stats', { days });
  }

  getTopSearchKeywords(days: number = 30, limit: number = 6, trendDays: number = 6): Observable<SearchKeywordStats[]> {
    return this.apiService.get<SearchKeywordStats[]>('/ai/search/keywords', { days, limit, trendDays });
  }
}
