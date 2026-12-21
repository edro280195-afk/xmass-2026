import { signal } from '@angular/core';

/** El evento que manda Chrome/Edge/Android cuando la app se puede instalar. */
export interface InstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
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

export const installPrompt = signal<InstallPromptEvent | null>(null);
export const justInstalled = signal(false);
export const installedApp = signal(isInstalledApp());

let watching = false;

/** Se llama antes de arrancar la app: el aviso del navegador llega muy temprano. */
export function watchInstallPrompt(): void {
  if (watching) return;
  watching = true;

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt.set(event as InstallPromptEvent);
  });

  window.addEventListener('appinstalled', () => {
    installPrompt.set(null);
    justInstalled.set(true);
    installedApp.set(true);
  });

  const media = window.matchMedia?.('(display-mode: standalone)');
  media?.addEventListener?.('change', (e) => {
    if (e.matches) {
      installedApp.set(true);
      installPrompt.set(null);
    }
  });
}

/** Dispara el diálogo nativo de instalación sin afectar el estado de notificaciones. */
export async function triggerInstallPrompt(): Promise<'accepted' | 'dismissed' | 'unavailable'> {
  const prompt = installPrompt();
  if (!prompt) return 'unavailable';
  try {
    await prompt.prompt();
    const choice = await prompt.userChoice;
    installPrompt.set(null);
    if (choice?.outcome === 'accepted') {
      justInstalled.set(true);
      installedApp.set(true);
      return 'accepted';
    }
    return 'dismissed';
  } catch {
    installPrompt.set(null);
    return 'dismissed';
  }
}
