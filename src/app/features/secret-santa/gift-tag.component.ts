import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';

/** La etiqueta de regalo donde aparece a quién le toca regalar. */
@Component({
  selector: 'app-gift-tag',
  imports: [FamilyAvatarComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block pt-8' },
  template: `
    <figure
      class="relative mx-auto max-w-sm rounded-[1.75rem] bg-snow px-6 pt-12 pb-5 text-center text-night-900 shadow-[0_30px_60px_-26px_rgba(0,3,12,0.95)]"
    >
      <span class="absolute top-3.5 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full bg-night-900" aria-hidden="true"></span>
      <svg
        class="pointer-events-none absolute -top-9 left-1/2 h-16 w-24 -translate-x-1/2"
        viewBox="0 0 96 64"
        fill="none"
        aria-hidden="true"
      >
        <path d="M48 56C18 42 20 5 48 5s30 37 0 51" stroke="#ef233c" stroke-width="2.5" stroke-linecap="round" />
      </svg>

      <p class="text-sm font-bold text-night-700">{{ label() }}</p>
      <p class="font-display mt-2 text-[2.75rem] leading-[1.1] font-bold text-balance break-words">
        {{ name() }}
      </p>
      <p class="mt-3 flex items-center justify-center gap-2 text-sm font-bold text-night-700">
        <app-family-avatar [emblem]="emblem()" [color]="color()" size="sm" />
        {{ family() }}
      </p>
      <figcaption class="mt-5 border-t-2 border-dashed border-night-900/20 pt-3.5 text-sm font-semibold text-night-700">
        {{ footer() }}
      </figcaption>
    </figure>
  `,
})
export class GiftTagComponent {
  readonly label = input.required<string>();
  readonly name = input.required<string>();
  readonly family = input('');
  readonly emblem = input('snowflake');
  readonly color = input('#0284c7');
  readonly footer = input('');
}
