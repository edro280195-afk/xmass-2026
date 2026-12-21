import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FeedbackService } from '../core/feedback.service';
import { IconComponent } from './icon.component';
import { SheetComponent } from './sheet.component';

/** Dibuja los avisos breves y las confirmaciones de toda la app. */
@Component({
  selector: 'app-overlay-host',
  imports: [IconComponent, SheetComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="pointer-events-none fixed inset-x-0 top-0 z-[70] flex justify-center px-4 pt-[calc(env(safe-area-inset-top)+0.75rem)]"
      aria-live="polite"
    >
      @if (feedback.toast(); as toast) {
        @for (current of [toast]; track current.id) {
          <button
            type="button"
            class="rise pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl px-4 py-3 text-left text-sm font-semibold shadow-[0_18px_40px_rgba(0,3,12,0.55)]"
            [class]="
              current.tone === 'ok' ? 'bg-snow text-night-900' : 'bg-[#7a0a1d] text-white'
            "
            (click)="feedback.dismiss()"
          >
            <app-icon [name]="current.tone === 'ok' ? 'check' : 'x'" />
            <span>{{ current.message }}</span>
          </button>
        }
      }
    </div>

    @if (feedback.confirmation(); as request) {
      <app-sheet [title]="request.title" [elevated]="true" (closed)="feedback.answer(false)">
        <p class="lede">{{ request.message }}</p>
        <div class="mt-6 grid gap-2.5">
          <button type="button" class="btn btn-primary" (click)="feedback.answer(true)">
            {{ request.confirmLabel }}
          </button>
          <button type="button" class="btn btn-secondary" (click)="feedback.answer(false)">
            Cancelar
          </button>
        </div>
      </app-sheet>
    }
  `,
})
export class OverlayHostComponent {
  readonly feedback = inject(FeedbackService);
}
