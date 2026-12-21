import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { getInviteCode, saveInviteCode } from './invite';
import { FamilyProfile, Member } from './models';
import { clearSharedText } from './shared-content';
import { TenantStateService } from './tenant-state.service';

const TOKEN_KEY = 'xmass2026_token';
const ONBOARDING_KEY = 'onboarding_seen';
const WELCOME_SEEN_KEY = 'xmass2026_welcome_seen';

/** Lee el eventId del payload JWT en el cliente (solo para aislar cachés locales). */
function readEventIdFromToken(token: string | null): string {
  if (!token) return '';
  try {
    const part = token.split('.')[1];
    if (!part) return '';
    const padded = part.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = JSON.parse(atob(padded)) as { eventId?: unknown };
    return typeof decoded.eventId === 'string' ? decoded.eventId : '';
  } catch {
    return '';
  }
}

/** Lo que llena una familia al registrarse. */
export interface NewFamily {
  name: string;
  alias: string;
  avatarEmoji: string;
  accentColor: string;
  pin: string;
  members: Array<{ fullName: string; isAdult: boolean }>;
  selectedMemberIndex: number;
}

interface SessionResponse {
  token: string;
  pinJustCreated: boolean;
  member: Member;
  family: FamilyProfile;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiUrl)) return next(req);

  const auth = inject(AuthService);
  const isAuthRoute = req.url.startsWith(`${environment.apiUrl}/auth/`);
  const token = localStorage.getItem(TOKEN_KEY);
  const inviteCode = getInviteCode();

  const headers: Record<string, string> = {};
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (inviteCode && isAuthRoute) headers['x-invite-code'] = inviteCode;

  return next(req.clone({ setHeaders: headers })).pipe(
    catchError((error: HttpErrorResponse) => {
      // Sesión vencida o integrante eliminado: de vuelta a la pantalla de acceso.
      if (error.status === 401 && token && !isAuthRoute) auth.logout();
      return throwError(() => error);
    }),
  );
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly tenant = inject(TenantStateService);

  readonly member = signal<Member | null>(null);
  readonly family = signal<FamilyProfile | null>(null);
  readonly eventId = signal<string>('');
  readonly initialized = signal(false);

  readonly isAuthenticated = computed(() => Boolean(this.member()));
  readonly isAdmin = computed(() => Boolean(this.member()?.isAdmin));

  hasSeenLocalOnboarding(): boolean {
    const currentEvent = this.eventId();
    if (currentEvent) {
      return this.tenant.getItem(ONBOARDING_KEY, currentEvent) === 'true';
    }
    return localStorage.getItem(WELCOME_SEEN_KEY) === 'true';
  }

  markLocalOnboardingSeen(): void {
    localStorage.setItem(WELCOME_SEEN_KEY, 'true');
    const currentEvent = this.eventId();
    if (currentEvent) this.tenant.setItem(ONBOARDING_KEY, 'true', currentEvent);
  }

  async restoreSession(): Promise<void> {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      this.tenant.clearAll();
      this.eventId.set('');
      this.initialized.set(true);
      return;
    }
    const tokenEventId = readEventIdFromToken(token);
    if (tokenEventId) {
      this.tenant.setTenant(tokenEventId);
      this.eventId.set(tokenEventId);
    }
    try {
      const res = await firstValueFrom(
        this.http.get<{ member: Member; family: FamilyProfile | null }>(
          `${environment.apiUrl}/auth/me`,
        ),
      );
      const resolvedEventId = res.member.eventId || tokenEventId;
      this.tenant.setTenant(resolvedEventId);
      this.eventId.set(resolvedEventId);
      this.member.set({ ...res.member, eventId: resolvedEventId });
      this.family.set(res.family);
      this.initialized.set(true);
    } catch (error) {
      // Si solo falló el internet, se conserva la sesión para el siguiente intento.
      if (error instanceof HttpErrorResponse && error.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
        this.tenant.clearAll();
        this.eventId.set('');
        this.initialized.set(true);
      }
      this.member.set(null);
      this.family.set(null);
    }
  }

  /** Crea una celebración nueva; quien la crea queda como organizador. */
  async createCelebration(
    payload: NewFamily & { title: string; eventDate: string },
  ): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<SessionResponse & { inviteCode: string }>(
        `${environment.apiUrl}/auth/create-event`,
        payload,
      ),
    );
    saveInviteCode(res.inviteCode);
    this.startSession(res);
    this.markLocalOnboardingSeen();
  }

  async registerFamily(payload: NewFamily): Promise<void> {
    const res = await firstValueFrom(
      this.http.post<SessionResponse>(`${environment.apiUrl}/auth/register-family`, payload),
    );
    this.startSession(res);
    this.markLocalOnboardingSeen();
  }

  async login(memberId: string, pin: string): Promise<{ pinJustCreated: boolean }> {
    const res = await firstValueFrom(
      this.http.post<SessionResponse>(`${environment.apiUrl}/auth/login`, { memberId, pin }),
    );
    this.startSession(res);
    return { pinJustCreated: res.pinJustCreated };
  }

  async markOnboardingSeen(): Promise<void> {
    this.markLocalOnboardingSeen();
    const current = this.member();
    if (!current || current.onboardingSeen) return;

    this.member.set({ ...current, onboardingSeen: true });
    try {
      await firstValueFrom(
        this.http.patch(`${environment.apiUrl}/auth/onboarding`, { seen: true }),
      );
    } catch {
      // No es crítico: en este dispositivo ya quedó marcado.
    }
  }

  updateMemberLocally(changes: Partial<Member>): void {
    const current = this.member();
    if (current) this.member.set({ ...current, ...changes });
  }

  updateFamilyLocally(changes: Partial<FamilyProfile>): void {
    const current = this.family();
    if (current) this.family.set({ ...current, ...changes });
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    clearSharedText();
    this.tenant.clearAll();
    this.eventId.set('');
    this.member.set(null);
    this.family.set(null);
    void this.router.navigate(['/login']);
  }

  private startSession(res: SessionResponse): void {
    const resolvedEventId = res.member.eventId || readEventIdFromToken(res.token);
    this.tenant.setTenant(resolvedEventId);
    localStorage.setItem(TOKEN_KEY, res.token);
    this.eventId.set(resolvedEventId);
    this.member.set({ ...res.member, eventId: resolvedEventId });
    this.family.set(res.family);
    this.initialized.set(true);
  }
}
