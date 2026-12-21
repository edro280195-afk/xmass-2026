import { clearSharedText, takeSharedText } from './shared-content';

describe('shared-content', () => {
  beforeEach(() => {
    sessionStorage.clear();
  });

  it('devuelve una sola vez el texto compartido y lo limpia al leerlo', () => {
    sessionStorage.setItem('xmass2026_shared', 'https://ejemplo.com/regalo');
    expect(takeSharedText()).toBe('https://ejemplo.com/regalo');
    expect(takeSharedText()).toBe('');
  });

  it('limpia contenido compartido pendiente al cerrar sesión', () => {
    sessionStorage.setItem('xmass2026_shared', 'https://ejemplo.com/regalo');
    clearSharedText();
    expect(takeSharedText()).toBe('');
  });
});
