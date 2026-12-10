import { HttpClient, HttpInterceptorFn } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { FamilyGroup, Member } from './models';

const TOKEN_KEY = 'xmass2026_token';
const LOCAL_ONBOARDING_KEY = 'xmass2026_onboarding_seen';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token && req.url.startsWith(environment.apiUrl)) {
    const cloned = req.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
    return next(cloned);
  }
  return next(req);
};

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  readonly member = signal<Member | null>(null);
  readonly family = signal<Omit<FamilyGroup, 'members'> | null>(null);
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
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      this.initialized.set(true);
      return;
    }
    try {
      const res = await firstValueFrom(
        this.http.get<{ member: Member; family: Omit<FamilyGroup, 'members'> | null }>(
          `${environment.apiUrl}/auth/me`,
        ),
      );
      this.member.set(res.member);
      this.family.set(res.family);
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      this.member.set(null);
      this.family.set(null);
    } finally {
      this.initialized.set(true);
    }
  }

  async login(
    memberId: string,
    pin: string,
  ): Promise<{ pinJustCreated: boolean; onboardingSeen: boolean }> {
    const res = await firstValueFrom(
      this.http.post<{
        token: string;
        pinJustCreated: boolean;
        member: Member;
        family: Omit<FamilyGroup, 'members'>;
      }>(`${environment.apiUrl}/auth/login`, { memberId, pin }),
    );
    localStorage.setItem(TOKEN_KEY, res.token);
    this.member.set(res.member);
    this.family.set(res.family);
    this.initialized.set(true);
    return {
      pinJustCreated: res.pinJustCreated,
      onboardingSeen: Boolean(res.member.onboardingSeen),
    };
  }

  async markOnboardingSeen(): Promise<void> {
    this.markLocalOnboardingSeen();
    const current = this.member();
    if (current) {
      this.member.set({ ...current, onboardingSeen: true });
      try {
        await firstValueFrom(
          this.http.patch(`${environment.apiUrl}/auth/onboarding`, { seen: true }),
        );
      } catch {
        // non-blocking
      }
    }
  }

  updateFamilyAliasLocally(alias: string, avatarEmoji: string, accentColor: string): void {
    const current = this.family();
    if (current) {
      this.family.set({ ...current, alias, avatarEmoji, accentColor });
    }
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.member.set(null);
    this.family.set(null);
    void this.router.navigate(['/login']);
  }
}
