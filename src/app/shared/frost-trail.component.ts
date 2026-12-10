import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  inject,
  NgZone,
  viewChild,
} from '@angular/core';

interface FrostParticle {
  kind: 'mist' | 'snow' | 'crystal';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  rotation: number;
  vRot: number;
  swirlPhase: number;
  tintCyan: boolean;
}

@Component({
  selector: 'app-frost-trail',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <canvas
      #frostCanvas
      class="pointer-events-none absolute -inset-x-6 -inset-y-6 z-30 h-[calc(100%+3rem)] w-[calc(100%+3rem)]"
      aria-hidden="true"
    ></canvas>
  `,
})
export class FrostTrailComponent {
  private readonly ngZone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  private readonly canvasRef = viewChild<ElementRef<HTMLCanvasElement>>('frostCanvas');

  private particles: FrostParticle[] = [];
  private rafId = 0;

  constructor() {
    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(this.rafId);
    });
  }

  burst(dir: 'next' | 'prev'): void {
    const canvas = this.canvasRef()?.nativeElement;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(rect.width, 1);
    const h = Math.max(rect.height, 1);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sign = dir === 'next' ? -1 : 1;
    const padX = 28;
    const padY = 28;
    const cardW = Math.max(w - padX * 2, 100);
    const cardH = Math.max(h - padY * 2, 140);

    for (let i = 0; i < 18; i++) {
      this.particles.push({
        kind: 'mist',
        x: padX + Math.random() * cardW,
        y: padY + Math.random() * cardH,
        vx: sign * (1.2 + Math.random() * 2.5),
        vy: -0.25 + Math.random() * 0.85,
        size: 16 + Math.random() * 26,
        alpha: 0.22 + Math.random() * 0.18,
        life: 0,
        maxLife: 34 + Math.random() * 24,
        rotation: 0,
        vRot: 0,
        swirlPhase: Math.random() * Math.PI * 2,
        tintCyan: Math.random() > 0.35,
      });
    }

    for (let i = 0; i < 62; i++) {
      this.particles.push({
        kind: 'snow',
        x: padX + Math.random() * cardW,
        y: padY + Math.random() * cardH,
        vx: sign * (1.5 + Math.random() * 4.0),
        vy: -0.8 + Math.random() * 2.0,
        size: 1.4 + Math.random() * 3.0,
        alpha: 0.55 + Math.random() * 0.42,
        life: 0,
        maxLife: 36 + Math.random() * 32,
        rotation: 0,
        vRot: 0,
        swirlPhase: Math.random() * Math.PI * 2,
        tintCyan: Math.random() > 0.55,
      });
    }

    for (let i = 0; i < 24; i++) {
      this.particles.push({
        kind: 'crystal',
        x: padX + Math.random() * cardW,
        y: padY + Math.random() * cardH,
        vx: sign * (1.3 + Math.random() * 3.2),
        vy: -0.4 + Math.random() * 1.4,
        size: 3.4 + Math.random() * 5.2,
        alpha: 0.72 + Math.random() * 0.26,
        life: 0,
        maxLife: 32 + Math.random() * 28,
        rotation: Math.random() * Math.PI,
        vRot: (Math.random() - 0.5) * 0.08,
        swirlPhase: Math.random() * Math.PI * 2,
        tintCyan: Math.random() > 0.4,
      });
    }

    if (!this.rafId) {
      this.ngZone.runOutsideAngular(() => this.runLoop(canvas, w, h));
    }
  }

  private runLoop(canvas: HTMLCanvasElement, w: number, h: number): void {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const step = () => {
      ctx.clearRect(0, 0, w, h);

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          this.particles.splice(i, 1);
          continue;
        }

        const progress = p.life / p.maxLife;
        p.vx *= 0.955;
        p.vy = p.vy * 0.97 + 0.045;
        p.swirlPhase += 0.14;
        p.x += p.vx + Math.sin(p.swirlPhase) * 0.35;
        p.y += p.vy;
        p.rotation += p.vRot;

        const envelope =
          progress < 0.14 ? progress / 0.14 : Math.pow(1 - (progress - 0.14) / 0.86, 1.45);
        const alpha = p.alpha * envelope;

        if (p.kind === 'mist') {
          const r = p.size * (0.85 + progress * 0.65);
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          if (p.tintCyan) {
            grad.addColorStop(0, `rgba(224, 242, 254, ${alpha.toFixed(3)})`);
            grad.addColorStop(0.5, `rgba(125, 211, 252, ${(alpha * 0.45).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          } else {
            grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
            grad.addColorStop(0.55, `rgba(224, 242, 254, ${(alpha * 0.4).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.kind === 'snow') {
          const r = p.size * 1.45;
          const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
          grad.addColorStop(0.6, `rgba(186, 230, 253, ${(alpha * 0.65).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const twinkle = 0.65 + 0.35 * Math.sin(p.life * 0.45 + p.swirlPhase);
          const cAlpha = alpha * twinkle;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.strokeStyle = p.tintCyan
            ? `rgba(186, 230, 253, ${cAlpha.toFixed(3)})`
            : `rgba(255, 255, 255, ${cAlpha.toFixed(3)})`;
          ctx.lineWidth = 1.05;
          ctx.lineCap = 'round';

          const arm = p.size;
          for (let a = 0; a < 3; a++) {
            const angle = (a * Math.PI) / 3;
            const dx = Math.cos(angle) * arm;
            const dy = Math.sin(angle) * arm;
            ctx.beginPath();
            ctx.moveTo(-dx, -dy);
            ctx.lineTo(dx, dy);
            ctx.stroke();
          }
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, cAlpha * 1.2).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(0, 0, 1.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      if (this.particles.length > 0) {
        this.rafId = requestAnimationFrame(step);
      } else {
        this.rafId = 0;
        ctx.clearRect(0, 0, w, h);
      }
    };

    this.rafId = requestAnimationFrame(step);
  }
}
