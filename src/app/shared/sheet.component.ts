import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  input,
  output,
  viewChild,
} from '@angular/core';
import { FeedbackService } from '../core/feedback.service';
import { IconComponent } from './icon.component';

let openSheets = 0;

/** Panel que sube desde abajo, cómodo para usar con el pulgar. */
@Component({
  selector: 'app-sheet',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'onEscape()' },
  template: `
    <div
      class="fixed inset-0 flex items-end justify-center sm:items-center sm:p-6"
      [class]="elevated() ? 'z-[60]' : 'z-50'"
    >
      <div
        class="animate-fade-in absolute inset-0 bg-night-950/75 backdrop-blur-sm"
        (click)="closed.emit()"
      ></div>

      <div
        #panel
        role="dialog"
        aria-modal="true"
        tabindex="-1"
        [attr.aria-label]="title()"
        class="relative flex max-h-[88dvh] w-full max-w-lg animate-[sheetUp_0.42s_var(--ease-frost)] flex-col rounded-t-[2rem] border border-b-0 border-glacier-200/20 bg-[#0a2250] shadow-[0_-20px_60px_rgba(0,3,12,0.6)] outline-none sm:rounded-[2rem] sm:border-b"
      >
        <header class="flex items-center justify-between gap-3 pt-4 pr-3 pb-1 pl-6">
          <h2 class="heading">{{ title() }}</h2>
          <button type="button" class="icon-btn" aria-label="Cerrar" (click)="closed.emit()">
            <app-icon name="x" />
          </button>
        </header>
        <div
          class="overflow-y-auto overscroll-contain px-6 pt-3 pb-[calc(env(safe-area-inset-bottom)+1.5rem)]"
        >
          <ng-content />
        </div>
      </div>
    </div>
  `,
})
export class SheetComponent implements AfterViewInit {
  private readonly feedback = inject(FeedbackService);

  readonly title = input.required<string>();
  /** Las confirmaciones suben por encima de cualquier hoja ya abierta. */
  readonly elevated = input(false);
  readonly closed = output<void>();

  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private readonly previousFocus = document.activeElement as HTMLElement | null;

  constructor() {
    openSheets++;
    document.body.style.overflow = 'hidden';

    inject(DestroyRef).onDestroy(() => {
      openSheets = Math.max(0, openSheets - 1);
      if (openSheets === 0) document.body.style.overflow = '';
      this.previousFocus?.focus?.({ preventScroll: true });
    });
  }

  ngAfterViewInit(): void {
    this.panel().nativeElement.focus({ preventScroll: true });
  }

  onEscape(): void {
    // Si hay una confirmación encima, Escape solo cierra la confirmación.
    if (!this.elevated() && this.feedback.confirmation()) return;
    this.closed.emit();
  }
}
