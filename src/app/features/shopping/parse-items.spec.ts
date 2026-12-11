import { describe, expect, it } from 'vitest';
import { parseItems } from './parse-items';

describe('parseItems', () => {
  it('separa la cantidad y adivina de qué es', () => {
    expect(parseItems('3 bolsas de hielo')).toEqual([
      { title: 'Hielo', quantity: '3 bolsas', category: 'DESECHABLES' },
    ]);
    expect(parseItems('2kg de carne')).toEqual([
      { title: 'Carne', quantity: '2 kg', category: 'CENA' },
    ]);
    expect(parseItems('2 limones')[0]).toMatchObject({ title: 'Limones', quantity: '2' });
  });

  it('acepta varias a la vez, por comas o renglones pegados', () => {
    expect(parseItems('pavo, refrescos\n- Buñuelos\n2) Una piñata').map((i) => i.title)).toEqual([
      'Pavo',
      'Refrescos',
      'Buñuelos',
      'Una piñata',
    ]);
    expect(parseItems('pavo, refrescos, buñuelos, piñata').map((i) => i.category)).toEqual([
      'CENA',
      'BEBIDAS',
      'POSTRES',
      'DECORACION',
    ]);
  });

  it('no rompe nombres con números ni decimales', () => {
    expect(parseItems('7up')[0]).toMatchObject({ title: '7up', quantity: '1' });
    expect(parseItems('1,5 litros de leche')[0]).toMatchObject({
      title: 'Leche',
      quantity: '1,5 litros',
    });
    expect(parseItems('  ,\n ')).toEqual([]);
  });
});
