import { Injectable, signal } from '@angular/core';

interface CacheEntry<T> {
  tenantId: string;
  value: T;
  updatedAt: number;
}

/**
 * Aislamiento estricto por celebración (tenant) en el navegador:
 * - Cada preferencia en localStorage lleva prefijo con el eventId activo.
 * - La caché en memoria acelera la navegación entre pestañas (0 ms) y se limpia
 *   por completo al cambiar de celebración o cerrar sesión para que nada se mezcle.
 */
@Injectable({ providedIn: 'root' })
export class TenantStateService {
  private currentTenant = '';
  private readonly cache = new Map<string, CacheEntry<unknown>>();
  private readonly inflight = new Map<string, Promise<unknown>>();

  /** Pausa animaciones pesadas de fondo (nieve) cuando la cámara a pantalla completa está abierta. */
  readonly studioActive = signal(false);
  /** Título en vivo de la celebración del tenant activo para sincronizar el encabezado. */
  readonly celebrationTitle = signal('Navidad 2026');

  setTenant(eventId: string | null | undefined): void {
    const next = (eventId ?? '').trim();
    if (next !== this.currentTenant) {
      this.cache.clear();
      this.inflight.clear();
      this.celebrationTitle.set('Navidad 2026');
      this.currentTenant = next;
    }
  }

  get tenantId(): string {
    return this.currentTenant;
  }

  clearAll(): void {
    this.cache.clear();
    this.inflight.clear();
    this.celebrationTitle.set('Navidad 2026');
    this.currentTenant = '';
  }

  // ---------- Almacenamiento persistente aislado por tenant ----------

  private storageKey(key: string, tenantOverride?: string): string | null {
    const tenant = (tenantOverride ?? this.currentTenant).trim();
    if (!tenant) return null;
    return `xmass:t:${tenant}:${key}`;
  }

  getItem(key: string, tenantOverride?: string): string | null {
    const fullKey = this.storageKey(key, tenantOverride);
    if (!fullKey) return null;
    try {
      return localStorage.getItem(fullKey);
    } catch {
      return null;
    }
  }

  setItem(key: string, value: string, tenantOverride?: string): void {
    const fullKey = this.storageKey(key, tenantOverride);
    if (!fullKey) return;
    try {
      localStorage.setItem(fullKey, value);
    } catch {
      // Modo privado lleno: se ignora sin romper la interfaz.
    }
  }

  removeItem(key: string, tenantOverride?: string): void {
    const fullKey = this.storageKey(key, tenantOverride);
    if (!fullKey) return;
    try {
      localStorage.removeItem(fullKey);
    } catch {
      // Sin efecto.
    }
  }

  // ---------- Caché en memoria con deduplicación por tenant ----------

  getCached<T>(key: string): T | null {
    const tenant = this.currentTenant;
    if (!tenant) return null;
    const entry = this.cache.get(`${tenant}:${key}`);
    if (!entry || entry.tenantId !== tenant) return null;
    return entry.value as T;
  }

  setCached<T>(key: string, value: T): void {
    const tenant = this.currentTenant;
    if (!tenant) return;
    this.cache.set(`${tenant}:${key}`, { tenantId: tenant, value, updatedAt: Date.now() });
  }

  invalidate(key?: string): void {
    if (!key) {
      this.cache.clear();
      return;
    }
    if (!this.currentTenant) return;
    this.cache.delete(`${this.currentTenant}:${key}`);
  }

  /**
   * Ejecuta una petición evitando duplicados simultáneos y guardando el resultado
   * únicamente si el usuario sigue en el mismo tenant cuando llega la respuesta.
   */
  async fetch<T>(key: string, loader: () => Promise<T>, maxAgeMs = 0): Promise<T> {
    const tenant = this.currentTenant;
    if (!tenant) return loader();

    const fullKey = `${tenant}:${key}`;
    if (maxAgeMs > 0) {
      const existing = this.cache.get(fullKey);
      if (existing && existing.tenantId === tenant && Date.now() - existing.updatedAt < maxAgeMs) {
        return existing.value as T;
      }
    }

    const pending = this.inflight.get(fullKey);
    if (pending) return pending as Promise<T>;

    const promise = loader()
      .then((value) => {
        if (this.currentTenant === tenant) {
          this.cache.set(fullKey, { tenantId: tenant, value, updatedAt: Date.now() });
        }
        return value;
      })
      .finally(() => {
        if (this.inflight.get(fullKey) === promise) this.inflight.delete(fullKey);
      });

    this.inflight.set(fullKey, promise);
    return promise;
  }
}
