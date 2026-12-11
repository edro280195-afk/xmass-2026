import { SearchTrackResult } from './models';

interface ItunesSong {
  trackName?: string;
  artistName?: string;
  artworkUrl100?: string;
  previewUrl?: string;
  trackViewUrl?: string;
}

/** Busca canciones en el catálogo público de Apple: no pide cuentas ni llaves. */
export async function searchSongs(query: string): Promise<SearchTrackResult[]> {
  const params = new URLSearchParams({
    term: query,
    media: 'music',
    entity: 'song',
    country: 'MX',
    limit: '15',
  });
  const response = await fetch(`https://itunes.apple.com/search?${params}`);
  if (!response.ok) throw new Error('El buscador de canciones no respondió');
  const body = (await response.json()) as { results?: ItunesSong[] };
  const secure = (url: string | undefined) => (url?.startsWith('https://') ? url : '');

  return (body.results ?? [])
    .map((song) => ({
      title: song.trackName ?? '',
      artist: song.artistName ?? '',
      albumArtUrl: secure(song.artworkUrl100),
      previewUrl: secure(song.previewUrl),
      externalUrl: secure(song.trackViewUrl),
    }))
    .filter((song) => song.title && song.artist);
}

export interface PlaylistEmbed {
  src: string;
  height: number;
}

const YOUTUBE_HOSTS = ['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'];

/**
 * Convierte el enlace de una playlist en su reproductor. La dirección se arma
 * aquí con piezas revisadas; nunca se mete tal cual lo que se pegó.
 */
export function playlistEmbed(link: string): PlaylistEmbed | null {
  const url = parse(link);
  if (!url) return null;
  const host = url.hostname.replace(/^www\./, '');

  if (host === 'open.spotify.com') {
    const match = /\/(playlist|album|track)\/([A-Za-z0-9]+)/.exec(url.pathname);
    if (!match) return null;
    return {
      src: `https://open.spotify.com/embed/${match[1]}/${match[2]}?theme=0`,
      height: match[1] === 'track' ? 152 : 352,
    };
  }

  if (YOUTUBE_HOSTS.includes(host)) {
    const list = url.searchParams.get('list') ?? '';
    if (/^[\w-]+$/.test(list)) {
      return { src: `https://www.youtube-nocookie.com/embed/videoseries?list=${list}`, height: 220 };
    }
    const video = host === 'youtu.be' ? url.pathname.slice(1) : (url.searchParams.get('v') ?? '');
    if (!/^[\w-]{6,20}$/.test(video)) return null;
    return { src: `https://www.youtube-nocookie.com/embed/${video}`, height: 220 };
  }

  if (host === 'music.apple.com') {
    return { src: `https://embed.music.apple.com${url.pathname}`, height: 450 };
  }

  return null;
}

export function musicServiceName(link: string): string {
  const host = parse(link)?.hostname.replace(/^www\./, '') ?? '';
  if (host.includes('spotify')) return 'Spotify';
  if (YOUTUBE_HOSTS.includes(host)) return 'YouTube';
  if (host.endsWith('apple.com')) return 'Apple Music';
  if (host.includes('deezer')) return 'Deezer';
  return 'su app de música';
}

function parse(link: string): URL | null {
  try {
    const url = new URL(link);
    return url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}
