import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Caja de regalo. Cuando `open` es verdadero, la tapa vuela y sale la luz. */
@Component({
  selector: 'app-gift-box',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true', '[class.is-open]': 'open()' },
  template: `
    <svg viewBox="0 0 240 230" class="h-full w-full overflow-visible">
      <defs>
        <linearGradient id="giftBody" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stop-color="#ef233c" />
          <stop offset="0.55" stop-color="#d90429" />
          <stop offset="1" stop-color="#8d0620" />
        </linearGradient>
        <linearGradient id="giftLid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#ff4d62" />
          <stop offset="1" stop-color="#c00a2b" />
        </linearGradient>
        <radialGradient id="giftLight">
          <stop offset="0" stop-color="#fff4d6" />
          <stop offset="0.45" stop-color="#ffd58a" stop-opacity="0.6" />
          <stop offset="1" stop-color="#ffd58a" stop-opacity="0" />
        </radialGradient>
      </defs>

      <ellipse cx="120" cy="212" rx="90" ry="11" fill="#020815" opacity="0.5" />
      <ellipse class="light" cx="120" cy="104" rx="112" ry="86" fill="url(#giftLight)" />

      <rect x="54" y="108" width="132" height="100" rx="9" fill="url(#giftBody)" />
      <rect x="108" y="108" width="24" height="100" fill="#f4f9ff" />
      <rect x="108" y="108" width="6" height="100" fill="#cfe4fb" />

      <g class="lid">
        <rect x="44" y="84" width="152" height="32" rx="8" fill="url(#giftLid)" />
        <rect x="108" y="84" width="24" height="32" fill="#f4f9ff" />
        <path
          d="M120 84C94 84 68 72 76 53c8-18 37-4 44 31C127 49 156 35 164 53c8 19-18 31-44 31Z"
          fill="#f4f9ff"
        />
        <path d="M112 76c-8-14-20-21-25-16s7 14 25 16Zm16 0c8-14 20-21 25-16s-7 14-25 16Z" fill="#bcd9f5" />
        <circle cx="120" cy="82" r="9" fill="#f4f9ff" />
      </g>

      <g stroke="#e6f4ff" stroke-width="1.8" stroke-linecap="round">
        <path class="animate-twinkle" d="M34 62v16M26 70h16M28.500 64.500l11 11M39.500 64.500l-11 11" />
        <path class="animate-twinkle" style="animation-delay: -0.9s" d="M206 40v12M200 46h12M202 42l8 8M210 42l-8 8" />
        <path class="animate-twinkle" style="animation-delay: -1.7s" d="M214 136v10M209 141h10" />
      </g>
    </svg>
  `,
  styles: `
    .lid {
      transform-box: fill-box;
      transform-origin: 20% 100%;
      transition: transform 0.7s cubic-bezier(0.16, 1, 0.3, 1);
    }
    .light {
      opacity: 0;
      transform-origin: 120px 104px;
      transform: scale(0.4);
      transition:
        opacity 0.6s ease,
        transform 0.9s cubic-bezier(0.16, 1, 0.3, 1);
    }
    :host(.is-open) .lid {
      transform: translate(-14px, -52px) rotate(-17deg);
    }
    :host(.is-open) .light {
      opacity: 1;
      transform: scale(1);
    }
  `,
})
export class GiftBoxComponent {
  readonly open = input(false);
}
