import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { eventDateLabels } from '../../core/format';
import { FamilyAvatarComponent } from '../../shared/family-avatar.component';
import { FrostTrailComponent } from '../../shared/frost-trail.component';
import { GiftBoxComponent } from '../../shared/gift-box.component';
import { IconComponent } from '../../shared/icon.component';
import { WinterSceneComponent } from '../../shared/winter-scene.component';

type Direction = 'next' | 'prev';

interface Slide {
  title: string;
  text: string;
  art: 'night' | 'families' | 'gift';
}

interface FloatingFamily {
  emblem: string;
  color: string;
  size: 'md' | 'lg' | 'xl';
  position: string;
  delay: string;
}

@Component({
  selector: 'app-onboarding',
  imports: [
    FamilyAvatarComponent,
    FrostTrailComponent,
    GiftBoxComponent,
    IconComponent,
    WinterSceneComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown.arrowright)': 'go("next")',
    '(document:keydown.arrowleft)': 'go("prev")',
  },
  template: `
    <div
      class="relative z-10 mx-auto flex h-dvh w-full max-w-xl touch-pan-y flex-col overflow-hidden"
      (touchstart)="onTouchStart($event)"
      (touchend)="onTouchEnd($event)"
    >
      <div class="flex justify-end px-5 pt-[calc(env(safe-area-inset-top)+4rem)]">
        <button type="button" class="link relative z-40" (click)="finish()">Saltar</button>
      </div>

      <div class="relative flex min-h-0 flex-1 flex-col px-6">
        <app-frost-trail />
        <div class="flex min-h-0 flex-1 flex-col" [class]="motion()">
          <div class="relative min-h-0 flex-1">
            @switch (slide().art) {
              @case ('night') {
                <app-winter-scene class="absolute inset-y-0 -right-6 -left-6 [mask-image:linear-gradient(to_bottom,transparent,black_18%,black_80%,transparent)]" />
              }
              @case ('families') {
                <div class="absolute inset-0 mx-auto max-w-sm">
                  @for (family of families; track $index) {
                    <div class="animate-float absolute" [class]="family.position" [style.animation-delay]="family.delay">
                      <app-family-avatar [emblem]="family.emblem" [color]="family.color" [size]="family.size" />
                    </div>
                  }
                </div>
              }
              @case ('gift') {
                <app-gift-box class="animate-float absolute inset-0 mx-auto max-w-xs py-3" />
              }
            }
          </div>

          <div class="shrink-0 pt-4" aria-live="polite">
            <h1 class="title !text-[2.75rem]">{{ slide().title }}</h1>
            <p class="lede mt-3 min-h-[5rem]">{{ slide().text }}</p>
          </div>
        </div>
      </div>

      <footer class="relative z-40 shrink-0 px-6 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <div class="mb-3 flex justify-center">
          @for (item of slides(); track $index) {
            <button
              type="button"
              class="grid h-11 place-items-center px-1.5"
              [attr.aria-label]="'Pantalla ' + ($index + 1) + ' de ' + slides().length"
              [attr.aria-current]="$index === index() ? 'step' : null"
              (click)="goTo($index)"
            >
              <span
                class="block h-2 rounded-full transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                [class]="$index === index() ? 'w-8 bg-snow' : 'w-2 bg-glacier-200/35'"
              ></span>
            </button>
          }
        </div>

        <div class="flex gap-3">
          @if (index() > 0) {
            <button type="button" class="btn btn-secondary !w-[3.25rem] !px-0" aria-label="Anterior" (click)="go('prev')">
              <app-icon name="back" />
            </button>
          }
          <button type="button" class="btn btn-primary flex-1" (click)="isLast() ? finish() : go('next')">
            {{ isLast() ? 'Vamos' : 'Siguiente' }}
          </button>
        </div>
      </footer>
    </div>
  `,
})
export class OnboardingComponent implements OnInit {
  private readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly router = inject(Router);
  private readonly trail = viewChild(FrostTrailComponent);

  private readonly dateText = signal('El 24 de diciembre');
  private touchX = 0;
  private touchY = 0;
  private moving = false;

  readonly index = signal(0);
  readonly motion = signal('animate-frost-in-right');

  readonly slides = computed<Slide[]>(() => [
    {
      art: 'night',
      title: 'Nochebuena en familia',
      text: `${this.dateText()} nos juntamos todos. Aquí nos ponemos de acuerdo para que salga redonda.`,
    },
    {
      art: 'families',
      title: 'Cada casa es un equipo',
      text: 'Pónganse un apodo, digan quién va y aparten algo de la lista. Así nadie carga con todo.',
    },
    {
      art: 'gift',
      title: 'Hay un regalo secreto',
      text: 'Anota lo que te gustaría recibir y descubre, sin que nadie vea, a quién te toca consentir.',
    },
  ]);

  readonly slide = computed(() => this.slides()[this.index()]);
  readonly isLast = computed(() => this.index() === this.slides().length - 1);

  readonly families: FloatingFamily[] = [
    { emblem: 'crown', color: '#e11d38', size: 'xl', position: 'left-[34%] top-[30%]', delay: '0s' },
    { emblem: 'pine', color: '#0f766e', size: 'lg', position: 'left-[6%] top-[14%]', delay: '-1.2s' },
    { emblem: 'star', color: '#2563eb', size: 'lg', position: 'right-[8%] top-[10%]', delay: '-2.4s' },
    { emblem: 'bell', color: '#0891b2', size: 'md', position: 'left-[14%] top-[62%]', delay: '-3.1s' },
    { emblem: 'gift', color: '#be123c', size: 'lg', position: 'right-[12%] top-[58%]', delay: '-0.6s' },
    { emblem: 'snowflake', color: '#0284c7', size: 'md', position: 'left-[46%] top-[4%]', delay: '-1.9s' },
    { emblem: 'compass', color: '#4f46e5', size: 'md', position: 'left-[46%] top-[76%]', delay: '-2.8s' },
  ];

  async ngOnInit(): Promise<void> {
    if (!this.auth.initialized()) await this.auth.restoreSession();
    try {
      const event = await this.api.getPublicEvent();
      const labels = eventDateLabels(event.eventDate);
      this.dateText.set(`El ${labels.short}`);
    } catch {
      // Se queda el texto por defecto.
    }
  }

  go(direction: Direction): void {
    this.goTo(this.index() + (direction === 'next' ? 1 : -1));
  }

  goTo(target: number): void {
    if (this.moving || target === this.index() || target < 0 || target >= this.slides().length) {
      return;
    }
    const direction: Direction = target > this.index() ? 'next' : 'prev';
    this.moving = true;
    this.motion.set(direction === 'next' ? 'animate-frost-out-left' : 'animate-frost-out-right');
    this.trail()?.burst(direction);

    setTimeout(() => {
      this.index.set(target);
      this.motion.set(direction === 'next' ? 'animate-frost-in-right' : 'animate-frost-in-left');
      this.moving = false;
    }, 230);
  }

  onTouchStart(event: TouchEvent): void {
    this.touchX = event.changedTouches[0].clientX;
    this.touchY = event.changedTouches[0].clientY;
  }

  onTouchEnd(event: TouchEvent): void {
    const dx = event.changedTouches[0].clientX - this.touchX;
    const dy = event.changedTouches[0].clientY - this.touchY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      this.go(dx < 0 ? 'next' : 'prev');
    }
  }

  async finish(): Promise<void> {
    await this.auth.markOnboardingSeen();
    await this.router.navigate([this.auth.isAuthenticated() ? '/' : '/login']);
  }
}
