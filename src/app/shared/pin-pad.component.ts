import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import { IconComponent } from './icon.component';

/** Cuatro puntos y un teclado grande. También acepta el teclado físico. */
@Component({
  selector: 'app-pin-pad',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', '(document:keydown)': 'onKey($event)' },
  template: `
    <div
      class="flex justify-center gap-5 py-2"
      [class.animate-shake]="shaking()"
      role="status"
      [attr.aria-label]="pin().length + ' de 4 números escritos'"
    >
      @for (position of positions; track position) {
        <span
          class="h-4 w-4 rounded-full border-2 transition-all duration-200"
          [class]="
            pin().length > position
              ? 'scale-110 border-snow bg-snow shadow-[0_0_14px_rgba(186,230,253,0.9)]'
              : 'border-glacier-200/45'
          "
        ></span>
      }
    </div>

    <p class="mt-1 min-h-11 text-center text-sm font-semibold text-berry-300" role="alert">
      {{ error() }}
    </p>

    <div class="mx-auto grid max-w-[17rem] grid-cols-3 justify-items-center gap-x-5 gap-y-3">
      @for (digit of digits; track digit) {
        <button type="button" [class]="keyClass" [disabled]="busy()" (click)="press(digit)">
          {{ digit }}
        </button>
      }
      <span></span>
      <button type="button" [class]="keyClass" [disabled]="busy()" (click)="press('0')">0</button>
      <button
        type="button"
        class="icon-btn !h-16 !w-16"
        aria-label="Borrar"
        [disabled]="busy()"
        (click)="erase()"
      >
        <app-icon name="backspace" size="h-7 w-7" />
      </button>
    </div>
  `,
})
export class PinPadComponent {
  readonly pin = model('');
  readonly error = input('');
  readonly shaking = input(false);
  readonly busy = input(false);
  readonly completed = output<string>();

  readonly positions = [0, 1, 2, 3];
  readonly digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  readonly keyClass =
    'font-display grid h-16 w-16 place-items-center rounded-full border border-glacier-200/20 bg-glacier-200/[0.07] text-2xl font-bold transition active:scale-90 active:bg-glacier-200/25 disabled:opacity-50';

  press(digit: string): void {
    if (this.busy() || this.pin().length >= 4) return;
    const next = this.pin() + digit;
    this.pin.set(next);
    if (next.length === 4) this.completed.emit(next);
  }

  erase(): void {
    if (!this.busy()) this.pin.set(this.pin().slice(0, -1));
  }

  onKey(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.tagName === 'INPUT' || event.ctrlKey || event.metaKey || event.altKey) return;
    if (/^\d$/.test(event.key)) this.press(event.key);
    else if (event.key === 'Backspace') this.erase();
  }
}
