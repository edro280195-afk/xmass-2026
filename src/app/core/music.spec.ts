import { playlistEmbed } from './music';

describe('playlistEmbed', () => {
  it('arma el reproductor de una playlist de Spotify, aunque el enlace traiga idioma', () => {
    expect(playlistEmbed('https://open.spotify.com/intl-es/playlist/37i9dQZF1?si=abc')?.src).toBe(
      'https://open.spotify.com/embed/playlist/37i9dQZF1?theme=0',
    );
  });

  it('arma el reproductor de una lista de YouTube', () => {
    expect(playlistEmbed('https://music.youtube.com/playlist?list=PLabc_123-x')?.src).toBe(
      'https://www.youtube-nocookie.com/embed/videoseries?list=PLabc_123-x',
    );
  });

  it('no mete en la página nada que no reconozca', () => {
    expect(playlistEmbed('https://sitio-raro.example/playlist/1')).toBeNull();
    expect(playlistEmbed('javascript:alert(1)')).toBeNull();
    expect(playlistEmbed('https://youtube.com/watch?v="><script>')).toBeNull();
  });
});
