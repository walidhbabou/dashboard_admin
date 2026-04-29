import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { environment } from '../../../environments/environment';

export interface MoroccoAiResponse {
  message?: string;
  answer?: string;
  response?: string;
  data?: any;
  recommendations?: any[];
  context?: string;
}

@Injectable({
  providedIn: 'root'
})
export class MoroccoAiService {
  private readonly apiService = inject(ApiService);
  private readonly endpoint = environment.moroccoAi.endpoint;

  /**
   * Ask question to Morocco AI
   */
  askQuestion(question: string): Observable<MoroccoAiResponse> {
    return this.apiService.post<MoroccoAiResponse>(
      `${this.endpoint}/ask`,
      { question }
    );
  }

  /**
   * Get recommendations based on query
   */
  getRecommendations(query: string, category?: string): Observable<MoroccoAiResponse> {
    const body: any = { query };
    if (category) body.category = category;

    return this.apiService.post<MoroccoAiResponse>(
      `${this.endpoint}/recommendations`,
      body
    );
  }

  /**
   * Chat with AI
   */
  chat(message: string, conversationId?: string): Observable<MoroccoAiResponse> {
    const body: any = { message };
    if (conversationId) body.conversationId = conversationId;

    return this.apiService.post<MoroccoAiResponse>(
      `${this.endpoint}/chat`,
      body
    );
  }

  /**
   * Analyze text or content
   */
  analyze(content: string, type?: string): Observable<MoroccoAiResponse> {
    const body: any = { content };
    if (type) body.type = type;

    return this.apiService.post<MoroccoAiResponse>(
      `${this.endpoint}/analyze`,
      body
    );
  }
}
