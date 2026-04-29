import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';

import { AdminApiService, AdminProfile } from '../../admin-api.service';

@Component({
  selector: 'app-settings',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './settings.html',
  styleUrl: './settings.scss',
})
export class Settings implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  protected loading = false;
  protected savingProfile = false;
  protected savingPassword = false;
  protected errorMessage = '';

  protected profile = {
    fullName: '',
    email: '',
    phone: '',
  };

  protected passwordForm = {
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  };

  constructor(private readonly adminApiService: AdminApiService) {}

  ngOnInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    void this.loadProfile();
  }

  protected async loadProfile(): Promise<void> {
    this.loading = true;
    this.errorMessage = '';

    this.adminApiService
      .getProfile()
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
      next: (profile) => {
        this.profile = this.mapProfile(profile);
      },
      error: (error: Error) => {
        this.errorMessage = error.message;
        void Swal.fire({
          icon: 'error',
            title: 'Profil indisponible',
          text: error.message,
          confirmButtonText: 'OK',
        });
      },
      });
  }

  protected saveProfile(): void {
    if (!this.profile.fullName.trim() || !this.profile.email.trim()) {
      void Swal.fire({
        icon: 'warning',
        title: 'Champs requis',
          text: "Le nom complet et l'e-mail sont obligatoires.",
        confirmButtonText: 'OK',
      });
      return;
    }

    this.savingProfile = true;

    this.adminApiService
      .updateProfile({
        email: this.profile.email,
        fullName: this.profile.fullName,
        phone: this.profile.phone || null,
      })
      .pipe(finalize(() => (this.savingProfile = false)))
      .subscribe({
      next: (profile) => {
        this.profile = this.mapProfile(profile);
        void Swal.fire({
          icon: 'success',
            title: 'Profil enregistré',
            text: 'Votre profil administrateur a été mis à jour.',
          confirmButtonText: 'OK',
        });
      },
      error: (error: Error) => {
        void Swal.fire({
          icon: 'error',
            title: "Échec de l'enregistrement",
          text: error.message,
          confirmButtonText: 'OK',
        });
      },
      });
  }

  protected changePassword(): void {
    if (!this.passwordForm.currentPassword.trim() || !this.passwordForm.newPassword.trim()) {
      void Swal.fire({
        icon: 'warning',
        title: 'Champs requis',
        text: 'Les deux mots de passe sont obligatoires.',
        confirmButtonText: 'OK',
      });
      return;
    }

    if (this.passwordForm.newPassword.trim().length < 4) {
      void Swal.fire({
        icon: 'warning',
        title: 'Mot de passe trop court',
          text: 'Le nouveau mot de passe doit contenir au moins 4 caractères.',
        confirmButtonText: 'OK',
      });
      return;
    }

    if (this.passwordForm.newPassword !== this.passwordForm.confirmPassword) {
      void Swal.fire({
        icon: 'warning',
          title: 'Non-concordance',
        text: 'Le nouveau mot de passe et sa confirmation doivent être identiques.',
        confirmButtonText: 'OK',
      });
      return;
    }

    this.savingPassword = true;

    this.adminApiService
      .updatePassword({
        currentPassword: this.passwordForm.currentPassword,
        newPassword: this.passwordForm.newPassword,
      })
      .pipe(finalize(() => (this.savingPassword = false)))
      .subscribe({
      next: () => {
        this.passwordForm = {
          currentPassword: '',
          newPassword: '',
          confirmPassword: '',
        };
        void Swal.fire({
          icon: 'success',
            title: 'Mot de passe mis à jour',
            text: 'Le mot de passe administrateur a été mis à jour avec succès.',
          confirmButtonText: 'OK',
        });
      },
      error: (error: Error) => {
        void Swal.fire({
          icon: 'error',
            title: 'Échec de la mise à jour du mot de passe',
          text: error.message,
          confirmButtonText: 'OK',
        });
      },
      });
  }

  private mapProfile(profile: AdminProfile) {
    return {
      fullName: profile.fullName || profile.username,
      email: profile.email,
      phone: profile.phone || '',
    };
  }
}
