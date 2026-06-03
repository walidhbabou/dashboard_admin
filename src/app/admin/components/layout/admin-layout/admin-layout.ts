import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, ViewEncapsulation, inject } from '@angular/core';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../../../auth/auth.service';
import { AdminApiService } from '../../../admin-api.service';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
  encapsulation: ViewEncapsulation.None,
})
export class AdminLayout implements OnInit {
  private readonly authService = inject(AuthService);
  private readonly router = inject(Router);
  private readonly adminApiService = inject(AdminApiService);
  private readonly platformId = inject(PLATFORM_ID);

  protected adminName = 'Admin';
  protected adminEmail = '';
  protected adminInitial = 'A';
  protected sidebarCollapsed = false;

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    this.loadProfile();
  }

  private loadProfile(): void {
    const session = this.authService.getSession();
    if (session?.fullName) {
      this.adminName = session.fullName;
      this.adminInitial = session.fullName.charAt(0).toUpperCase();
    } else if (session?.username) {
      this.adminName = session.username;
      this.adminInitial = session.username.charAt(0).toUpperCase();
    }
    if (session?.email) {
      this.adminEmail = session.email;
    }

    this.adminApiService.getProfile().subscribe({
      next: (profile) => {
        this.adminName = profile.fullName || profile.username;
        this.adminEmail = profile.email || '';
        this.adminInitial = this.adminName.charAt(0).toUpperCase();
      },
      error: () => {}
    });
  }

  protected toggleSidebar(): void {
    this.sidebarCollapsed = !this.sidebarCollapsed;
  }

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/login'], { replaceUrl: true });
  }
}
