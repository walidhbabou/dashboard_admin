import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { User, CreateUserRequest } from '../models/user.model';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root'
})
export class AdminService {
  private readonly apiService = inject(ApiService);
  private readonly usersEndpoint = environment.users.endpoint;

  /**
   * Get all users with pagination and sorting
   */
  getAllUsers(page?: number, size?: number, sort?: string): Observable<any> {
    const params: any = {};
    if (page !== undefined) params.page = page;
    if (size !== undefined) params.size = size;
    if (sort) params.sort = sort;

    return this.apiService.get<any>(
      `${this.usersEndpoint}${environment.users.all}`,
      params
    );
  }

  /**
   * Get users statistics
   */
  getUsersStats(): Observable<any> {
    return this.apiService.get<any>(`${this.usersEndpoint}/stats`);
  }

  /**
   * Create new user (admin)
   */
  createUser(user: CreateUserRequest): Observable<User> {
    return this.apiService.post<User>(this.usersEndpoint, user);
  }

  /**
   * Update user status
   */
  toggleUserStatus(id: number): Observable<User> {
    return this.apiService.put<User>(`${this.usersEndpoint}/${id}${environment.users.status}`, {
      enabled: true // Toggle will be handled on backend
    });
  }

  /**
   * Export users list
   */
  exportUsers(format: 'csv' | 'pdf' | 'xlsx'): Observable<Blob> {
    return this.apiService.getBlob(`${this.usersEndpoint}/export`, { format });
  }

  /**
   * Export dashboard PDF
   */
  exportDashboardPdf(): Observable<Blob> {
    return this.apiService.getBlob('/admin/export/dashboard');
  }

  /**
   * Export statistics PDF
   */
  exportStatisticsPdf(): Observable<Blob> {
    return this.apiService.getBlob('/admin/export/statistics');
  }

  /**
   * Get audit logs
   */
  getAuditLogs(page?: number, size?: number): Observable<any> {
    return this.apiService.get<any>(`/admin/audit-logs`, { page, size });
  }

  /**
   * Get system statistics
   */
  getSystemStats(): Observable<any> {
    return this.apiService.get<any>(`/admin/stats`);
  }
}
