import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  OnDestroy,
  OnInit,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, firstName } from '../../core/format';
import { PlaylistResponse, PlaylistTrack, SearchTrackResult } from '../../core/models';
import { musicServiceName, playlistEmbed, searchSongs } from '../../core/music';
import { shareText } from '../../core/share-text';
import { IconComponent } from '../../shared/icon.component';

/** Página gratuita que convierte una lista escrita en una playlist de Spotify. */
const CONVERTER_URL = 'https://www.tunemymusic.com/es/transfer/freetext-to-spotify';

/** Recuerda que ya leyeron cómo funciona, para no repetirlo cada vez. */
const HELP_SEEN_KEY = 'xmass2026_music_help';

interface Player {
  src: SafeResourceUrl;
  height: number;
}

@Component({
  selector: 'app-playlist',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">La música</h1>
      <p class="lede rise mt-2" style="--i: 1">
        Aquí juntan las canciones que quieren oír en la fiesta. No necesitan Spotify ni ninguna cuenta.
      </p>

      @if (helpOpen()) {
        <section class="panel animate-fade-in mt-5 p-5" aria-labelledby="help-title">
          <h2 id="help-title" class="heading !text-xl">Así funciona</h2>
          <ol class="mt-4 space-y-4">
            @for (step of helpSteps; track step.title) {
              <li class="flex gap-3.5">
                <span
                  class="font-display grid h-9 w-9 shrink-0 place-items-center rounded-full bg-snow text-lg font-bold text-night-900"
                  aria-hidden="true"
                >{{ $index + 1 }}</span>
                <div class="min-w-0">
                  <p class="font-bold">{{ step.title }}</p>
                  <p class="meta mt-0.5">{{ step.text }}</p>
                </div>
              </li>
            }
          </ol>
          <p class="mt-4 border-t border-glacier-200/15 pt-4 text-sm leading-relaxed">
            <strong class="text-snow">La página no pone la música sola.</strong>
            Aquí se apunta qué quieren oír, como una lista del súper. La música la pone una persona
            desde su celular, con Spotify o YouTube, conectado a la bocina.
          </p>
          <button type="button" class="btn btn-light mt-4 w-full" (click)="closeHelp()">Ya entendí</button>
        </section>
      } @else {
        <button type="button" class="link mt-1" (click)="helpOpen.set(true)">¿Cómo funciona?</button>
      }

      <form class="rise mt-5 flex gap-2" style="--i: 2" role="search" (ngSubmit)="search()">
        <input
          name="query"
          type="search"
          enterkeyhint="search"
          class="field"
          maxlength="80"
          aria-label="Buscar canción o artista"
          placeholder="Canción o artista"
          [ngModel]="query()"
          (ngModelChange)="onQuery($event)"
        />
        <button type="submit" class="btn btn-primary !w-[3.25rem] shrink-0 !px-0" aria-label="Buscar" [disabled]="searching() || !query().trim()">
          <app-icon name="search" />
        </button>
      </form>

      @if (searching()) {
        <div class="mt-4 space-y-3" aria-label="Buscando">
          <div class="skeleton h-14"></div>
          <div class="skeleton h-14"></div>
        </div>
      } @else if (results() !== null) {
        <section class="animate-fade-in mt-4" aria-label="Resultados">
          <ul class="rows">
            @for (result of results(); track $index) {
              <li class="row">
                <button
                  type="button"
                  class="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-glacier-200/10"
                  [disabled]="!result.previewUrl"
                  [attr.aria-label]="(playing() === result.previewUrl ? 'Pausar ' : 'Escuchar ') + result.title"
                  (click)="togglePreview(result.previewUrl)"
                >
                  @if (result.albumArtUrl) {
                    <img [src]="result.albumArtUrl" alt="" class="h-full w-full object-cover" />
                  }
                  @if (result.previewUrl) {
                    <span class="absolute inset-0 grid place-items-center bg-night-950/45">
                      <app-icon [name]="playing() === result.previewUrl ? 'pause' : 'play'" [filled]="true" />
                    </span>
                  }
                </button>
                <div class="min-w-0 flex-1">
                  <p class="truncate font-bold">{{ result.title }}</p>
                  <p class="meta truncate">{{ result.artist }}</p>
                </div>
                @if (alreadyAdded(result)) {
                  <span class="grid h-11 w-11 shrink-0 place-items-center text-glacier-300" aria-label="Ya está en la lista">
                    <app-icon name="check" />
                  </span>
                } @else {
                  <button type="button" class="icon-btn border border-glacier-200/35" [attr.aria-label]="'Agregar ' + result.title" [disabled]="adding()" (click)="add(result)">
                    <app-icon name="plus" />
                  </button>
                }
              </li>
            } @empty {
              <li class="lede py-4">No encontramos esa canción. Prueba con otro nombre.</li>
            }
          </ul>
        </section>
      }

      @if (loadError()) {
        <p class="lede mt-8">{{ loadError() }}</p>
        <button type="button" class="btn btn-secondary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (!data()) {
        <div class="mt-10 space-y-3" aria-label="Cargando">
          <div class="skeleton h-14"></div>
          <div class="skeleton h-14"></div>
          <div class="skeleton h-14"></div>
        </div>
      } @else if (data(); as d) {
        <section class="section" aria-labelledby="songs-title">
          <div class="mb-2.5 flex items-center justify-between gap-2">
            <h2 id="songs-title" class="heading">Las de la familia</h2>
            @if (songs().length > 0) {
              <span class="count-pill">{{ songs().length }}</span>
            }
          </div>

          <ol class="rows">
            @for (song of songs(); track song.id) {
              <li class="transition-colors" [class.bg-glacier-200/[0.06]]="openSong() === song.id">
                <div class="row">
                  <button
                    type="button"
                    class="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-glacier-200/10"
                    [disabled]="!song.previewUrl"
                    [attr.aria-label]="(playing() === song.previewUrl ? 'Pausar ' : 'Escuchar ') + song.title"
                    (click)="togglePreview(song.previewUrl)"
                  >
                    @if (song.albumArtUrl) {
                      <img [src]="song.albumArtUrl" alt="" loading="lazy" class="h-full w-full object-cover" />
                    }
                    @if (song.previewUrl) {
                      <span class="absolute inset-0 grid place-items-center bg-night-950/45">
                        <app-icon [name]="playing() === song.previewUrl ? 'pause' : 'play'" [filled]="true" />
                      </span>
                    }
                  </button>
                  <button
                    type="button"
                    class="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left"
                    [attr.aria-expanded]="openSong() === song.id"
                    (click)="toggleSong(song.id)"
                  >
                    <span class="min-w-0 flex-1">
                      <span class="block truncate font-bold">{{ song.title }}</span>
                      <span class="meta block truncate">{{ song.artist }}</span>
                      <span class="meta block truncate">La puso {{ addedBy(song) }}</span>
                    </span>
                    <app-icon
                      name="chevron"
                      size="h-4 w-4"
                      class="shrink-0 text-frost transition-transform duration-200"
                      [class.rotate-90]="openSong() === song.id"
                    />
                  </button>
                  <button
                    type="button"
                    class="flex h-11 min-w-11 shrink-0 items-center justify-center gap-1 rounded-full text-sm font-bold transition active:scale-90"
                    [class]="song.hasVoted ? 'text-berry-300' : 'text-frost'"
                    [attr.aria-pressed]="song.hasVoted"
                    [attr.aria-label]="'Me gusta ' + song.title + ', ' + song.votesCount + ' votos'"
                    (click)="vote(song)"
                  >
                    <app-icon name="heart" [filled]="song.hasVoted" />
                    @if (song.votesCount > 0) {
                      {{ song.votesCount }}
                    }
                  </button>
                </div>

                @if (openSong() === song.id) {
                  <div class="animate-fade-in flex flex-wrap items-center gap-x-5 border-t border-glacier-200/12 bg-night-950/30 px-4 py-2">
                    <a class="link" [href]="youtubeSearch(song)" target="_blank" rel="noopener noreferrer">
                      Completa en YouTube
                      <app-icon name="external" size="h-4 w-4" />
                    </a>
                    <a class="link" [href]="spotifySearch(song)" target="_blank" rel="noopener noreferrer">
                      En Spotify
                      <app-icon name="external" size="h-4 w-4" />
                    </a>
                    @if (canDelete(song)) {
                      <button type="button" class="link !text-berry-300" (click)="remove(song)">
                        <app-icon name="trash" size="h-4 w-4" />
                        Quitar
                      </button>
                    }
                  </div>
                }
              </li>
            } @empty {
              <li class="lede py-4">Todavía no suena nada. Busca la primera arriba.</li>
            }
          </ol>
          @if (d.tracks.length > 0) {
            <p class="meta mt-3">
              Las de más corazones van arriba. Toca el nombre de una canción para oírla completa en
              YouTube o Spotify.
            </p>
          }
        </section>

        @if (d.playlistUrl) {
          <section class="section" aria-labelledby="playlist-title">
            <h2 id="playlist-title" class="heading">La playlist para la fiesta</h2>
            <p class="meta mt-1">
              Aquí puedes oír un adelanto. Para ponerla completa en la bocina, ábrela en {{ serviceName() }}.
            </p>
            @if (embed(); as player) {
              <iframe
                title="Playlist de la familia"
                class="mt-3 w-full rounded-2xl border-0"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                referrerpolicy="strict-origin-when-cross-origin"
                loading="lazy"
                [src]="player.src"
                [style.height.px]="player.height"
              ></iframe>
            }
            <button type="button" class="btn btn-primary mt-3 w-full" (click)="sharePlaylist()">
              <app-icon name="share" />
              Compartir la playlist
            </button>
            <a class="btn btn-secondary mt-2.5 w-full" [href]="d.playlistUrl" target="_blank" rel="noopener noreferrer">
              Abrir en {{ serviceName() }}
              <app-icon name="external" size="h-4 w-4" />
            </a>
            @if (auth.isAdmin()) {
              <button type="button" class="link mt-1" [disabled]="saving()" (click)="saveLink('')">
                Quitar la playlist
              </button>
            }
          </section>
        }

        @if (d.tracks.length > 0) {
          <section class="section" aria-labelledby="export-title">
            <h2 id="export-title" class="heading">
              {{ d.playlistUrl ? '¿Pidieron canciones nuevas?' : 'Pásenlas a Spotify' }}
            </h2>
            <p class="meta mt-1">
              Lo hace una sola persona en un par de minutos y queda una playlist para compartir con quien
              quieran. Sirve la cuenta gratis de Spotify.
            </p>

            @if (d.playlistUrl && !exportOpen()) {
              <button type="button" class="btn btn-secondary mt-3 w-full" (click)="exportOpen.set(true)">
                Volver a pasarlas
              </button>
            } @else {
              <ol class="panel animate-fade-in mt-4 space-y-6 p-5">
                <li class="flex gap-3.5">
                  <span class="font-display grid h-9 w-9 shrink-0 place-items-center rounded-full bg-snow text-lg font-bold text-night-900" aria-hidden="true">1</span>
                  <div class="min-w-0 flex-1">
                    <p class="font-bold">Copia las canciones</p>
                    <p class="meta mt-0.5">
                      Este botón copia {{ d.tracks.length === 1 ? 'la canción' : 'las ' + d.tracks.length + ' canciones' }}
                      y abre Tune My Music, una página gratis que arma la playlist.
                    </p>
                    <a class="btn btn-primary mt-3 w-full" [href]="converterUrl" target="_blank" rel="noopener noreferrer" (click)="copySongs()">
                      <app-icon name="copy" />
                      Copiar y abrir
                    </a>
                  </div>
                </li>
                <li class="flex gap-3.5">
                  <span class="font-display grid h-9 w-9 shrink-0 place-items-center rounded-full bg-snow text-lg font-bold text-night-900" aria-hidden="true">2</span>
                  <div class="min-w-0 flex-1">
                    <p class="font-bold">Pega la lista allá</p>
                    <p class="meta mt-0.5">
                      Deja el dedo puesto en el cuadro grande, elige <strong>Pegar</strong> y toca
                      <strong>Convertir lista de canciones</strong>. Sigue los botones: te va a pedir
                      entrar a tu Spotify.
                    </p>
                  </div>
                </li>
                <li class="flex gap-3.5">
                  <span class="font-display grid h-9 w-9 shrink-0 place-items-center rounded-full bg-snow text-lg font-bold text-night-900" aria-hidden="true">3</span>
                  <div class="min-w-0 flex-1">
                    <p class="font-bold">Compártela</p>
                    <p class="meta mt-0.5">
                      En Spotify abre tu playlist nueva, toca los tres puntos, <strong>Compartir</strong> y
                      <strong>Copiar enlace</strong>. Ese enlace ya lo puedes mandar a quien quieras.
                    </p>
                    @if (auth.isAdmin()) {
                      <p class="meta mt-2">Pégalo aquí para que le salga a toda la familia:</p>
                      <form class="mt-2 flex gap-2" (ngSubmit)="saveLink(link())">
                        <input
                          name="url"
                          class="field min-w-0"
                          inputmode="url"
                          aria-label="Enlace de la playlist"
                          placeholder="Pega el enlace"
                          [ngModel]="link()"
                          (ngModelChange)="link.set($event)"
                        />
                        <button type="submit" class="btn btn-secondary shrink-0" [disabled]="saving() || !link().trim()">Usar</button>
                      </form>
                    } @else {
                      <p class="meta mt-2">Para que salga aquí a toda la familia, pásaselo a quien organiza.</p>
                    }
                  </div>
                </li>
              </ol>
            }
          </section>
        }
      }
    </div>
  `,
})
export class PlaylistComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly data = signal<PlaylistResponse | null>(null);
  readonly loadError = signal('');
  readonly query = signal('');
  readonly results = signal<SearchTrackResult[] | null>(null);
  readonly searching = signal(false);
  readonly adding = signal(false);
  readonly saving = signal(false);
  readonly playing = signal('');
  readonly openSong = signal('');
  readonly link = signal('');
  readonly exportOpen = signal(false);
  readonly converterUrl = CONVERTER_URL;
  readonly helpOpen = signal(localStorage.getItem(HELP_SEEN_KEY) !== '1');

  readonly helpSteps = [
    {
      title: 'Pide tus canciones',
      text: 'Escribe el nombre en el buscador y toca el botón +. Puedes oír un pedacito antes.',
    },
    {
      title: 'Dale corazón a las mejores',
      text: 'Las que más corazones junten suben hasta arriba de la lista.',
    },
    {
      title: 'Una persona las pasa a Spotify',
      text: 'Más abajo están los pasos: queda una playlist para la bocina y para compartir.',
    },
  ];

  /** Las más queridas primero; en empate, la más nueva (así las manda el servidor). */
  readonly songs = computed(() =>
    [...(this.data()?.tracks ?? [])].sort((a, b) => b.votesCount - a.votesCount),
  );

  /** Un solo reproductor: al tocar otra canción, la anterior se calla. */
  private readonly audio = new Audio();

  private readonly playlistUrl = computed(() => this.data()?.playlistUrl ?? '');
  readonly serviceName = computed(() => musicServiceName(this.playlistUrl()));
  readonly embed = computed<Player | null>(() => {
    const embed = playlistEmbed(this.playlistUrl());
    if (!embed) return null;
    return {
      src: this.sanitizer.bypassSecurityTrustResourceUrl(embed.src),
      height: embed.height,
    };
  });

  async ngOnInit(): Promise<void> {
    this.audio.addEventListener('ended', () => this.playing.set(''));
    await this.load();
  }

  ngOnDestroy(): void {
    this.audio.pause();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      await this.refresh();
      this.link.set(this.playlistUrl());
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudo cargar la música.'));
    }
  }

  closeHelp(): void {
    localStorage.setItem(HELP_SEEN_KEY, '1');
    this.helpOpen.set(false);
  }

  /** En el formato "Artista - Canción", que es el que entiende el convertidor. */
  async copySongs(): Promise<void> {
    const text = this.songs()
      .map((song) => `${song.artist} - ${song.title}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      this.feedback.success('Canciones copiadas. Ahora pégalas.');
    } catch (error) {
      this.feedback.error(error, 'No se pudo copiar la lista');
    }
  }

  async sharePlaylist(): Promise<void> {
    const result = await shareText(`La música de nuestra Navidad:\n${this.playlistUrl()}`);
    if (result === 'copied') this.feedback.success('Copiamos el enlace. Pégalo donde quieras.');
    if (result === 'failed') this.feedback.error(null, 'No se pudo compartir');
  }

  onQuery(value: string): void {
    this.query.set(value);
    if (!value.trim()) this.results.set(null);
  }

  async search(): Promise<void> {
    const query = this.query().trim();
    if (!query) return;
    this.searching.set(true);
    try {
      this.results.set(await searchSongs(query));
    } catch (error) {
      this.feedback.error(error, 'No pudimos buscar. Revisa tu internet e intenta de nuevo.');
    }
    this.searching.set(false);
  }

  togglePreview(url: string): void {
    if (!url) return;
    if (this.playing() === url) {
      this.audio.pause();
      this.playing.set('');
      return;
    }
    this.audio.src = url;
    this.playing.set(url);
    this.audio.play().catch(() => {
      this.playing.set('');
      this.feedback.error(null, 'No se pudo reproducir esa canción');
    });
  }

  toggleSong(id: string): void {
    this.openSong.update((open) => (open === id ? '' : id));
  }

  youtubeSearch(song: PlaylistTrack): string {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.title} ${song.artist}`)}`;
  }

  spotifySearch(song: PlaylistTrack): string {
    return `https://open.spotify.com/search/${encodeURIComponent(`${song.title} ${song.artist}`)}`;
  }

  alreadyAdded(result: SearchTrackResult): boolean {
    const key = (t: SearchTrackResult) => `${t.title}|${t.artist}`.toLowerCase();
    return (this.data()?.tracks ?? []).some((track) => key(track) === key(result));
  }

  addedBy(song: PlaylistTrack): string {
    return firstName(song.addedByName) || song.addedByFamilyAlias || 'alguien';
  }

  canDelete(song: PlaylistTrack): boolean {
    return this.auth.isAdmin() || song.addedByMemberId === this.auth.member()?.id;
  }

  async add(result: SearchTrackResult): Promise<void> {
    this.adding.set(true);
    await this.feedback.run(async () => {
      await this.api.addTrack(result);
      await this.refresh();
    }, 'Agregada a la lista');
    this.adding.set(false);
  }

  async vote(song: PlaylistTrack): Promise<void> {
    await this.feedback.run(async () => {
      await this.api.toggleTrackVote(song.id);
      await this.refresh();
    });
  }

  async remove(song: PlaylistTrack): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Quitar canción',
      message: `"${song.title}" saldrá de la lista.`,
      confirmLabel: 'Sí, quitarla',
    });
    if (!accepted) return;
    await this.feedback.run(async () => {
      await this.api.deleteTrack(song.id);
      await this.refresh();
    });
  }

  async saveLink(url: string): Promise<void> {
    this.saving.set(true);
    await this.feedback.run(
      async () => {
        await this.api.setPlaylistLink(url.trim());
        await this.refresh();
        this.link.set(this.playlistUrl());
        this.exportOpen.set(false);
      },
      url.trim() ? 'Playlist guardada' : 'Playlist quitada',
    );
    this.saving.set(false);
  }

  private async refresh(): Promise<void> {
    this.data.set(await this.api.getPlaylist());
  }
}
