import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { UserService } from '../../../core/services/user.service';
import { User } from '../../../core/models/user.model';
import { LoadingComponent } from '../../../shared/components/loading/loading.component';

@Component({
  selector: 'app-users-list',
  standalone: true,
  imports: [CommonModule, LoadingComponent],
  template: `
    <div class="users-container">
      <div class="users-header">
        <h2>Gestion des Utilisateurs</h2>
        <button class="btn btn-primary" (click)="refreshUsers()">Rafraîchir</button>
      </div>

      <app-loading *ngIf="loading"></app-loading>

      <div *ngIf="!loading" class="users-content">
        <div *ngIf="error" class="alert alert-danger">{{ error }}</div>

        <table *ngIf="users.length > 0" class="table table-striped">
          <thead>
            <tr>
              <th>ID</th>
              <th>Utilisateur</th>
              <th>Email</th>
              <th>Nom Complet</th>
              <th>Statut</th>
              <th>Rôles</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr *ngFor="let user of users">
              <td>{{ user.id }}</td>
              <td>{{ user.username }}</td>
              <td>{{ user.email }}</td>
              <td>{{ user.fullName || '-' }}</td>
              <td>
                <span [class.badge]="true" [class.bg-success]="user.enabled" [class.bg-danger]="!user.enabled">
                  {{ user.enabled ? 'Actif' : 'Inactif' }}
                </span>
              </td>
              <td>
                <span *ngFor="let role of user.roles" class="badge bg-info me-2">{{ role.name }}</span>
              </td>
              <td>
                <button class="btn btn-sm btn-warning" (click)="editUser(user)">Modifier</button>
                <button class="btn btn-sm btn-danger" (click)="toggleUserStatus(user)">
                  {{ user.enabled ? 'Désactiver' : 'Activer' }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>

        <div *ngIf="users.length === 0" class="alert alert-info">
          Aucun utilisateur trouvé
        </div>
      </div>
    </div>
  `,
  styles: [`
    .users-container {
      padding: 20px;
    }

    .users-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
    }

    .users-content {
      background: white;
      border-radius: 8px;
      padding: 20px;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
    }

    .table {
      margin-bottom: 0;
    }

    .badge {
      padding: 0.5em 0.75em;
    }

    .btn {
      margin-right: 5px;
    }

    .alert {
      border-radius: 8px;
      padding: 12px 16px;
    }
  `]
})
export class UsersListComponent implements OnInit {
  private readonly userService = inject(UserService);

  users: User[] = [];
  loading = false;
  error = '';

  ngOnInit(): void {
    this.loadUsers();
  }

  loadUsers(): void {
    this.loading = true;
    this.error = '';

    this.userService.getAllUsers().subscribe({
      next: (data) => {
        this.users = data;
        this.loading = false;
      },
      error: (err) => {
        this.error = 'Erreur lors du chargement des utilisateurs';
        console.error(err);
        this.loading = false;
      }
    });
  }

  refreshUsers(): void {
    this.loadUsers();
  }

  editUser(user: User): void {
    console.log('Edit user:', user);
    // TODO: Open edit modal
  }

  toggleUserStatus(user: User): void {
    if (!user.id) return;

    this.userService.updateUserStatus(user.id, !user.enabled).subscribe({
      next: (updatedUser) => {
        const index = this.users.findIndex(u => u.id === updatedUser.id);
        if (index > -1) {
          this.users[index] = updatedUser;
        }
      },
      error: (err) => {
        console.error('Erreur lors de la mise à jour du statut', err);
      }
    });
  }
}
