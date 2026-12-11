import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { mediaUrl, storeName } from '../../core/format';
import { Wish } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

/**
 * La lista de deseos tal como la ve quien va a regalar: cada idea en grande,
 * con su foto. Las que no tienen foto salen envueltas para regalo.
 */
@Component({
  selector: 'app-wish-showcase',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block text-left' },
  template: `
    <ul class="space-y-5">
      @for (wish of items(); track wish.id) {
        <li
          class="rise overflow-hidden rounded-[1.75rem] bg-snow text-night-900 shadow-[0_24px_48px_-28px_rgba(0,3,12,0.95)]"
          [style.--i]="$index"
        >
          @if (wish.imagePath && !broken().includes(wish.id)) {
            <div class="aspect-[4/3] border-b-2 border-dashed border-night-900/15 bg-white p-3">
              <img
                [src]="media(wish.imagePath)"
                [alt]="wish.title"
                loading="lazy"
                referrerpolicy="no-referrer"
                class="h-full w-full rounded-2xl object-contain"
                (error)="markBroken(wish.id)"
              />
            </div>
          } @else {
            <div class="relative h-24 overflow-hidden" [class]="$even ? 'bg-berry-600' : 'bg-night-700'" aria-hidden="true">
              <span class="absolute inset-y-0 left-12 w-4 bg-snow/90"></span>
              <span class="absolute inset-x-0 top-[3.25rem] h-4 bg-snow/90"></span>
              <svg class="absolute top-7 left-4 h-14 w-20 drop-shadow-md" viewBox="0 0 80 56" fill="#f4f9ff">
                <path d="M37 33 23 52l8-1 3 5 9-21zM43 33l14 19-8-1-3 5-9-21z" />
                <path
                  fill-rule="evenodd"
                  d="M40 32C30 12 6 9 7 23c1 12 20 14 33 9zm-5-2c-9-1-20-4-20-8 0-5 12-2 20 8zM40 32c10-20 34-23 33-9-1 12-20 14-33 9zm5-2c9-1 20-4 20-8 0-5-12-2-20 8z"
                />
                <rect x="33" y="26" width="14" height="13" rx="5" stroke="#03091a" stroke-opacity="0.2" />
              </svg>
            </div>
          }

          <div class="px-5 pt-4 pb-5">
            <p class="font-display text-[1.45rem] leading-snug font-bold break-words">{{ wish.title }}</p>
            @if (wish.notes) {
              <p class="mt-1.5 text-[0.9375rem] leading-relaxed break-words text-night-700">{{ wish.notes }}</p>
            }
            @if (wish.price) {
              <p class="mt-2.5 text-lg font-bold text-berry-600">{{ wish.price }}</p>
            }
            @if (wish.url) {
              <a class="btn mt-4 w-full bg-night-900 text-snow" [href]="wish.url" target="_blank" rel="noopener noreferrer">
                Ver en {{ store(wish.url) }}
                <app-icon name="external" size="h-4 w-4" />
              </a>
            }
          </div>
        </li>
      } @empty {
        <li class="rounded-[1.75rem] border-2 border-dashed border-glacier-200/30 px-6 py-8 text-center">
          <app-icon name="gift" size="h-10 w-10" class="text-glacier-300" />
          <p class="lede mt-3">{{ emptyText() }}</p>
        </li>
      }
    </ul>
  `,
})
export class WishShowcaseComponent {
  readonly items = input.required<Wish[]>();
  readonly emptyText = input('Todavía no hay nada en la lista.');

  readonly media = mediaUrl;
  readonly store = storeName;
  readonly broken = signal<string[]>([]);

  markBroken(id: string): void {
    this.broken.update((ids) => [...ids, id]);
  }
}
