import { computed, effect, inject, Injectable, signal, untracked } from '@angular/core';
import { SwPush } from '@angular/service-worker';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';

/**
 * Los avisos al celular. El navegador crea una "dirección" para este aparato y
 * el servidor la guarda estrictamente atada a la persona y a su celebración (tenant).
 */
@Injectable({ providedIn: 'root' })
export class PushService {
  private readonly swPush = inject(SwPush);
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);

  /** Hay navegadores que no pueden: los de adentro de Facebook o iPhone sin instalar. */
  readonly supported = this.swPush.isEnabled && 'PushManager' in window && 'Notification' in window;
  readonly permission = signal<NotificationPermission>(
    'Notification' in window ? Notification.permission : 'denied',
  );
  /** undefined mientras no sabemos; null si este celular no los tiene activados. */
  private readonly subscription = signal<PushSubscription | null | undefined>(undefined);
  readonly wantsFun = signal(true);

  readonly active = computed(() => !!this.subscription() && this.permission() === 'granted');
  /** Se le puede preguntar: no los tiene y no los ha bloqueado. */
  readonly canAsk = computed(
    () =>
      this.supported &&
      this.permission() !== 'denied' &&
      (this.permission() === 'default' || this.subscription() === null),
  );

  /** Para no avisarle al servidor dos veces lo mismo; incluye eventId para aislar por tenant. */
  private registered = '';
  private cachedPublicKey: string | null = null;
  private enabling: Promise<boolean> | null = null;

  constructor() {
    if (this.supported) {
      this.swPush.subscription.subscribe((subscription) => this.subscription.set(subscription));
    }
    // Si en este celular entra otra persona o cambia de celebración (tenant),
    // la suscripción se reasocia de inmediato al tenant activo para que nada se mezcle.
    effect(() => {
      const subscription = this.subscription();
      const memberId = this.auth.member()?.id;
      const eventId = this.auth.eventId();
      if (!memberId || !eventId) {
        this.registered = '';
        return;
      }
      // Pre-calienta la llave pública VAPID para que el toque en "Activar avisos" sea instantáneo.
      if (this.supported && !this.cachedPublicKey) {
        untracked(() => void this.warmPublicKey());
      }
      if (!subscription) return;
      const key = `${eventId}:${memberId}:${subscription.endpoint}`;
      if (key === this.registered) return;
      this.registered = key;
      untracked(() => void this.register(subscription).catch(() => (this.registered = '')));
    });
  }

  /** Devuelve false si la persona dijo que no. */
  async enable(): Promise<boolean> {
    if (this.enabling) return this.enabling;
    this.enabling = this.enableInternal().finally(() => {
      this.enabling = null;
    });
    return this.enabling;
  }

  private async enableInternal(): Promise<boolean> {
    // El permiso se pide primero: iPhone solo lo acepta justo después del toque.
    const permission = await Notification.requestPermission();
    this.permission.set(permission);
    if (permission !== 'granted') return false;

    const publicKey = this.cachedPublicKey || (await this.api.getPushKey()).publicKey;
    this.cachedPublicKey = publicKey;
    const subscription = await this.swPush.requestSubscription({ serverPublicKey: publicKey });
    await this.register(subscription);
    this.registered = `${this.auth.eventId()}:${this.auth.member()?.id}:${subscription.endpoint}`;
    this.subscription.set(subscription);
    return true;
  }

  async disable(): Promise<void> {
    const subscription = this.subscription();
    if (!subscription) return;
    await this.api.unsubscribePush(subscription.endpoint);
    await this.swPush.unsubscribe();
    this.registered = '';
    this.subscription.set(null);
  }

  /** Al cerrar sesión o cambiar de tenant: este celular deja de recibir lo de esa familia. */
  forget(): void {
    const subscription = this.subscription();
    this.registered = '';
    if (subscription) void this.api.unsubscribePush(subscription.endpoint).catch(() => undefined);
  }

  async setWantsFun(wantsFun: boolean): Promise<void> {
    const subscription = this.subscription();
    if (subscription) await this.register(subscription, wantsFun);
  }

  async sendTest(): Promise<boolean> {
    const subscription = this.subscription();
    if (!subscription) return false;
    return (await this.api.testPush(subscription.endpoint)).sent;
  }

  private async warmPublicKey(): Promise<void> {
    try {
      const { publicKey } = await this.api.getPushKey();
      this.cachedPublicKey = publicKey;
    } catch {
      // Se intentará al activar.
    }
  }

  private async register(subscription: PushSubscription, wantsFun?: boolean): Promise<void> {
    const { keys } = subscription.toJSON();
    const saved = await this.api.subscribePush({
      endpoint: subscription.endpoint,
      keys: { p256dh: keys?.['p256dh'] ?? '', auth: keys?.['auth'] ?? '' },
      wantsFun,
    });
    this.wantsFun.set(saved.wantsFun);
  }
}
