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
import { IconComponent } from '../../shared/icon.component';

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
        <section class="panel animate-fade-in mt-4 px-4 py-1" aria-label="Resultados">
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
          <h2 id="songs-title" class="heading">Las de la familia</h2>

          <ol class="rows mt-1">
            @for (song of songs(); track song.id) {
              <li>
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
                    class="min-h-11 min-w-0 flex-1 text-left"
                    [attr.aria-expanded]="openSong() === song.id"
                    (click)="toggleSong(song.id)"
                  >
                    <span class="block truncate font-bold">{{ song.title }}</span>
                    <span class="meta block truncate">{{ song.artist }}</span>
                    <span class="meta block truncate">La puso {{ addedBy(song) }}</span>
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
                  <div class="animate-fade-in flex flex-wrap items-center gap-x-5 pb-3 pl-16">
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
            <a class="btn btn-secondary mt-3 w-full" [href]="d.playlistUrl" target="_blank" rel="noopener noreferrer">
              Abrir en {{ serviceName() }}
              <app-icon name="external" size="h-4 w-4" />
            </a>
          </section>
        }

        @if (auth.isAdmin()) {
          <section class="section" aria-labelledby="link-title">
            <h2 id="link-title" class="heading !text-xl">
              {{ d.playlistUrl ? 'Cambiar la playlist' : '¿Quieren que suene todo seguido?' }}
            </h2>
            @if (!d.playlistUrl) {
              <p class="meta mt-1">
                Es opcional y lo hace una sola persona, la que va a poner la música:
              </p>
              <ol class="mt-3 list-decimal space-y-2 pl-5 text-[0.9375rem] leading-relaxed">
                <li>Abre Spotify en tu celular (sirve la cuenta gratis) y crea una playlist nueva.</li>
                <li>Agrégale las canciones que pidió la familia.</li>
                <li>
                  Dentro de tu playlist toca los tres puntos, luego <strong>Compartir</strong> y
                  <strong>Copiar enlace</strong>.
                </li>
                <li>Regresa aquí, pega el enlace abajo y toca <strong>Usar</strong>.</li>
              </ol>
              @if (d.tracks.length > 0) {
                <button type="button" class="link mt-1" (click)="copySongs()">
                  <app-icon name="copy" size="h-4 w-4" />
                  Copiar los nombres de las canciones
                </button>
              }
            }
            <form class="mt-3 flex gap-2" (ngSubmit)="saveLink(link())">
              <input
                name="url"
                class="field"
                inputmode="url"
                aria-label="Enlace de la playlist"
                placeholder="Pega el enlace"
                [ngModel]="link()"
                (ngModelChange)="link.set($event)"
              />
              <button type="submit" class="btn btn-secondary shrink-0" [disabled]="saving() || !link().trim()">Usar</button>
            </form>
            <p class="meta mt-2">También sirve un enlace de YouTube, Apple Music o Deezer.</p>
            @if (d.playlistUrl) {
              <button type="button" class="link mt-1" [disabled]="saving()" (click)="saveLink('')">
                Quitar la playlist
              </button>
            }
          </section>
        } @else if (!d.playlistUrl && d.tracks.length > 0) {
          <p class="meta section">
            Si alguien arma una playlist con estas canciones, que le pase el enlace a quien organiza y
            aparecerá aquí para todos.
          </p>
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
      title: 'En la fiesta, alguien las pone',
      text: 'Abre las canciones en YouTube o Spotify, o arma una playlist y pega aquí su enlace.',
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

  async copySongs(): Promise<void> {
    const text = this.songs()
      .map((song) => `${song.title} - ${song.artist}`)
      .join('\n');
    try {
      await navigator.clipboard.writeText(text);
      this.feedback.success('Lista copiada');
    } catch (error) {
      this.feedback.error(error, 'No se pudo copiar la lista');
    }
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
      },
      url.trim() ? 'Playlist guardada' : 'Playlist quitada',
    );
    this.saving.set(false);
  }

  private async refresh(): Promise<void> {
    this.data.set(await this.api.getPlaylist());
  }
}
