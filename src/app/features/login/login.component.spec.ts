import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { LoginComponent } from './login.component';

const INVITE_KEY = 'xmass2026_invite';

function setup(getLoginFamilies: () => Promise<unknown>) {
  const auth = {
    initialized: () => true,
    isAuthenticated: () => false,
    restoreSession: async () => undefined,
  };
  TestBed.configureTestingModule({
    imports: [LoginComponent],
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: auth },
      { provide: ApiService, useValue: { getLoginFamilies } },
    ],
  });
  const fixture = TestBed.createComponent(LoginComponent);
  return fixture;
}

/** Espera a que la pantalla deje de cargar y la dibuja. */
async function settle(fixture: ReturnType<typeof setup>) {
  await vi.waitFor(() => expect(fixture.componentInstance.view()).not.toBe('loading'));
  fixture.detectChanges();
}

describe('LoginComponent: código de invitación', () => {
  beforeEach(() => {
    // jsdom no dibuja en canvas; la nieve no es parte de lo que se prueba aquí.
    HTMLCanvasElement.prototype.getContext = () => null;
    localStorage.clear();
  });

  it('va directo a elegir casa cuando la API ya no pide el código', async () => {
    const getLoginFamilies = vi.fn(async () => ({
      pinMode: 'FAMILY',
      hasGlobalPin: false,
      families: [],
    }));
    const fixture = setup(getLoginFamilies);
    fixture.detectChanges();
    await settle(fixture);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(getLoginFamilies).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.view()).toBe('families');
    expect(text).toContain('¿De qué casa eres?');
    expect(text).not.toContain('Código de invitación');
  });

  it('muestra la pantalla del código, sin regañar, si la API lo exige y no hay uno guardado', async () => {
    const unauthorized = new HttpErrorResponse({
      status: 401,
      error: { message: 'Necesitas el código de invitación de la familia' },
    });
    const fixture = setup(vi.fn(async () => Promise.reject(unauthorized)));
    fixture.detectChanges();
    await settle(fixture);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(fixture.componentInstance.view()).toBe('code');
    expect(fixture.componentInstance.error()).toBe('');
    expect(text).toContain('Código de invitación');
  });

  it('avisa que el código es incorrecto si había uno guardado y la API lo rechaza', async () => {
    localStorage.setItem(INVITE_KEY, 'ABC234');
    const unauthorized = new HttpErrorResponse({
      status: 401,
      error: { message: 'Ese código de invitación no es correcto' },
    });
    const fixture = setup(vi.fn(async () => Promise.reject(unauthorized)));
    fixture.detectChanges();
    await settle(fixture);

    expect(fixture.componentInstance.view()).toBe('code');
    expect(fixture.componentInstance.error()).toContain('no es correcto');
  });
});
