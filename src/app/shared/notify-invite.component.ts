import { ChangeDetectionStrategy, Component, computed, inject, input, signal } from '@angular/core';
import { FeedbackService } from '../core/feedback.service';
import { installPrompt, isInstalledApp, isIos, justInstalled } from '../core/pwa';
import { PushService } from '../core/push.service';
import { IconComponent } from './icon.component';

const LATER_KEY = 'xmass2026_notify_later';
/** Si dicen "ahora no", se vuelve a invitar a los tres días. */
const ASK_AGAIN_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * Invita a instalar la app y activar los avisos. En el inicio y en la lista se
 * puede cerrar; en el perfil (permanent) siempre está, para prender o apagar.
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
              {{ push.active() ? 'Avisos activados' : 'Que no se te pase nada' }}
            </p>
            <p class="meta mt-1">{{ push.active() ? 'Este celular te avisa de lo que pase con la fiesta.' : reason() }}</p>
          </div>
          @if (!permanent()) {
            <button type="button" class="icon-btn -mt-2 -mr-2" aria-label="Ahora no" (click)="later()">
              <app-icon name="x" />
            </button>
          }
        </div>

        @if (push.active()) {
          <button
            type="button"
            role="switch"
            class="mt-4 flex min-h-12 w-full items-center gap-3 text-left"
            [attr.aria-checked]="push.wantsFun()"
            [disabled]="busy()"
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
          <button type="button" class="btn btn-secondary mt-3 w-full" [disabled]="busy()" (click)="test()">
            Mandarme uno de prueba
          </button>
          <button type="button" class="link mt-2" [disabled]="busy()" (click)="turnOff()">Apagar los avisos</button>
        } @else {
          <!-- Así se ve un aviso, para que se entienda qué van a recibir. -->
          <div class="animate-fade-in mt-4 flex items-start gap-3 rounded-2xl bg-snow p-3 text-night-900" aria-hidden="true">
            <img src="/icon-192.png" alt="" class="h-10 w-10 shrink-0 rounded-lg" />
            <div class="min-w-0">
              <p class="text-sm leading-tight font-bold">La lista de compras</p>
              <p class="text-sm leading-snug">Abuela Lupe va a llevar: Tamales</p>
            </div>
          </div>

          @if (needsIosInstall) {
            <p class="mt-4 font-bold">En iPhone, primero instala la app:</p>
            <ol class="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
              <li>En Safari, toca <strong>Compartir</strong> (el cuadro con la flecha hacia arriba).</li>
              <li>Elige <strong>Agregar a inicio</strong>.</li>
              <li>Abre el ícono nuevo, entra con tu PIN y toca <strong>Activar avisos</strong>.</li>
            </ol>
          } @else if (push.canAsk()) {
            <button type="button" class="btn btn-primary mt-4 w-full" [disabled]="busy()" (click)="turnOn()">
              <app-icon name="bell" />
              {{ busy() ? 'Activando...' : 'Activar avisos' }}
            </button>
          } @else if (push.permission() === 'denied' && push.supported) {
            <p class="meta mt-4">
              Los avisos están bloqueados. Toca el candado junto a la dirección de la página y permite las notificaciones.
            </p>
          } @else if (!push.supported) {
            <p class="meta mt-4">
              Este navegador no permite avisos. Abre la página en Chrome (Android) o en Safari (iPhone).
            </p>
          }
        }

        @if (canInstall()) {
          <button type="button" class="btn btn-secondary mt-2.5 w-full" (click)="install()">
            <app-icon name="download" />
            Instalar la app
          </button>
        }
      </div>
    }
  `,
})
export class NotifyInviteComponent {
  readonly permanent = input(false);
  readonly reason = input('Te avisamos quién confirma, qué falta por comprar y cuánto falta para Navidad.');

  readonly push = inject(PushService);
  private readonly feedback = inject(FeedbackService);

  readonly needsIosInstall = isIos() && !isInstalledApp();
  private readonly installed = isInstalledApp();
  readonly busy = signal(false);
  private readonly postponed = signal(
    Date.now() - Number(localStorage.getItem(LATER_KEY) ?? 0) < ASK_AGAIN_MS,
  );

  readonly canInstall = computed(() => !this.installed && !justInstalled() && installPrompt() !== null);

  readonly visible = computed(() => {
    if (this.permanent()) return true;
    if (this.postponed() || this.push.active()) return false;
    return this.needsIosInstall || this.push.canAsk() || this.canInstall();
  });

  async turnOn(): Promise<void> {
    this.busy.set(true);
    try {
      if (await this.push.enable()) this.feedback.success('¡Listo! Ya te vamos a avisar');
    } catch (error) {
      this.feedback.error(error, 'No se pudieron activar los avisos');
    }
    this.busy.set(false);
  }

  async turnOff(): Promise<void> {
    this.busy.set(true);
    await this.feedback.run(() => this.push.disable(), 'Avisos apagados');
    this.busy.set(false);
  }

  async toggleFun(): Promise<void> {
    this.busy.set(true);
    await this.feedback.run(() => this.push.setWantsFun(!this.push.wantsFun()));
    this.busy.set(false);
  }

  async test(): Promise<void> {
    this.busy.set(true);
    try {
      if (await this.push.sendTest()) this.feedback.success('Enviado. Debe llegar en unos segundos.');
      else this.feedback.error(null, 'No se pudo enviar. Apaga los avisos y vuelve a activarlos.');
    } catch (error) {
      this.feedback.error(error, 'No se pudo enviar el aviso');
    }
    this.busy.set(false);
  }

  async install(): Promise<void> {
    const prompt = installPrompt();
    if (!prompt) return;
    // El navegador solo deja usar esta ventanita una vez.
    installPrompt.set(null);
    await prompt.prompt();
  }

  later(): void {
    localStorage.setItem(LATER_KEY, String(Date.now()));
    this.postponed.set(true);
  }
}
