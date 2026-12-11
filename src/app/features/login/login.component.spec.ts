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

const textOf = (fixture: ReturnType<typeof setup>) =>
  (fixture.nativeElement as HTMLElement).textContent ?? '';

describe('LoginComponent: entrada', () => {
  beforeEach(() => {
    // jsdom no dibuja en canvas; la nieve no es parte de lo que se prueba aquí.
    HTMLCanvasElement.prototype.getContext = () => null;
    localStorage.clear();
  });

  it('sin invitación ofrece crear una Navidad o escribir un código', async () => {
    const getLoginFamilies = vi.fn(async () => ({}));
    const fixture = setup(getLoginFamilies);
    fixture.detectChanges();
    await settle(fixture);

    expect(fixture.componentInstance.view()).toBe('welcome');
    expect(textOf(fixture)).toContain('Crear la Navidad de mi familia');
    expect(textOf(fixture)).toContain('Ya me invitaron');
    expect(getLoginFamilies).not.toHaveBeenCalled();
  });

  it('con invitación va directo a elegir casa y dice de qué celebración es', async () => {
    localStorage.setItem(INVITE_KEY, 'ABCD2345');
    const fixture = setup(
      vi.fn(async () => ({
        event: { title: 'Navidad de los López' },
        pinMode: 'FAMILY',
        hasGlobalPin: false,
        families: [],
      })),
    );
    fixture.detectChanges();
    await settle(fixture);

    expect(fixture.componentInstance.view()).toBe('families');
    expect(textOf(fixture)).toContain('Navidad de los López');
  });

  it('avisa que el código es incorrecto si la API lo rechaza', async () => {
    localStorage.setItem(INVITE_KEY, 'ABCD2345');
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
