import { HttpClient, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, firstValueFrom, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { getInviteCode, saveInviteCode } from './invite';
import { FamilyProfile, Member } from './models';

const TOKEN_KEY = 'xmass2026_token';
const LOCAL_ONBOARDING_KEY = 'xmass2026_onboarding_seen';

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

  readonly member = signal<Member | null>(null);
  readonly family = signal<FamilyProfile | null>(null);
  readonly initialized = signal(false);

  readonly isAuthenticated = computed(() => Boolean(this.member()));
  readonly isAdmin = computed(() => Boolean(this.member()?.isAdmin));

  hasSeenLocalOnboarding(): boolean {
    return localStorage.getItem(LOCAL_ONBOARDING_KEY) === 'true';
  }

  markLocalOnboardingSeen(): void {
    localStorage.setItem(LOCAL_ONBOARDING_KEY, 'true');
  }

  async restoreSession(): Promise<void> {
    if (!localStorage.getItem(TOKEN_KEY)) {
      this.initialized.set(true);
      return;
    }
    try {
      const res = await firstValueFrom(
        this.http.get<{ member: Member; family: FamilyProfile | null }>(
          `${environment.apiUrl}/auth/me`,
        ),
      );
      this.member.set(res.member);
      this.family.set(res.family);
      this.initialized.set(true);
    } catch (error) {
      // Si solo falló el internet, se conserva la sesión para el siguiente intento.
      if (error instanceof HttpErrorResponse && error.status === 401) {
        localStorage.removeItem(TOKEN_KEY);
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
    this.member.set(null);
    this.family.set(null);
    void this.router.navigate(['/login']);
  }

  private startSession(res: SessionResponse): void {
    localStorage.setItem(TOKEN_KEY, res.token);
    this.member.set(res.member);
    this.family.set(res.family);
    this.initialized.set(true);
  }
}
