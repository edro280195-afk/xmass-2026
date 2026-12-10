import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type EmblemKey =
  | 'snowflake'
  | 'pine'
  | 'star'
  | 'gift'
  | 'crown'
  | 'bell'
  | 'compass'
  | 'spark';

export const FAMILY_EMBLEMS: Array<{ key: EmblemKey; label: string }> = [
  { key: 'snowflake', label: 'Copo' },
  { key: 'pine', label: 'Pino' },
  { key: 'star', label: 'Estrella' },
  { key: 'gift', label: 'Regalo' },
  { key: 'crown', label: 'Corona' },
  { key: 'bell', label: 'Campana' },
  { key: 'compass', label: 'Norte' },
  { key: 'spark', label: 'Destello' },
];

const VALID_KEYS = new Set<string>(FAMILY_EMBLEMS.map((e) => e.key));

@Component({
  selector: 'app-festive-icon',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @switch (resolvedKey()) {
      @case ('pine') {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 3l4.5 6.5h-2.5l3.5 5.5H14l3 4H7l3-4H6.5L10 9.5H7.5L12 3z" />
          <path d="M12 19v2.5" />
        </svg>
      }
      @case ('star') {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      }
      @case ('gift') {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3" y="8" width="18" height="4" rx="1" />
          <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
          <path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" />
        </svg>
      }
      @case ('crown') {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M2 18h20l-2-11-4.5 4.5L12 5l-3.5 6.5L4 7 2 18z" />
          <path d="M4 21h16" />
        </svg>
      }
      @case ('bell') {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.73 21a2 2 0 0 1-3.46 0" />
        </svg>
      }
      @case ('compass') {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="9.5" />
          <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
        </svg>
      }
      @case ('spark') {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2.5l2.2 6.3L20.5 11l-6.3 2.2L12 19.5l-2.2-6.3L3.5 11l6.3-2.2L12 2.5z" />
          <path d="M18.5 3.5v3M20 5h-3" />
        </svg>
      }
      @default {
        <svg [attr.class]="sizeClass()" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 2v20M4.93 4.93l14.14 14.14M2 12h20M4.93 19.07L19.07 4.93" />
          <path d="M12 6l-2-2m2 2l2-2M12 18l-2 2m2-2l2 2M6 12l-2-2m2 2l-2 2M18 12l2-2m-2 2l2 2" />
        </svg>
      }
    }
  `,
})
export class FestiveIconComponent {
  readonly name = input<string>('snowflake');
  readonly sizeClass = input<string>('h-6 w-6');

  readonly resolvedKey = computed<EmblemKey>(() => {
    const raw = (this.name() || '').trim().toLowerCase();
    if (VALID_KEYS.has(raw)) {
      return raw as EmblemKey;
    }
    // Graceful fallback if legacy seed row has a non-key symbol
    if (raw.includes('👑') || raw.includes('🎅')) return 'crown';
    if (raw.includes('🎄')) return 'pine';
    if (raw.includes('⭐') || raw.includes('🌟')) return 'star';
    if (raw.includes('🎁')) return 'gift';
    if (raw.includes('🧝') || raw.includes('✨')) return 'spark';
    if (raw.includes('🔔') || raw.includes('🎶')) return 'bell';
    return 'snowflake';
  });
}
