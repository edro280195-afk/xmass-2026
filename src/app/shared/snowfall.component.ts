import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Flake {
  left: string;
  size: string;
  duration: string;
  delay: string;
  opacity: number;
}

@Component({
  selector: 'app-snowfall',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <!-- Top fairy lights garland -->
      <div class="flex w-full justify-around px-4 pt-1 opacity-75">
        @for (light of lights; track $index) {
          <span
            class="animate-twinkle h-2 w-2 rounded-full"
            [style.background]="light.color"
            [style.box-shadow]="'0 0 12px 3px ' + light.color"
            [style.animation-delay]="light.delay"
          ></span>
        }
      </div>

      <!-- Subtle snowflakes -->
      @for (flake of flakes; track $index) {
        <span
          class="animate-snow absolute -top-6 rounded-full bg-white"
          [style.left]="flake.left"
          [style.width]="flake.size"
          [style.height]="flake.size"
          [style.animation-duration]="flake.duration"
          [style.animation-delay]="flake.delay"
          [style.opacity]="flake.opacity"
        ></span>
      }
    </div>
  `,
})
export class SnowfallComponent {
  readonly lights = Array.from({ length: 16 }, (_, idx) => {
    const palette = ['#fbbf24', '#ef4444', '#34d399', '#fde68a'];
    return {
      color: palette[idx % palette.length],
      delay: `${(idx * 0.27).toFixed(2)}s`,
    };
  });

  readonly flakes: Flake[] = Array.from({ length: 24 }, (_, idx) => ({
    left: `${(idx * 4.3 + ((idx * 17) % 7)) % 100}%`,
    size: `${3 + (idx % 4) * 1.5}px`,
    duration: `${11 + (idx % 7) * 2.4}s`,
    delay: `${-((idx * 1.9) % 15)}s`,
    opacity: 0.25 + (idx % 4) * 0.14,
  }));
}
