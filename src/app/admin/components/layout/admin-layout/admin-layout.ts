import { Component, ViewEncapsulation } from '@angular/core';
import { RouterModule } from '@angular/router';

import { AuthService } from '../../../../auth/auth.service';
import { Router } from '@angular/router';

@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterModule],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
  encapsulation: ViewEncapsulation.None,
})
export class AdminLayout {
  constructor(
    private readonly authService: AuthService,
    private readonly router: Router,
  ) {}

  stats = [
    {
      label: "Chiffre d'affaires net",
      value: '$2.84M',
      trend: '+12.6%',
      trendDirection: 'up',
      period: 'par rapport à la semaine dernière',
    },
    {
      label: 'Comptes actifs',
      value: '18,492',
      trend: '+3.1%',
      trendDirection: 'up',
      period: '7 derniers jours',
    },
    {
      label: 'Taux de conversion',
      value: '4.8%',
      trend: '-0.4%',
      trendDirection: 'down',
      period: 'par rapport aux prévisions',
    },
    {
      label: 'Tickets résolus',
      value: '1,248',
      trend: '+19.2%',
      trendDirection: 'up',
      period: 'dernières 24 heures',
    },
  ];

  reviews = [
    {
      initials: 'RP',
      name: 'Rhea Patterson',
      time: 'il y a 2 heures',
      rating: 5,
      text: "Le nouveau parcours conciergerie a réduit de moitié notre temps d'intégration.",
    },
    {
      initials: 'TC',
      name: 'Theo Clarke',
      time: 'il y a 7 heures',
      rating: 4,
      text: 'Les instantanés analytiques sont très justes. J’aimerais des exports plus détaillés.',
    },
    {
      initials: 'AV',
      name: 'Ava Vidal',
      time: 'Hier',
      rating: 5,
      text: 'Le support a résolu un ticket prioritaire en moins de 20 minutes.',
    },
  ];

  topSearches = [
    {
      title: 'Intégration entreprise',
      value: '42,180',
      trend: '+18%',
      trendDirection: 'up',
    },
    {
      title: 'Sauvegarde multirégion',
      value: '31,905',
      trend: '+9%',
      trendDirection: 'up',
    },
    {
      title: "Prévision d'utilisation",
      value: '27,440',
      trend: '-4%',
      trendDirection: 'down',
    },
    {
      title: 'SLA personnalisés',
      value: '19,881',
      trend: '+11%',
      trendDirection: 'up',
    },
  ];

  accounts = [
    {
      company: 'Northwind Labs',
      location: 'San Francisco, États-Unis',
      plan: 'Platinum',
      mrr: '$86,200',
      status: 'active',
      owner: 'S. Gray',
    },
    {
      company: 'Vanta Retail',
      location: 'Berlin, Allemagne',
      plan: 'Gold',
      mrr: '$54,700',
      status: 'pending',
      owner: 'A. Hart',
    },
    {
      company: 'Helios Global',
      location: 'Toronto, Canada',
      plan: 'Enterprise',
      mrr: '$112,400',
      status: 'active',
      owner: 'M. Ito',
    },
    {
      company: 'Aster Finance',
      location: 'Londres, Royaume-Uni',
      plan: 'Gold',
      mrr: '$48,950',
      status: 'risk',
      owner: 'J. Lee',
    },
  ];

  protected logout(): void {
    this.authService.logout();
    void this.router.navigate(['/login'], { replaceUrl: true });
  }
}
