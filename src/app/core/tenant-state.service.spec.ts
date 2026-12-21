import { beforeEach, describe, expect, it } from 'vitest';
import { TenantStateService } from './tenant-state.service';

describe('TenantStateService (aislamiento estricto por tenant)', () => {
  let service: TenantStateService;

  beforeEach(() => {
    localStorage.clear();
    service = new TenantStateService();
  });

  it('separa completamente localStorage entre dos tenants distintos', () => {
    service.setTenant('evento-alfa');
    service.setItem('studio_frame', 'polar');
    service.setItem('studio_title', 'Familia Alfa');

    service.setTenant('evento-beta');
    expect(service.getItem('studio_frame')).toBeNull();
    expect(service.getItem('studio_title')).toBeNull();

    service.setItem('studio_frame', 'dorado');
    expect(service.getItem('studio_frame')).toBe('dorado');

    service.setTenant('evento-alfa');
    expect(service.getItem('studio_frame')).toBe('polar');
    expect(service.getItem('studio_title')).toBe('Familia Alfa');
  });

  it('limpia la caché en memoria al cambiar de tenant o cerrar sesión', () => {
    service.setTenant('evento-alfa');
    service.setCached('playlist', { tracks: ['Cancion A'] });
    expect(service.getCached<{ tracks: string[] }>('playlist')?.tracks).toEqual(['Cancion A']);

    service.setTenant('evento-beta');
    expect(service.getCached('playlist')).toBeNull();

    service.setCached('playlist', { tracks: ['Cancion B'] });
    service.clearAll();
    expect(service.getCached('playlist')).toBeNull();
  });

  it('descarta respuestas en vuelo que llegan después de cambiar de tenant', async () => {
    let resolveAlpha!: (value: string) => void;
    service.setTenant('evento-alfa');
    const pending = service.fetch(
      'photos',
      () => new Promise<string>((res) => (resolveAlpha = res)),
    );

    // El usuario cambia de celebración antes de que llegue la respuesta de Alfa.
    service.setTenant('evento-beta');
    resolveAlpha('fotos-de-alfa');
    await pending;

    // Beta jamás recibe ni almacena los datos de Alfa.
    expect(service.getCached('photos')).toBeNull();
  });
});
