import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { User, CreateUserRequest, UpdateProfileRequest, UpdatePasswordRequest } from '../models/user.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class UserService {
  private readonly apiService = inject(ApiService);
  private readonly endpoint = environment.users.endpoint;

  /**
   * Get all users (admin only)
   */
  getAllUsers(): Observable<User[]> {
    return this.apiService.get<User[]>(
      `${this.endpoint}${environment.users.all}`
    );
  }

  /**
   * Get user by ID
   */
  getUserById(id: number): Observable<User> {
    return this.apiService.get<User>(`${this.endpoint}/${id}`);
  }

  /**
   * Create new user (admin only)
   */
  createUser(user: CreateUserRequest): Observable<User> {
    return this.apiService.post<User>(this.endpoint, user);
  }

  /**
   * Update user status (enable/disable)
   */
  updateUserStatus(id: number, enabled: boolean): Observable<User> {
    return this.apiService.put<User>(
      `${this.endpoint}/${id}${environment.users.status}`,
      { enabled }
    );
  }

  /**
   * Update user profile
   */
  updateUserProfile(id: number, profile: UpdateProfileRequest): Observable<User> {
    return this.apiService.put<User>(`${this.endpoint}/${id}`, profile);
  }

  /**
   * Update user password
   */
  updateUserPassword(id: number, passwordRequest: UpdatePasswordRequest): Observable<any> {
    return this.apiService.post<any>(`${this.endpoint}/${id}/change-password`, passwordRequest);
  }

  /**
   * Delete user (admin only)
   */
  deleteUser(id: number): Observable<any> {
    return this.apiService.delete<any>(`${this.endpoint}/${id}`);
  }

  /**
   * Search users
   */
  searchUsers(query: string): Observable<User[]> {
    return this.apiService.get<User[]>(`${this.endpoint}/search`, { q: query });
  }
}
