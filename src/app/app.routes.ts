import { Routes } from '@angular/router';

import { AdminLayout } from './admin/components/layout/admin-layout/admin-layout';
import { Accounts } from './admin/pages/accounts/accounts';
import { DashboardComponent } from './admin/pages/dashboard/dashboard.component';
import { Heatmap } from './admin/pages/heatmap/heatmap';
import { Reviews } from './admin/pages/reviews/reviews';
import { Searches } from './admin/pages/searches/searches';
import { Settings } from './admin/pages/settings/settings';
import { Statistics } from './admin/pages/statistics/statistics';
import { Users } from './admin/pages/users/users';
import { Login } from './auth/login/login';
import { adminOnlyGuard, guestOnlyGuard } from './auth/auth.guard';

export const routes: Routes = [
	{ path: '', pathMatch: 'full', redirectTo: 'login' },
	{ path: 'login', component: Login, canActivate: [guestOnlyGuard] },
	{
		path: '',
		component: AdminLayout,
		canActivate: [adminOnlyGuard],
		children: [
			{ path: '', pathMatch: 'full', redirectTo: 'dashboard' },
			{ path: 'dashboard', component: DashboardComponent },
			{ path: 'statistics', component: Statistics },
			{ path: 'searches', component: Searches },
			{ path: 'heatmap', component: Heatmap },
			{ path: 'accounts', component: Accounts },
			{ path: 'reviews', component: Reviews },
			{ path: 'users', component: Users },
			{ path: 'settings', component: Settings },
		],
	},
];
