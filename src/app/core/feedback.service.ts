import { Injectable, signal } from '@angular/core';
import { errorMessage } from './format';

export interface Toast {
  id: number;
  message: string;
  tone: 'ok' | 'error';
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel: string;
}

export interface ConfirmRequest extends ConfirmOptions {
  resolve: (accepted: boolean) => void;
}

/** Avisos breves y confirmaciones antes de borrar algo. */
@Injectable({ providedIn: 'root' })
export class FeedbackService {
  readonly toast = signal<Toast | null>(null);
  readonly confirmation = signal<ConfirmRequest | null>(null);

  private timer: ReturnType<typeof setTimeout> | undefined;
  private nextId = 0;

  success(message: string): void {
    this.show(message, 'ok');
  }

  error(error: unknown, fallback = 'Algo salió mal. Intenta de nuevo.'): void {
    this.show(errorMessage(error, fallback), 'error');
  }

  dismiss(): void {
    clearTimeout(this.timer);
    this.toast.set(null);
  }

  confirm(options: ConfirmOptions): Promise<boolean> {
    this.confirmation()?.resolve(false);
    return new Promise((resolve) => this.confirmation.set({ ...options, resolve }));
  }

  answer(accepted: boolean): void {
    this.confirmation()?.resolve(accepted);
    this.confirmation.set(null);
  }

  /** Ejecuta una acción y, si falla, lo dice en pantalla. Devuelve si salió bien. */
  async run(action: () => Promise<unknown>, successMessage?: string): Promise<boolean> {
    try {
      await action();
      if (successMessage) this.success(successMessage);
      return true;
    } catch (error) {
      this.error(error);
      return false;
    }
  }

  private show(message: string, tone: Toast['tone']): void {
    clearTimeout(this.timer);
    this.toast.set({ id: ++this.nextId, message, tone });
    this.timer = setTimeout(() => this.toast.set(null), tone === 'error' ? 6000 : 3200);
  }
}
