import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from '../core/auth.service';
import { FeedbackService } from '../core/feedback.service';
import { installedApp, installPrompt, InstallPromptEvent, justInstalled } from '../core/pwa';
import { PushService } from '../core/push.service';
import { TenantStateService } from '../core/tenant-state.service';
import { NotifyInviteComponent } from './notify-invite.component';

describe('NotifyInviteComponent (botones independientes de instalar y avisos)', () => {
  const pushActive = signal(false);
  const pushCanAsk = signal(true);
  const pushPermission = signal<NotificationPermission>('default');
  const pushWantsFun = signal(true);

  const fakePush = {
    supported: true,
    active: pushActive,
    canAsk: pushCanAsk,
    permission: pushPermission,
    wantsFun: pushWantsFun,
    enable: vi.fn(async () => {
      pushActive.set(true);
      pushCanAsk.set(false);
      pushPermission.set('granted');
      return true;
    }),
    disable: vi.fn(async () => undefined),
    setWantsFun: vi.fn(async () => undefined),
    sendTest: vi.fn(async () => true),
  };

  beforeEach(() => {
    localStorage.clear();
    pushActive.set(false);
    pushCanAsk.set(true);
    pushPermission.set('default');
    installedApp.set(false);
    justInstalled.set(false);
    installPrompt.set({
      prompt: vi.fn(async () => undefined),
      userChoice: Promise.resolve({ outcome: 'accepted', platform: 'web' }),
    } as unknown as InstallPromptEvent);

    TestBed.configureTestingModule({
      imports: [NotifyInviteComponent],
      providers: [
        { provide: PushService, useValue: fakePush },
        { provide: AuthService, useValue: { eventId: signal('tenant-1') } },
        {
          provide: FeedbackService,
          useValue: { success: vi.fn(), error: vi.fn(), run: vi.fn(async (fn: () => unknown) => fn()) },
        },
        TenantStateService,
      ],
    });
  });

  it('activar notificaciones NO oculta el botón de instalar la app', async () => {
    const fixture = TestBed.createComponent(NotifyInviteComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Activar avisos');
    expect(fixture.nativeElement.textContent).toContain('Instalar la app');

    await fixture.componentInstance.turnOn();
    fixture.detectChanges();

    expect(fixture.componentInstance.visible()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('Avisos activados');
    expect(fixture.nativeElement.textContent).toContain('Instalar la app');
  });

  it('instalar la app NO oculta el botón de activar notificaciones', async () => {
    const fixture = TestBed.createComponent(NotifyInviteComponent);
    fixture.detectChanges();

    await fixture.componentInstance.install();
    fixture.detectChanges();

    expect(fixture.componentInstance.visible()).toBe(true);
    expect(fixture.nativeElement.textContent).toContain('App instalada');
    expect(fixture.nativeElement.textContent).toContain('Activar avisos');
  });
});
