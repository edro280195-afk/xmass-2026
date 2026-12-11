import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { installPrompt, isInstalledApp, isIos, justInstalled } from '../core/pwa';
import { IconComponent } from './icon.component';

const DISMISSED_KEY = 'xmass2026_install_dismissed';

/** Invita a poner la app en la pantalla de inicio. Si ya está puesta, no sale. */
@Component({
  selector: 'app-install-app',
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': 'visible() ? "block" : "hidden"' },
  template: `
    @if (visible()) {
      <div class="panel p-4">
        <div class="flex items-center gap-3.5">
          <img src="/icon-192.png" alt="" class="h-12 w-12 shrink-0 rounded-xl" />
          <div class="min-w-0 flex-1">
            <p class="font-bold">Pon la app en tu celular</p>
            <p class="meta">Se abre como cualquier otra, sin buscar el enlace.</p>
          </div>
          @if (!permanent()) {
            <button type="button" class="icon-btn -mr-2 self-start" aria-label="Ahora no" (click)="dismiss()">
              <app-icon name="x" />
            </button>
          }
        </div>

        @if (prompt()) {
          <button type="button" class="btn btn-primary mt-3.5 w-full" (click)="install()">
            <app-icon name="download" />
            Instalar
          </button>
        } @else if (showSteps()) {
          <ol class="animate-fade-in mt-3.5 list-decimal space-y-1.5 pl-5 text-sm">
            <li>En Safari, toca el botón <strong>Compartir</strong> (el cuadro con la flecha hacia arriba).</li>
            <li>Elige <strong>Agregar a inicio</strong>.</li>
            <li>Abre el ícono nuevo. La primera vez te pedirá tu código y tu PIN.</li>
          </ol>
        } @else {
          <button type="button" class="btn btn-secondary mt-3.5 w-full" (click)="showSteps.set(true)">
            Ver cómo se instala
          </button>
        }
      </div>
    }
  `,
})
export class InstallAppComponent {
  /** En el menú de perfil siempre está disponible, aunque ya lo hayan cerrado en el inicio. */
  readonly permanent = input(false);

  readonly prompt = installPrompt;
  readonly showSteps = signal(false);
  private readonly dismissed = signal(localStorage.getItem(DISMISSED_KEY) === 'true');
  private readonly alreadyInstalled = isInstalledApp();

  readonly visible = computed(
    () =>
      !this.alreadyInstalled &&
      !justInstalled() &&
      (this.permanent() || !this.dismissed()) &&
      (installPrompt() !== null || isIos()),
  );

  async install(): Promise<void> {
    const prompt = installPrompt();
    if (!prompt) return;
    // El navegador solo deja usar el aviso una vez.
    installPrompt.set(null);
    await prompt.prompt();
  }

  dismiss(): void {
    localStorage.setItem(DISMISSED_KEY, 'true');
    this.dismissed.set(true);
  }
}
