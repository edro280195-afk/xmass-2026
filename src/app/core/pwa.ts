import { signal } from '@angular/core';

/** El evento que manda Chrome cuando la app se puede instalar. */
interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
}

export const installPrompt = signal<InstallPromptEvent | null>(null);
export const justInstalled = signal(false);

/** Se llama antes de arrancar la app: el aviso del navegador llega muy temprano. */
export function watchInstallPrompt(): void {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt.set(event as InstallPromptEvent);
  });
  window.addEventListener('appinstalled', () => {
    installPrompt.set(null);
    justInstalled.set(true);
  });
}

/** Ya se abrió como app instalada. */
export function isInstalledApp(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches === true ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function isIos(): boolean {
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}
