import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';

/** Cuando publicamos una versión nueva, ofrece cargarla sin interrumpir. */
@Component({
  selector: 'app-update-notice',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (ready()) {
      <div class="fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        <div class="rise flex items-center gap-3 rounded-2xl bg-snow py-2 pr-2 pl-4 text-sm font-semibold text-night-900 shadow-[0_18px_40px_rgba(0,3,12,0.55)]" role="status">
          Hay una versión nueva
          <button type="button" class="btn btn-primary btn-sm" (click)="reload()">Actualizar</button>
        </div>
      </div>
    }
  `,
})
export class UpdateNoticeComponent {
  readonly ready = signal(false);

  constructor() {
    // En desarrollo y en las pruebas no hay trabajador de servicio.
    const updates = inject(SwUpdate, { optional: true });
    updates?.versionUpdates
      .pipe(
        filter((event) => event.type === 'VERSION_READY'),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.ready.set(true));
  }

  reload(): void {
    window.location.reload();
  }
}
