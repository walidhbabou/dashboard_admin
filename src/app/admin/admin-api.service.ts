import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { catchError, Observable, throwError } from 'rxjs';

import { AuthService } from '../auth/auth.service';

export interface AdminRole {
	id: number;
	name: string;
}

export interface AdminUser {
	id: number;
	username: string;
	email: string | null;
	fullName: string | null;
	phone: string | null;
	enabled: boolean;
	roles: AdminRole[];
}

export interface AdminProfile {
	id: number;
	username: string;
	email: string;
	fullName: string;
	phone: string | null;
}

export interface InviteUserRequest {
	username: string;
	email: string;
	password: string;
	fullName?: string;
	phone?: string;
	role?: string;
}

export interface UpdateProfileRequest {
	email: string;
	fullName: string;
	phone?: string | null;
}

export interface UpdatePasswordRequest {
	currentPassword: string;
	newPassword: string;
}

export interface ReviewRecord {
	id: number;
	userId: number;
	placeId: number;
	comment: string;
	rating: number;
	createdAt: string;
	updatedAt: string;
}

export interface HistoryRecord {
	id: number;
	userId: number;
	placeId: number;
	action: string;
	visitedAt: string;
}

export interface UpdateReviewRequest {
	comment: string;
	rating: number;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
	private readonly http = inject(HttpClient);
	private readonly authService = inject(AuthService);
	private readonly platformId = inject(PLATFORM_ID);
	private readonly apiBaseUrl = 'http://localhost:8081/api';

	getUsers(): Observable<AdminUser[]> {
		return this.requestWithAuth((headers) =>
			this.http.get<AdminUser[]>(`${this.apiBaseUrl}/users/all`, { headers }),
		);
	}

	inviteUser(request: InviteUserRequest): Observable<{ message: string; username: string; email: string }> {
		return this.requestWithAuth((headers) =>
			this.http.post<{ message: string; username: string; email: string }>(`${this.apiBaseUrl}/users`, request, {
				headers,
			}),
		);
	}

	updateUserStatus(id: number, enabled: boolean): Observable<AdminUser> {
		return this.requestWithAuth((headers) =>
			this.http.put<AdminUser>(`${this.apiBaseUrl}/users/${id}/status`, { enabled }, { headers }),
		);
	}

	getProfile(): Observable<AdminProfile> {
		return this.requestWithAuth((headers) => this.http.get<AdminProfile>(`${this.apiBaseUrl}/auth/me`, { headers }));
	}

	getReviews(): Observable<ReviewRecord[]> {
		return this.requestWithAuth((headers) => this.http.get<ReviewRecord[]>(`${this.apiBaseUrl}/core/reviews/admin`, { headers }));
	}

	getHistory(): Observable<HistoryRecord[]> {
		return this.requestWithAuth((headers) => this.http.get<HistoryRecord[]>(`${this.apiBaseUrl}/core/history/admin`, { headers }));
	}

	updateReview(id: number, request: UpdateReviewRequest): Observable<ReviewRecord> {
		return this.requestWithAuth((headers) =>
			this.http.put<ReviewRecord>(`${this.apiBaseUrl}/core/reviews/${id}`, request, { headers }),
		);
	}

	deleteReview(id: number): Observable<void> {
		return this.requestWithAuth((headers) => this.http.delete<void>(`${this.apiBaseUrl}/core/reviews/${id}`, { headers }));
	}

	updateProfile(request: UpdateProfileRequest): Observable<AdminProfile> {
		return this.requestWithAuth((headers) =>
			this.http.put<AdminProfile>(`${this.apiBaseUrl}/auth/me`, request, { headers }),
		);
	}

	updatePassword(request: UpdatePasswordRequest): Observable<{ message: string }> {
		return this.requestWithAuth((headers) =>
			this.http.put<{ message: string }>(`${this.apiBaseUrl}/auth/me/password`, request, { headers }),
		);
	}

	exportStatisticsPdf(): Observable<Blob> {
		return this.requestWithAuth((headers) =>
			this.http.get(`${this.apiBaseUrl}/admin/export/statistics`, { headers, responseType: 'blob' }),
		);
	}

	private request<T>(observable: Observable<T>): Observable<T> {
		return observable.pipe(catchError((error) => throwError(() => this.normalizeError(error))));
	}

	private requestWithAuth<T>(factory: (headers: HttpHeaders) => Observable<T>): Observable<T> {
		const headers = this.authHeaders();

		if (!headers) {
			return throwError(() => new Error('Session expirée. Veuillez vous reconnecter.'));
		}

		return this.request(factory(headers));
	}

	private authHeaders(): HttpHeaders | null {
		if (!isPlatformBrowser(this.platformId)) {
			return null;
		}

		const accessToken = this.authService.getSession()?.accessToken;

		if (!accessToken) {
			return null;
		}

		return new HttpHeaders({ Authorization: `Bearer ${accessToken}` });
	}

	private normalizeError(error: unknown): Error {
		if (error instanceof HttpErrorResponse) {
			if (error.status === 401 || error.status === 403) {
				return new Error('Votre session a expiré. Veuillez vous reconnecter.');
			}

			if (error.status === 0) {
				return new Error('Impossible de joindre le serveur.');
			}

			const extractedMessage = this.extractMessage(error.error);
			if (extractedMessage) {
				return new Error(extractedMessage);
			}

			if (error.message) {
				return new Error(error.message);
			}
		}

		if (error instanceof Error) {
			return error;
		}

		const extractedMessage = this.extractMessage(error);
		if (extractedMessage) {
			return new Error(extractedMessage);
		}

		return new Error('Une erreur est survenue.');
	}

	private extractMessage(payload: unknown): string | null {
		if (typeof payload === 'string' && payload.trim()) {
			return payload;
		}

		if (typeof payload === 'object' && payload !== null) {
			const maybeError = payload as { message?: string; error?: string | { message?: string; detail?: string } };

			if (typeof maybeError.error === 'string' && maybeError.error.trim()) {
				return maybeError.error;
			}

			if (typeof maybeError.error === 'object' && maybeError.error !== null) {
				const nestedMessage = maybeError.error.message ?? maybeError.error.detail;
				if (nestedMessage) {
					return nestedMessage;
				}
			}

			if (maybeError.message) {
				return maybeError.message;
			}

			const stringValues = Object.values(payload).filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
			if (stringValues.length > 0) {
				return stringValues[0];
			}
		}

		return null;
	}
}