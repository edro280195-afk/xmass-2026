import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FestiveIconComponent } from './festive-icon.component';

type AvatarSize = 'sm' | 'md' | 'lg' | 'xl';

const BOX: Record<AvatarSize, string> = {
  sm: 'h-9 w-9',
  md: 'h-12 w-12',
  lg: 'h-16 w-16',
  xl: 'h-24 w-24',
};

const GLYPH: Record<AvatarSize, string> = {
  sm: 'h-4.5 w-4.5',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-12 w-12',
};

/** El escudo de cada familia: su color y su emblema, como una esfera del árbol. */
@Component({
  selector: 'app-family-avatar',
  imports: [FestiveIconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'inline-flex shrink-0' },
  template: `
    <span
      class="grid place-items-center rounded-full text-white shadow-[inset_0_1px_1px_rgba(255,255,255,0.45),inset_0_-6px_10px_rgba(2,8,21,0.28)] ring-1 ring-white/20"
      [class]="boxClass()"
      [style.background]="background()"
    >
      <app-festive-icon [name]="emblem()" [sizeClass]="glyphClass()" />
    </span>
  `,
})
export class FamilyAvatarComponent {
  readonly emblem = input<string>('snowflake');
  readonly color = input<string>('#0284c7');
  readonly size = input<AvatarSize>('md');

  readonly boxClass = computed(() => BOX[this.size()]);
  readonly glyphClass = computed(() => GLYPH[this.size()]);
  readonly background = computed(() => {
    const color = this.color() || '#0284c7';
    return `linear-gradient(150deg, color-mix(in srgb, ${color} 82%, white), ${color} 45%, color-mix(in srgb, ${color} 62%, #020815))`;
  });
}
