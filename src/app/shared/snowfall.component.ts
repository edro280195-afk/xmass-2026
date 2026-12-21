import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  NgZone,
  signal,
  viewChild,
} from '@angular/core';
import { TenantStateService } from '../core/tenant-state.service';

interface SnowParticle {
  x: number;
  y: number;
  radius: number;
  depth: number; // 0.25 (far) .. 1.0 (near)
  vy: number;
  vx: number;
  phase: number;
  flutterSpeed: number;
  flutterAmp: number;
  opacity: number;
  isBokeh: boolean;
  tintBlue: boolean;
}

interface PolarStar {
  left: string;
  top: string;
  size: string;
  delay: string;
  duration: string;
}

interface StringBulb {
  id: number;
  x: number;
  y: number;
  tiltDeg: number;
  colorCore: string;
  colorMid: string;
  colorGlow: string;
  gradId: string;
  glowId: string;
  duration: string;
  delay: string;
}

@Component({
  selector: 'app-snowfall',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      @keyframes bulbBreathe {
        0%,
        100% {
          opacity: 0.78;
        }
        45% {
          opacity: 1;
        }
        72% {
          opacity: 0.88;
        }
      }

      @keyframes haloPulse {
        0%,
        100% {
          opacity: 0.32;
          transform: scale(0.92);
        }
        45% {
          opacity: 0.68;
          transform: scale(1.14);
        }
        72% {
          opacity: 0.44;
          transform: scale(0.99);
        }
      }

      @keyframes starTwinkle {
        0%,
        100% {
          opacity: 0.2;
          transform: scale(0.8);
        }
        50% {
          opacity: 0.92;
          transform: scale(1.25);
        }
      }

      .bulb-glass {
        animation-name: bulbBreathe;
        animation-timing-function: ease-in-out;
        animation-iteration-count: infinite;
      }

      .bulb-halo {
        transform-box: fill-box;
        transform-origin: center;
        animation-name: haloPulse;
        animation-timing-function: ease-in-out;
        animation-iteration-count: infinite;
      }

      .polar-star {
        animation-name: starTwinkle;
        animation-timing-function: ease-in-out;
        animation-iteration-count: infinite;
      }
    `,
  ],
  template: `
    <div class="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      <!-- Subtle 2000s Polar Night moonlight beam & twinkling upper sky stars -->
      <div
        class="absolute -top-24 left-1/2 h-[340px] w-[520px] -translate-x-1/2 rounded-full bg-sky-300/15 blur-3xl sm:w-[760px]"
      ></div>

      @for (st of stars; track $index) {
        <span
          class="polar-star absolute rounded-full bg-sky-100 shadow-[0_0_8px_rgba(186,230,253,0.9)]"
          [style.left]="st.left"
          [style.top]="st.top"
          [style.width]="st.size"
          [style.height]="st.size"
          [style.animation-delay]="st.delay"
          [style.animation-duration]="st.duration"
        ></span>
      }

      <!-- Realistic multi-layer polar snowfall canvas -->
      <canvas #snowCanvas class="absolute inset-0 h-full w-full"></canvas>
    </div>

    <!-- Las luces cuelgan del inicio de la página y se van al bajar, para no tapar el texto -->
    <div class="pointer-events-none absolute inset-x-0 top-0 z-20 overflow-hidden" aria-hidden="true">
        <svg
          [attr.viewBox]="'0 0 ' + svgWidth() + ' 112'"
          preserveAspectRatio="none"
          class="h-[64px] w-full sm:h-[84px]"
        >
          <defs>
            <linearGradient id="cordGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#1e3a5f" />
              <stop offset="50%" stop-color="#0b1830" />
              <stop offset="100%" stop-color="#040b18" />
            </linearGradient>

            <linearGradient id="socketGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#10203a" />
              <stop offset="48%" stop-color="#35547a" />
              <stop offset="100%" stop-color="#091326" />
            </linearGradient>

            @for (b of bulbs(); track b.id) {
              <radialGradient [attr.id]="b.gradId" cx="38%" cy="32%" r="68%">
                <stop offset="0%" stop-color="#ffffff" />
                <stop offset="34%" [attr.stop-color]="b.colorCore" />
                <stop offset="78%" [attr.stop-color]="b.colorMid" />
                <stop offset="100%" [attr.stop-color]="b.colorGlow" stop-opacity="0.9" />
              </radialGradient>

              <radialGradient [attr.id]="b.glowId" cx="50%" cy="50%" r="50%">
                <stop offset="0%" [attr.stop-color]="b.colorCore" stop-opacity="0.82" />
                <stop offset="38%" [attr.stop-color]="b.colorMid" stop-opacity="0.34" />
                <stop offset="100%" [attr.stop-color]="b.colorGlow" stop-opacity="0" />
              </radialGradient>
            }
          </defs>

          <!-- Shadow wire underneath for depth -->
          <path
            [attr.d]="wirePath()"
            fill="none"
            stroke="rgba(2, 6, 20, 0.65)"
            stroke-width="3.6"
            transform="translate(0, 2)"
          />
          <!-- Main draped midnight insulated cable -->
          <path
            [attr.d]="wirePath()"
            fill="none"
            stroke="url(#cordGrad)"
            stroke-width="2.4"
            stroke-linecap="round"
          />
          <!-- Frosty specular shimmer along the twisted wire -->
          <path
            [attr.d]="wirePath()"
            fill="none"
            stroke="rgba(186, 230, 253, 0.24)"
            stroke-width="0.9"
            stroke-dasharray="5 7"
          />

          <!-- Bulbs hanging naturally along the catenary curve -->
          @for (b of bulbs(); track b.id) {
            <g [attr.transform]="'translate(' + b.x + ',' + b.y + ') rotate(' + b.tiltDeg + ')'">
              <!-- Luminous cold-night atmospheric halo -->
              <circle
                cx="0"
                cy="20"
                r="35"
                [attr.fill]="'url(#' + b.glowId + ')'"
                class="bulb-halo"
                [style.animation-duration]="b.duration"
                [style.animation-delay]="b.delay"
              />

              <!-- Wire clip stem -->
              <rect x="-1.6" y="-2" width="3.2" height="5" rx="1" fill="#132642" />

              <!-- Ribbed metallic-slate socket -->
              <path
                d="M-4.2 2.5 L4.2 2.5 L3.6 10.5 L-3.6 10.5 Z"
                fill="url(#socketGrad)"
                stroke="#060f20"
                stroke-width="0.6"
              />
              <line x1="-3.8" y1="5.2" x2="3.8" y2="5.2" stroke="#081429" stroke-width="0.7" />
              <line x1="-3.6" y1="7.8" x2="3.6" y2="7.8" stroke="#081429" stroke-width="0.7" />

              <!-- Teardrop C9 glass bulb -->
              <g
                class="bulb-glass"
                [style.animation-duration]="b.duration"
                [style.animation-delay]="b.delay"
              >
                <path
                  d="M-3.5 10.4 C-6.4 13.5 -6.8 21.5 -3.6 26.8 C-1.8 29.7 1.8 29.7 3.6 26.8 C6.8 21.5 6.4 13.5 3.5 10.4 Z"
                  [attr.fill]="'url(#' + b.gradId + ')'"
                />
                <!-- Glowing filament inside -->
                <path
                  d="M-1.2 12.2 L-0.7 19.2 Q0 21.4 0.7 19.2 L1.2 12.2"
                  fill="none"
                  stroke="#ffffff"
                  stroke-width="0.95"
                  stroke-linecap="round"
                  opacity="0.95"
                />
                <!-- Crisp glass reflection arc -->
                <path
                  d="M-3.2 14.2 C-4.3 17.2 -4.2 21.2 -2.6 24.1"
                  fill="none"
                  stroke="rgba(255,255,255,0.68)"
                  stroke-width="1.1"
                  stroke-linecap="round"
                />
              </g>
            </g>
          }
        </svg>
    </div>
  `,
})
export class SnowfallComponent implements AfterViewInit {
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly tenantState = inject(TenantStateService);

  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('snowCanvas');

  readonly svgWidth = signal(420);
  readonly wirePath = signal('');
  readonly bulbs = signal<StringBulb[]>([]);

  readonly stars: PolarStar[] = Array.from({ length: 18 }, (_, i) => ({
    left: `${(i * 5.7 + ((i * 19) % 9)) % 98}%`,
    top: `${6 + ((i * 13) % 34)}%`,
    size: `${1.6 + (i % 3) * 0.9}px`,
    delay: `${-((i * 0.57) % 4).toFixed(2)}s`,
    duration: `${(2.6 + (i % 4) * 0.9).toFixed(2)}s`,
  }));

  private particles: SnowParticle[] = [];
  private sprites: Record<'w' | 'b' | 'wb' | 'bb', HTMLCanvasElement> | null = null;
  private rafId = 0;
  private paused = false;
  private prefersReduced = false;
  private lastBucket = '';
  private width = 0;
  private height = 0;
  private windTarget = 0.25;
  private windCurrent = 0.25;
  private renderFrameFn: (() => void) | null = null;

  constructor() {
    effect(() => {
      const studioOpen = this.tenantState.studioActive();
      this.syncRunning(studioOpen || document.hidden);
    });
  }

  // Iconic 2000s Polar Cold Christmas bulb palette (Ice White, Glacier Blue, Holiday Red, Frost Cyan)
  private readonly bulbPalette = [
    { core: '#f0f9ff', mid: '#7dd3fc', glow: '#0284c7' }, // Glacier ice blue
    { core: '#ffe4e6', mid: '#ef233c', glow: '#991b1b' }, // Classic Coca-Cola holiday red
    { core: '#ffffff', mid: '#e0f2fe', glow: '#38bdf8' }, // Crisp polar starlight white
    { core: '#cffafe', mid: '#22d3ee', glow: '#0e7490' }, // Frosted arctic cyan
    { core: '#dbeafe', mid: '#3b82f6', glow: '#1d4ed8' }, // Pepsi winter cobalt blue
  ];

  ngAfterViewInit(): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;

    this.sprites = this.buildSprites();
    this.buildGarland(window.innerWidth);
    this.setupCanvas(canvas);

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        this.buildGarland(window.innerWidth);
        this.setupCanvas(canvas);
      }, 120);
    };

    const onPointerMove = (e: PointerEvent) => {
      const normalized = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 0.9;
      this.windTarget = 0.18 + normalized;
    };

    const onVisibility = () => {
      this.syncRunning(document.hidden || this.tenantState.studioActive());
    };

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('visibilitychange', onVisibility, { passive: true });

    this.ngZone.runOutsideAngular(() => {
      this.startLoop(canvas);
    });

    this.destroyRef.onDestroy(() => {
      window.clearTimeout(resizeTimer);
      cancelAnimationFrame(this.rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    });
  }

  private syncRunning(shouldPause: boolean): void {
    if (this.paused === shouldPause) return;
    this.paused = shouldPause;
    if (shouldPause) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    } else if (!this.prefersReduced && this.renderFrameFn && !this.rafId) {
      this.ngZone.runOutsideAngular(() => {
        this.rafId = requestAnimationFrame(this.renderFrameFn!);
      });
    }
  }

  /** Pre-renderiza 4 texturas de copo una sola vez: evita crear miles de gradientes por segundo. */
  private buildSprites(): Record<'w' | 'b' | 'wb' | 'bb', HTMLCanvasElement> {
    const make = (blue: boolean, bokeh: boolean): HTMLCanvasElement => {
      const size = bokeh ? 32 : 20;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      if (!ctx) return c;
      const half = size / 2;
      const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
      if (blue) {
        grad.addColorStop(0, 'rgba(240, 249, 255, 1)');
        grad.addColorStop(bokeh ? 0.5 : 0.55, 'rgba(186, 230, 253, 0.58)');
        grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
        grad.addColorStop(bokeh ? 0.5 : 0.55, 'rgba(224, 242, 254, 0.55)');
        grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      return c;
    };
    return {
      w: make(false, false),
      b: make(true, false),
      wb: make(false, true),
      bb: make(true, true),
    };
  }

  private buildGarland(viewportWidth: number): void {
    const bucket = viewportWidth < 640 ? 'm' : viewportWidth < 1024 ? 't' : 'd';
    if (bucket === this.lastBucket) return;
    this.lastBucket = bucket;
    const isMobile = bucket === 'm';
    const isTablet = bucket === 't';
    const w = isMobile ? 420 : isTablet ? 860 : 1440;
    const swags = isMobile ? 2 : isTablet ? 3 : 5;
    const bulbsPerSwag = isMobile ? 5 : 6;
    const sagDepth = isMobile ? 42 : 46;
    const baseY = 6;
    const segW = w / swags;

    let d = `M 0 ${baseY}`;
    const builtBulbs: StringBulb[] = [];
    let bulbId = 0;

    for (let s = 0; s < swags; s++) {
      const x0 = s * segW;
      const x2 = (s + 1) * segW;
      const cx = (x0 + x2) / 2;
      const cy = baseY + sagDepth;
      d += ` Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${x2.toFixed(1)} ${baseY}`;

      for (let k = 1; k <= bulbsPerSwag; k++) {
        const t = k / (bulbsPerSwag + 1);
        const mt = 1 - t;
        const bx = mt * mt * x0 + 2 * mt * t * cx + t * t * x2;
        const by = mt * mt * baseY + 2 * mt * t * cy + t * t * baseY;
        const dx = 2 * mt * (cx - x0) + 2 * t * (x2 - cx);
        const dy = 2 * mt * (cy - baseY) + 2 * t * (baseY - cy);
        const tangentDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
        const tiltDeg = Number((tangentDeg * 0.35).toFixed(1));

        const palette = this.bulbPalette[bulbId % this.bulbPalette.length];
        builtBulbs.push({
          id: bulbId,
          x: Number(bx.toFixed(1)),
          y: Number(by.toFixed(1)),
          tiltDeg,
          colorCore: palette.core,
          colorMid: palette.mid,
          colorGlow: palette.glow,
          gradId: `bulbGrad_${bulbId}`,
          glowId: `bulbGlow_${bulbId}`,
          duration: `${(2.8 + ((bulbId * 0.73) % 2.4)).toFixed(2)}s`,
          delay: `${-((bulbId * 0.61) % 3.6).toFixed(2)}s`,
        });
        bulbId++;
      }
    }

    this.svgWidth.set(w);
    this.wirePath.set(d);
    this.bulbs.set(builtBulbs);
  }

  private setupCanvas(canvas: HTMLCanvasElement): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    canvas.width = Math.floor(this.width * dpr);
    canvas.height = Math.floor(this.height * dpr);
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const targetCount = this.width < 640 ? 48 : this.width < 1024 ? 76 : 108;
    if (this.particles.length === 0) {
      this.particles = Array.from({ length: targetCount }, () =>
        this.createParticle(Math.random() * this.height),
      );
    } else if (this.particles.length < targetCount) {
      while (this.particles.length < targetCount) {
        this.particles.push(this.createParticle(Math.random() * this.height));
      }
    } else if (this.particles.length > targetCount) {
      this.particles.length = targetCount;
    }
  }

  private createParticle(initialY?: number): SnowParticle {
    const depth = 0.25 + Math.random() * 0.75;
    const isBokeh = depth > 0.87 && Math.random() > 0.52;
    const radius = isBokeh ? 4.0 + Math.random() * 2.6 : 1.0 + depth * 2.5;

    return {
      x: Math.random() * this.width,
      y: initialY !== undefined ? initialY : -12 - Math.random() * 40,
      radius,
      depth,
      vy: 0.38 + depth * 1.18 + Math.random() * 0.25,
      vx: (Math.random() - 0.5) * 0.28,
      phase: Math.random() * Math.PI * 2,
      flutterSpeed: 0.008 + Math.random() * 0.014,
      flutterAmp: 0.35 + depth * 0.88,
      opacity: isBokeh ? 0.2 + Math.random() * 0.18 : 0.3 + depth * 0.65,
      isBokeh,
      tintBlue: Math.random() > 0.6,
    };
  }

  private startLoop(canvas: HTMLCanvasElement): void {
    const ctx = canvas.getContext('2d');
    if (!ctx || !this.sprites) return;
    const sprites = this.sprites;

    // Con "reducir movimiento" activado se dibuja la nieve quieta, una sola vez.
    this.prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const prefersReduced = this.prefersReduced;

    let tick = 0;

    const render = () => {
      if (this.paused) {
        this.rafId = 0;
        return;
      }
      ctx.clearRect(0, 0, this.width, this.height);
      tick += 1;

      const ambientBreeze = Math.sin(tick * 0.0045) * 0.34 + Math.cos(tick * 0.0021) * 0.18;
      this.windCurrent += (this.windTarget + ambientBreeze - this.windCurrent) * 0.015;

      const speedScale = prefersReduced ? 0 : 1;

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        p.phase += p.flutterSpeed * speedScale;
        p.y += p.vy * speedScale;
        p.x += (p.vx + this.windCurrent * p.depth + Math.sin(p.phase) * p.flutterAmp) * speedScale;

        if (p.x > this.width + 16) p.x = -16;
        if (p.x < -16) p.x = this.width + 16;
        if (p.y > this.height + 16) {
          this.particles[i] = this.createParticle();
          continue;
        }

        const spread = p.radius * (p.isBokeh ? 2.3 : 1.6);
        const sprite = p.isBokeh
          ? p.tintBlue
            ? sprites.bb
            : sprites.wb
          : p.tintBlue
            ? sprites.b
            : sprites.w;
        ctx.globalAlpha = p.opacity;
        ctx.drawImage(sprite, p.x - spread, p.y - spread, spread * 2, spread * 2);
      }
      ctx.globalAlpha = 1;

      if (!prefersReduced) this.rafId = requestAnimationFrame(render);
    };

    this.renderFrameFn = render;
    this.paused = document.hidden || this.tenantState.studioActive();
    if (!this.paused) this.rafId = requestAnimationFrame(render);
  }
}
