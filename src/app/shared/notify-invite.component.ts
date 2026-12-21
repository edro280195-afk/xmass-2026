import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { AuthService } from '../core/auth.service';
import { FeedbackService } from '../core/feedback.service';
import {
  installedApp,
  installPrompt,
  isIos,
  justInstalled,
  triggerInstallPrompt,
} from '../core/pwa';
import { PushService } from '../core/push.service';
import { TenantStateService } from '../core/tenant-state.service';
import { IconComponent } from './icon.component';

const LATER_KEY = 'notify_later';
/** Si dicen "ahora no", se vuelve a invitar a los tres días (solo para esta celebración). */
const ASK_AGAIN_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Invita a instalar la app y activar los avisos de forma completamente independiente:
 * activar uno jamás oculta ni bloquea al otro. En el perfil (permanent) siempre está visible.
 */
@Component({
  selector: 'app-notify-invite',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'visible() ? "block" : "hidden"' },
  template: `
    @if (visible()) {
      <div class="panel p-5">
        <div class="flex items-start gap-3">
          <div class="min-w-0 flex-1">
            <p class="font-display text-xl leading-snug font-bold">
              {{ headingText() }}
            </p>
            <p class="meta mt-1">{{ subheadingText() }}</p>
          </div>
          @if (!permanent()) {
            <button type="button" class="icon-btn -mt-2 -mr-2" aria-label="Ahora no" (click)="later()">
              <app-icon name="x" />
            </button>
          }
        </div>

        <!-- Bloque 1: Notificaciones push (estado independiente) -->
        <div class="mt-4 space-y-3">
          @if (push.active()) {
            <div class="flex items-center gap-3 rounded-2xl border border-glacier-300/25 bg-glacier-200/10 px-3.5 py-2.5">
              <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-snow text-night-900">
                <app-icon name="check" size="h-4 w-4" />
              </span>
              <div class="min-w-0 flex-1">
                <p class="text-sm font-bold text-snow">Avisos activados</p>
                <p class="meta text-xs">Este celular te avisará al instante.</p>
              </div>
            </div>

            @if (permanent()) {
              <button
                type="button"
                role="switch"
                class="flex min-h-12 w-full items-center gap-3 text-left"
                [attr.aria-checked]="push.wantsFun()"
                [disabled]="notifyBusy()"
                (click)="toggleFun()"
              >
                <span class="min-w-0 flex-1">
                  <span class="block font-bold">Chistes y datos de Navidad</span>
                  <span class="meta block">Uno al día, de sorpresa</span>
                </span>
                <span
                  class="relative h-8 w-14 shrink-0 rounded-full transition-colors duration-300"
                  [class]="push.wantsFun() ? 'bg-berry-600' : 'bg-glacier-200/20'"
                >
                  <span
                    class="absolute top-1 left-1 h-6 w-6 rounded-full bg-snow transition-transform duration-300 ease-out"
                    [class.translate-x-6]="push.wantsFun()"
                  ></span>
                </span>
              </button>
              <button type="button" class="btn btn-secondary w-full" [disabled]="notifyBusy()" (click)="test()">
                Mandarme uno de prueba
              </button>
              <button type="button" class="link" [disabled]="notifyBusy()" (click)="turnOff()">
                Apagar los avisos
              </button>
            }
          } @else {
            @if (!permanent()) {
              <div class="animate-fade-in flex items-start gap-3 rounded-2xl bg-snow p-3 text-night-900" aria-hidden="true">
                <img src="/icon-192.png" alt="" class="h-10 w-10 shrink-0 rounded-lg" />
                <div class="min-w-0">
                  <p class="text-sm leading-tight font-bold">La lista de compras</p>
                  <p class="text-sm leading-snug">Abuela Lupe va a llevar: Tamales</p>
                </div>
              </div>
            }

            @if (needsIosInstall()) {
              <div class="rounded-2xl border border-glacier-200/20 bg-night-950/35 p-3.5 text-sm">
                <p class="font-bold text-snow">En iPhone, primero instala la app:</p>
                <ol class="mt-2 list-decimal space-y-1.5 pl-5 text-mist">
                  <li>En Safari, toca <strong class="text-snow">Compartir</strong> (el cuadro con flecha arriba).</li>
                  <li>Elige <strong class="text-snow">Agregar a inicio</strong>.</li>
                  <li>Abre el ícono nuevo y toca <strong class="text-snow">Activar avisos</strong>.</li>
                </ol>
              </div>
            } @else if (push.canAsk()) {
              <button
                type="button"
                class="btn btn-primary w-full"
                [disabled]="notifyBusy()"
                (click)="turnOn()"
              >
                <app-icon name="bell" />
                {{ notifyBusy() ? 'Activando avisos...' : 'Activar avisos' }}
              </button>
            } @else if (push.permission() === 'denied' && push.supported) {
              <p class="meta">
                Los avisos están bloqueados. Toca el candado junto a la dirección de la página y permite las notificaciones.
              </p>
            } @else if (!push.supported && permanent()) {
              <p class="meta">
                Este navegador no permite avisos. Abre la página en Chrome (Android) o en Safari (iPhone).
              </p>
            }
          }

          <!-- Bloque 2: Instalar la app PWA (estado 100% independiente de los avisos) -->
          @if (isInstalled()) {
            @if (permanent() || justInstalled()) {
              <div class="flex items-center gap-3 rounded-2xl border border-glacier-300/25 bg-glacier-200/10 px-3.5 py-2.5">
                <span class="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-snow text-night-900">
                  <app-icon name="check" size="h-4 w-4" />
                </span>
                <div class="min-w-0 flex-1">
                  <p class="text-sm font-bold text-snow">App instalada</p>
                  <p class="meta text-xs">Ya la tienes en tu pantalla de inicio.</p>
                </div>
              </div>
            }
          } @else if (canInstall()) {
            <button
              type="button"
              class="btn w-full"
              [class]="push.active() ? 'btn-primary' : 'btn-secondary'"
              [disabled]="installBusy()"
              (click)="install()"
            >
              <app-icon name="download" />
              {{ installBusy() ? 'Preparando instalación...' : 'Instalar la app' }}
            </button>
          } @else if (showManualInstallHint()) {
            <button
              type="button"
              class="btn btn-secondary w-full"
              (click)="manualHintOpen.set(!manualHintOpen())"
            >
              <app-icon name="download" />
              Cómo instalar la app
            </button>
            @if (manualHintOpen()) {
              <p class="meta rounded-2xl border border-glacier-200/20 bg-night-950/35 p-3 text-xs leading-relaxed">
                Abre el menú de tu navegador (los tres puntos o Compartir) y elige
                <strong class="text-snow">Instalar app</strong> o
                <strong class="text-snow">Agregar a la pantalla de inicio</strong>.
              </p>
            }
          }
        </div>
      </div>
    }
  `,
})
export class NotifyInviteComponent {
  readonly permanent = input(false);
  readonly reason = input(
    'Instala la app en tu celular y activa los avisos para que no se te pase nada.',
  );

  readonly push = inject(PushService);
  private readonly auth = inject(AuthService);
  private readonly tenant = inject(TenantStateService);
  private readonly feedback = inject(FeedbackService);

  readonly notifyBusy = signal(false);
  readonly installBusy = signal(false);
  readonly manualHintOpen = signal(false);
  readonly justInstalled = justInstalled;
  private readonly dismissedNow = signal(false);

  readonly isInstalled = computed(() => installedApp() || justInstalled());
  readonly needsIosInstall = computed(() => isIos() && !this.isInstalled());
  readonly canInstall = computed(() => !this.isInstalled() && installPrompt() !== null);
  readonly showManualInstallHint = computed(
    () => this.permanent() && !this.isInstalled() && !this.needsIosInstall() && !this.canInstall(),
  );

  /** Recuerda "ahora no" aislado por celebración (tenant). */
  private readonly postponed = computed(() => {
    if (this.dismissedNow()) return true;
    const eventId = this.auth.eventId();
    const raw = this.tenant.getItem(LATER_KEY, eventId);
    return Date.now() - Number(raw ?? 0) < ASK_AGAIN_MS;
  });

  private readonly hasPendingNotify = computed(
    () => !this.push.active() && (this.push.canAsk() || this.needsIosInstall()),
  );

  private readonly hasPendingInstall = computed(() => this.canInstall());

  /**
   * Se mantiene visible mientras FALTE cualquiera de las dos acciones (avisos o instalar).
   * Presionar uno nunca desaparece al otro.
   */
  readonly visible = computed(() => {
    if (this.permanent()) return true;
    if (this.postponed()) return false;
    return this.hasPendingNotify() || this.hasPendingInstall();
  });

  readonly headingText = computed(() => {
    if (this.push.active() && !this.canInstall()) return 'Avisos activados';
    if (this.push.active() && this.canInstall()) return 'Solo falta instalar la app';
    if (this.isInstalled() && !this.push.active()) return 'Activa tus avisos';
    return 'Que no se te pase nada';
  });

  readonly subheadingText = computed(() => {
    if (this.push.active() && !this.canInstall()) {
      return 'Este celular te avisa de lo que pase con la fiesta.';
    }
    if (this.push.active() && this.canInstall()) {
      return 'Los avisos ya están listos. Agrégala a tu pantalla de inicio para abrirla en un toque.';
    }
    return this.reason();
  });

  async turnOn(): Promise<void> {
    if (this.notifyBusy()) return;
    this.notifyBusy.set(true);
    try {
      const ok = await this.push.enable();
      if (ok) {
        this.feedback.success(
          this.canInstall()
            ? 'Avisos activados. También puedes instalar la app aquí mismo.'
            : '¡Listo! Ya te vamos a avisar',
        );
      }
    } catch (error) {
      this.feedback.error(error, 'No se pudieron activar los avisos');
    } finally {
      this.notifyBusy.set(false);
    }
  }

  async turnOff(): Promise<void> {
    if (this.notifyBusy()) return;
    this.notifyBusy.set(true);
    try {
      await this.feedback.run(() => this.push.disable(), 'Avisos apagados');
    } finally {
      this.notifyBusy.set(false);
    }
  }

  async toggleFun(): Promise<void> {
    if (this.notifyBusy()) return;
    this.notifyBusy.set(true);
    try {
      await this.feedback.run(() => this.push.setWantsFun(!this.push.wantsFun()));
    } finally {
      this.notifyBusy.set(false);
    }
  }

  async test(): Promise<void> {
    if (this.notifyBusy()) return;
    this.notifyBusy.set(true);
    try {
      if (await this.push.sendTest()) {
        this.feedback.success('Enviado. Debe llegar en unos segundos.');
      } else {
        this.feedback.error(null, 'No se pudo enviar. Apaga los avisos y vuelve a activarlos.');
      }
    } catch (error) {
      this.feedback.error(error, 'No se pudo enviar el aviso');
    } finally {
      this.notifyBusy.set(false);
    }
  }

  async install(): Promise<void> {
    if (this.installBusy()) return;
    this.installBusy.set(true);
    try {
      const outcome = await triggerInstallPrompt();
      if (outcome === 'accepted') {
        this.feedback.success(
          !this.push.active() && this.push.canAsk()
            ? 'App instalada. Ahora activa los avisos para enterarte de todo.'
            : '¡App instalada en tu celular!',
        );
      } else if (outcome === 'dismissed') {
        this.feedback.success('Puedes instalarla cuando quieras desde tu perfil.');
      }
    } finally {
      this.installBusy.set(false);
    }
  }

  later(): void {
    this.tenant.setItem(LATER_KEY, String(Date.now()), this.auth.eventId());
    this.dismissedNow.set(true);
  }
}
