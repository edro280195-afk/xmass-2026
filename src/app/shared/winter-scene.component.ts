import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Dot {
  x: number;
  y: number;
  r: number;
  delay: string;
}

interface Pine {
  x: number;
  y: number;
  s: number;
}

/**
 * Escena de Nochebuena dibujada a mano: montañas, pinos y una casa con la luz
 * prendida. Es la portada mientras la familia no suba su propia foto.
 */
@Component({
  selector: 'app-winter-scene',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'block', 'aria-hidden': 'true' },
  template: `
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" class="h-full w-full">
      <defs>
        <radialGradient id="wsMoonGlow">
          <stop offset="0" stop-color="#dff1ff" stop-opacity="0.55" />
          <stop offset="0.35" stop-color="#7dd3fc" stop-opacity="0.18" />
          <stop offset="1" stop-color="#7dd3fc" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="wsWarmGlow">
          <stop offset="0" stop-color="#ffd58a" stop-opacity="0.6" />
          <stop offset="1" stop-color="#ffb347" stop-opacity="0" />
        </radialGradient>
        <linearGradient id="wsFar" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#1b4485" />
          <stop offset="1" stop-color="#0e2a5c" />
        </linearGradient>
        <linearGradient id="wsGround" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stop-color="#cfe6ff" />
          <stop offset="0.38" stop-color="#5b8bcc" />
          <stop offset="1" stop-color="#071a3e" />
        </linearGradient>
      </defs>

      @for (star of stars; track $index) {
        <circle
          [attr.cx]="star.x"
          [attr.cy]="star.y"
          [attr.r]="star.r"
          fill="#e6f4ff"
          class="animate-twinkle"
          [style.animation-delay]="star.delay"
        />
      }

      <circle cx="318" cy="106" r="70" fill="url(#wsMoonGlow)" />
      <circle cx="318" cy="106" r="19" fill="#f4faff" />
      <circle cx="312" cy="101" r="3.6" fill="#d6e8fb" />
      <circle cx="324" cy="113" r="2.4" fill="#d6e8fb" />

      <!-- Montañas lejanas -->
      <path
        d="M0 196 62 128 98 168 152 98 218 176 264 130 332 192 372 152 400 174V300H0Z"
        fill="url(#wsFar)"
      />
      <g fill="#cbe3fb" opacity="0.85">
        <path d="M152 98 129 125 140 122 149 133 159 121 172 126Z" />
        <path d="M62 128 47 145 56 143 63 151 70 142 78 146Z" />
        <path d="M264 130 249 146 258 144 265 151 272 143 280 147Z" />
      </g>

      <!-- Loma intermedia con pinos -->
      <path d="M0 216C55 188 118 202 178 218S300 184 400 206V300H0Z" fill="#0e2857" />
      @for (pine of farPines; track $index) {
        <path
          [attr.transform]="'translate(' + pine.x + ' ' + pine.y + ') scale(' + pine.s + ')'"
          d="M0-60 11-41H5L17-22H9L22 0H-22L-9-22H-17L-5-41H-11Z"
          fill="#0a1f47"
        />
      }

      <!-- Suelo nevado -->
      <path d="M0 250C72 232 152 262 232 250S352 232 400 244V300H0Z" fill="url(#wsGround)" />

      <!-- Casa -->
      <ellipse cx="268" cy="248" rx="66" ry="30" fill="url(#wsWarmGlow)" />
      <rect x="283" y="190" width="10" height="22" fill="#132a52" />
      <rect x="281" y="187" width="14" height="5" rx="2" fill="#eef7ff" />
      <rect x="236" y="214" width="64" height="38" fill="#1d3a6b" />
      <path d="M226 220 268 186 310 220Z" fill="#132a52" />
      <path d="M224 220 268 184 312 220 303 221 268 193 233 221Z" fill="#eef7ff" />
      <g fill="#ffd58a">
        <rect x="242" y="224" width="14" height="13" rx="1.5" />
        <rect x="280" y="224" width="14" height="13" rx="1.5" />
        <circle cx="268" cy="207" r="4.5" />
      </g>
      <path d="M249 224v13M242 230.500h14M287 224v13M280 230.500h14" stroke="#8a5a1d" stroke-width="1" />
      <rect x="262" y="231" width="12" height="21" rx="1.5" fill="#a30f28" />
      <circle cx="268" cy="237" r="3.2" fill="none" stroke="#3f8f6a" stroke-width="1.8" />

      <!-- Humo de la chimenea -->
      <g fill="#dcecff">
        <circle cx="290" cy="178" r="4" opacity="0.4" class="smoke" />
        <circle cx="296" cy="167" r="5.500" opacity="0.28" class="smoke" style="animation-delay: -1.2s" />
        <circle cx="304" cy="153" r="7" opacity="0.16" class="smoke" style="animation-delay: -2.4s" />
      </g>

      <!-- Árbol adornado -->
      <g transform="translate(190 258)">
        <path d="M0-62 12-42H6L19-22H11L25 0H-25L-11-22H-19L-6-42H-12Z" fill="#0f4a4f" />
        <path d="M0-72 2.200-66 8.600-65.800 3.600-61.800 5.300-55.600 0-59.200-5.300-55.600-3.600-61.800-8.600-65.800-2.200-66Z" fill="#ffd58a" />
        <g class="animate-twinkle">
          <circle cx="-5" cy="-37" r="2.6" fill="#ef233c" />
          <circle cx="8" cy="-17" r="2.6" fill="#ffd58a" />
          <circle cx="-14" cy="-6" r="2.6" fill="#7dd3fc" />
        </g>
        <g class="animate-twinkle" style="animation-delay: -1.3s">
          <circle cx="6" cy="-33" r="2.4" fill="#7dd3fc" />
          <circle cx="-8" cy="-18" r="2.4" fill="#ffd58a" />
          <circle cx="13" cy="-5" r="2.4" fill="#ef233c" />
        </g>
      </g>

      <!-- Pinos de primer plano -->
      @for (pine of nearPines; track $index) {
        <g [attr.transform]="'translate(' + pine.x + ' ' + pine.y + ') scale(' + pine.s + ')'">
          <path d="M0-60 11-41H5L17-22H9L22 0H-22L-9-22H-17L-5-41H-11Z" fill="#06163a" />
          <path d="M0-60 6.500-49 1.500-51-3-47.500-6.500-49Z" fill="#cfe6ff" opacity="0.8" />
        </g>
      }
    </svg>
  `,
  styles: `
    .smoke {
      animation: puff 3.6s ease-in-out infinite;
    }
    @keyframes puff {
      50% {
        transform: translate(5px, -7px);
      }
    }
  `,
})
export class WinterSceneComponent {
  readonly stars: Dot[] = Array.from({ length: 26 }, (_, i) => ({
    x: (i * 67 + 23) % 396,
    y: 14 + ((i * 41) % 104),
    r: 0.6 + (i % 3) * 0.45,
    delay: `${-((i * 0.37) % 2.6).toFixed(2)}s`,
  }));

  readonly farPines: Pine[] = [
    { x: 24, y: 232, s: 0.72 },
    { x: 50, y: 226, s: 0.52 },
    { x: 112, y: 226, s: 0.6 },
    { x: 136, y: 232, s: 0.8 },
    { x: 330, y: 220, s: 0.62 },
    { x: 354, y: 226, s: 0.84 },
  ];

  readonly nearPines: Pine[] = [
    { x: 30, y: 286, s: 1.45 },
    { x: 76, y: 292, s: 0.9 },
    { x: 372, y: 282, s: 1.35 },
    { x: 340, y: 292, s: 0.82 },
  ];
}
