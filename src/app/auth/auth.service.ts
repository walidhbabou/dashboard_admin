import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { BehaviorSubject, Observable, catchError, map, of, switchMap, throwError } from 'rxjs';

export interface AuthSession {
	accessToken: string;
	refreshToken: string;
	username: string;
	email: string;
	fullName: string;
	rememberMe: boolean;
}

interface AuthResponse {
	accessToken: string;
	refreshToken: string;
	username: string;
	email: string;
	fullName: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
	private readonly http = inject(HttpClient);
	private readonly platformId = inject(PLATFORM_ID);
	private readonly sessionSubject = new BehaviorSubject<AuthSession | null>(this.readSession());

	readonly session$ = this.sessionSubject.asObservable();

	private readonly apiBaseUrl = 'http://localhost:8081/api';
	private readonly sessionKey = 'guid-admin-session';

	login(identifier: string, password: string, rememberMe: boolean): Observable<AuthSession> {
		this.clearSession();

		return this.http
			.post<AuthResponse>(`${this.apiBaseUrl}/auth/signin`, {
				username: identifier.trim(),
				password,
			})
			.pipe(
				switchMap((response) =>
					this.verifyAdminAccess(response.accessToken).pipe(
						map(() => this.persistSession({ ...response, rememberMe })),
					),
				),
				catchError((error) => throwError(() => this.normalizeError(error))),
			);
	}

	checkAdminAccess(): Observable<boolean> {
		const session = this.readSession();

		if (!session) {
			return of(false);
		}

		return this.verifyAdminAccess(session.accessToken).pipe(
			map(() => true),
			catchError(() => {
				this.clearSession();
				return of(false);
			}),
		);
	}

	logout(): void {
		this.clearSession();
	}

	getSession(): AuthSession | null {
		return this.sessionSubject.value;
	}

	private verifyAdminAccess(accessToken: string): Observable<void> {
		const headers = new HttpHeaders({ Authorization: `Bearer ${accessToken}` });

		return this.http.get<unknown[]>(`${this.apiBaseUrl}/users/all`, { headers }).pipe(map(() => void 0));
	}

	private persistSession(session: AuthSession): AuthSession {
		if (isPlatformBrowser(this.platformId)) {
			const storage = session.rememberMe ? localStorage : sessionStorage;
			storage.setItem(this.sessionKey, JSON.stringify(session));
			const oppositeStorage = session.rememberMe ? sessionStorage : localStorage;
			oppositeStorage.removeItem(this.sessionKey);
		}

		this.sessionSubject.next(session);
		return session;
	}

	private readSession(): AuthSession | null {
		if (!isPlatformBrowser(this.platformId)) {
			return null;
		}

		const storedSession = localStorage.getItem(this.sessionKey) ?? sessionStorage.getItem(this.sessionKey);

		if (!storedSession) {
			return null;
		}

		try {
			return JSON.parse(storedSession) as AuthSession;
		} catch {
			this.clearSession();
			return null;
		}
	}

	private clearSession(): void {
		if (isPlatformBrowser(this.platformId)) {
			localStorage.removeItem(this.sessionKey);
			sessionStorage.removeItem(this.sessionKey);
		}

		this.sessionSubject.next(null);
	}

	private normalizeError(error: unknown): Error {
		if (error instanceof HttpErrorResponse) {
			if (error.status === 401 || error.status === 403) {
				return new Error('Identifiant ou mot de passe incorrect.');
			}

			if (error.status === 0) {
				return new Error('Impossible de joindre le serveur d’authentification.');
			}
		}

		if (error instanceof Error) {
			return error;
		}

		if (typeof error === 'object' && error !== null) {
			const maybeError = error as {
				message?: string;
				error?: string | { message?: string; detail?: string };
			};

			if (typeof maybeError.error === 'string' && maybeError.error.trim()) {
				return new Error(maybeError.error);
			}

			if (typeof maybeError.error === 'object' && maybeError.error !== null) {
				const nestedMessage = maybeError.error.message ?? maybeError.error.detail;
				if (nestedMessage) {
					return new Error(nestedMessage);
				}
			}

			if (maybeError.message) {
				return new Error(maybeError.message);
			}

			const stringValues = Object.values(error).filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
			if (stringValues.length > 0) {
				return new Error(stringValues[0]);
			}
		}

		return new Error('Unable to authenticate. Please try again.');
	}
}