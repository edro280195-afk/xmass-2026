import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    // jsdom no dibuja en canvas; la nieve no es parte de lo que se prueba aquí.
    HTMLCanvasElement.prototype.getContext = () => null;
    await TestBed.configureTestingModule({
      imports: [App],
    }).compileComponents();
  });

  it('arranca la aplicación', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });
});
