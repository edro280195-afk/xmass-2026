import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { IconComponent } from '../../shared/icon.component';
import { PrivacyTextComponent } from '../../shared/privacy-text.component';

@Component({
  selector: 'app-privacy',
  imports: [IconComponent, PrivacyTextComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="relative z-10 mx-auto w-full max-w-xl px-6 pt-[calc(env(safe-area-inset-top)+4rem)] pb-[calc(env(safe-area-inset-bottom)+3rem)]">
      <button type="button" class="icon-btn -ml-3" aria-label="Regresar" (click)="back()">
        <app-icon name="back" size="h-6 w-6" />
      </button>
      <h1 class="title mt-2 mb-4">Cómo cuidamos tus datos</h1>
      <app-privacy-text />
    </div>
  `,
})
export class PrivacyComponent {
  private readonly location = inject(Location);
  private readonly router = inject(Router);

  async back(): Promise<void> {
    // Angular numera cada pantalla visitada; si es la primera, abrieron este enlace directo.
    const state = window.history.state as { navigationId?: number } | null;
    if ((state?.navigationId ?? 1) > 1) this.location.back();
    else await this.router.navigate(['/']);
  }
}
