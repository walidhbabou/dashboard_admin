import { CommonModule } from '@angular/common';
import { Component } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import Swal from 'sweetalert2';

import { AuthService } from '../auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  protected identifier = 'admin';
  protected password = '2002';
  protected rememberMe = true;
  protected loading = false;

  constructor(
    private readonly router: Router,
    private readonly authService: AuthService,
  ) {}

  protected onSubmit(form: NgForm): void {
    if (this.loading) {
      return;
    }

    if (form.invalid) {
      void Swal.fire({
        icon: 'warning',
        title: 'Champs requis',
        text: 'Veuillez renseigner votre identifiant et votre mot de passe.',
        confirmButtonText: 'OK',
      });
      return;
    }

    this.loading = true;

    this.authService
      .login(this.identifier, this.password, this.rememberMe)
      .pipe(finalize(() => (this.loading = false)))
      .subscribe({
        next: () => {
          void this.router.navigate(['/dashboard'], { replaceUrl: true });
        },
        error: (error: Error) => {
          void Swal.fire({
            icon: 'error',
              title: 'Connexion refusée',
              text: 'Identifiant ou mot de passe incorrect.',
            confirmButtonText: 'OK',
          });
        },
      });
  }
}
