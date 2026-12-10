import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';

interface OnboardingSlide {
  badge: string;
  emoji: string;
  title: string;
  subtitle: string;
  highlights: Array<{ icon: string; text: string }>;
  accent: string;
}

@Component({
  selector: 'app-onboarding',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="relative z-10 flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6"
    >
      <div class="w-full max-w-2xl">
        <!-- Top bar -->
        <div class="mb-6 flex items-center justify-between">
          <div class="flex items-center gap-2 text-amber-200/90">
            <span class="text-xl">🎄</span>
            <span class="font-display text-lg font-bold tracking-wide">Navidad 2026</span>
          </div>
          <button
            type="button"
            (click)="finish()"
            class="cursor-pointer rounded-full border border-amber-200/20 bg-white/5 px-4 py-1.5 text-xs font-medium text-amber-100/80 transition hover:bg-white/10 hover:text-white"
          >
            Saltar bienvenida
          </button>
        </div>

        <!-- Animated Slide Card -->
        @if (activeSlide(); as slide) {
          <div
            class="festive-card animate-slide-in relative overflow-hidden rounded-3xl p-6 sm:p-10"
            [attr.data-slide]="currentIndex()"
          >
            <!-- Soft ambient glow -->
            <div
              class="pointer-events-none absolute -top-24 -right-24 h-64 w-64 rounded-full blur-3xl transition-colors duration-700"
              [style.background]="slide.accent"
            ></div>

            <div class="relative z-10">
              <div class="mb-6 flex flex-wrap items-center justify-between gap-3">
                <span
                  class="inline-flex items-center gap-1.5 rounded-full border border-amber-300/30 bg-amber-400/15 px-3.5 py-1 text-xs font-semibold tracking-wider text-amber-200 uppercase"
                >
                  {{ slide.badge }}
                </span>
                <span class="text-xs font-medium text-emerald-200/70">
                  {{ currentIndex() + 1 }} / {{ slides.length }}
                </span>
              </div>

              <!-- Floating Christmas emblem -->
              <div class="mb-6 flex justify-center">
                <div
                  class="animate-float flex h-24 w-24 items-center justify-center rounded-3xl border border-amber-200/25 bg-gradient-to-br from-white/15 to-white/5 text-5xl shadow-2xl"
                >
                  {{ slide.emoji }}
                </div>
              </div>

              <h1
                class="font-display mb-3 text-center text-3xl leading-tight font-bold text-amber-50 sm:text-4xl"
              >
                {{ slide.title }}
              </h1>
              <p class="mx-auto mb-7 max-w-xl text-center text-sm leading-relaxed text-emerald-100/85 sm:text-base">
                {{ slide.subtitle }}
              </p>

              <!-- Feature pills -->
              <div class="mb-8 grid gap-3 sm:grid-cols-2">
                @for (item of slide.highlights; track item.text) {
                  <div
                    class="flex items-start gap-3 rounded-2xl border border-white/10 bg-black/20 p-3.5 transition hover:border-amber-300/30"
                  >
                    <span class="mt-0.5 text-xl">{{ item.icon }}</span>
                    <span class="text-sm leading-snug text-amber-50/90">{{ item.text }}</span>
                  </div>
                }
              </div>

              <!-- Progress dots -->
              <div class="mb-6 flex items-center justify-center gap-2">
                @for (s of slides; track s.title; let i = $index) {
                  <button
                    type="button"
                    (click)="goTo(i)"
                    [attr.aria-label]="'Ir al slide ' + (i + 1)"
                    class="h-2.5 cursor-pointer rounded-full transition-all duration-300"
                    [class]="
                      i === currentIndex()
                        ? 'w-9 bg-gradient-to-r from-amber-300 to-red-500'
                        : 'w-2.5 bg-white/25 hover:bg-white/45'
                    "
                  ></button>
                }
              </div>

              <!-- Controls -->
              <div class="flex items-center justify-between gap-3">
                <button
                  type="button"
                  (click)="prev()"
                  [disabled]="currentIndex() === 0"
                  class="cursor-pointer rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-semibold text-amber-100 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
                >
                  ← Anterior
                </button>

                @if (!isLast()) {
                  <button
                    type="button"
                    (click)="next()"
                    class="cursor-pointer rounded-2xl bg-gradient-to-r from-red-600 via-red-500 to-amber-500 px-6 py-3 text-sm font-bold text-white shadow-lg shadow-red-900/40 transition hover:brightness-110 active:scale-98"
                  >
                    Siguiente →
                  </button>
                } @else {
                  <button
                    type="button"
                    (click)="finish()"
                    class="cursor-pointer rounded-2xl bg-gradient-to-r from-emerald-500 via-teal-500 to-amber-400 px-7 py-3 text-sm font-extrabold text-emerald-950 shadow-lg shadow-emerald-900/40 transition hover:brightness-110 active:scale-98"
                  >
                    🎄 ¡Empezar a organizar!
                  </button>
                }
              </div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class OnboardingComponent {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly slides: OnboardingSlide[] = [
    {
      badge: 'Fase 0 · Bienvenida',
      emoji: '🎄',
      title: '¡Bienvenidos a Navidad 2026!',
      subtitle:
        'Este 24 de diciembre nos organizamos en equipo para que nadie cargue con todo el estrés y todos disfrutemos desde la planeación.',
      highlights: [
        { icon: '🤝', text: 'Cada quien aporta un granito de arena a su ritmo.' },
        { icon: '✨', text: 'Fases independientes: ninguna te bloquea para usar otra.' },
        { icon: '📱', text: 'Todo en un solo lugar, sin mensajes perdidos en el chat.' },
        { icon: '🎅', text: 'Diseñado para toda la familia, fácil y en segundos.' },
      ],
      accent: 'rgba(220, 38, 38, 0.35)',
    },
    {
      badge: 'Equipos Familiares',
      emoji: '🧝',
      title: 'Cada familia es un equipo con alias',
      subtitle:
        'Olvídate de registros eternos o contraseñas complicadas. Aquí entras con tu familia y un apodo navideño divertidísimo.',
      highlights: [
        { icon: '🃏', text: 'Toca la tarjeta de tu familia (ej. Los Elfos Bailarines).' },
        { icon: '🙋', text: 'Elige tu nombre de la lista de integrantes.' },
        { icon: '🔐', text: 'Configura o ingresa tu PIN de 4 dígitos y ¡listo!' },
        { icon: '🎲', text: 'Pueden generar alias graciosos o inventar el suyo propio.' },
      ],
      accent: 'rgba(245, 158, 11, 0.32)',
    },
    {
      badge: 'Reunión · Compras · Actividades',
      emoji: '🪅',
      title: 'Todo claro: hora, compras y qué se ocupa',
      subtitle:
        'Para que nunca falte el hielo, el lazo de la piñata ni sepamos a qué hora llegar.',
      highlights: [
        { icon: '📅', text: 'Confirma asistencia (adultos y niños) y revisa el itinerario.' },
        { icon: '🛒', text: 'Aparta platillos o compras como persona o como familia.' },
        { icon: '🎯', text: 'Vota actividades y revisa su checklist exacto de materiales.' },
        { icon: '📢', text: 'Avisos rápidos y cuenta regresiva al 24 de diciembre.' },
      ],
      accent: 'rgba(16, 185, 129, 0.32)',
    },
    {
      badge: 'Gastos · Intercambio · Spotify',
      emoji: '🎁',
      title: 'Cuentas claras, Amigo Secreto y Playlist',
      subtitle:
        'El toque final para que las cuentas salgan solitas y la música la elijamos entre todos.',
      highlights: [
        { icon: '💸', text: 'Todo gasto se suma y se divide equitativamente entre adultos.' },
        { icon: '⚖️', text: 'Balance automático por familia para quedar a mano sin enredos.' },
        { icon: '🎁', text: 'Intercambio con wishlist y sorteo que evita repetir familia.' },
        { icon: '🎵', text: 'Busca canciones y agrégalas directo a la playlist de Spotify.' },
      ],
      accent: 'rgba(234, 88, 12, 0.32)',
    },
  ];

  readonly currentIndex = signal(0);
  readonly activeSlide = computed(() => this.slides[this.currentIndex()]);
  readonly isLast = computed(() => this.currentIndex() === this.slides.length - 1);

  next(): void {
    if (this.currentIndex() < this.slides.length - 1) {
      this.currentIndex.update((i) => i + 1);
    }
  }

  prev(): void {
    if (this.currentIndex() > 0) {
      this.currentIndex.update((i) => i - 1);
    }
  }

  goTo(idx: number): void {
    this.currentIndex.set(idx);
  }

  async finish(): Promise<void> {
    await this.auth.markOnboardingSeen();
    if (this.auth.isAuthenticated()) {
      await this.router.navigate(['/']);
    } else {
      await this.router.navigate(['/login']);
    }
  }
}
