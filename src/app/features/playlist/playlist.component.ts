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
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { FeedbackService } from '../../core/feedback.service';
import { errorMessage, firstName } from '../../core/format';
import { PlaylistResponse, PlaylistTrack, SearchTrackResult } from '../../core/models';
import { IconComponent } from '../../shared/icon.component';

@Component({
  selector: 'app-playlist',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <h1 class="title rise">La música</h1>
      <p class="lede rise mt-2" style="--i: 1">Pon las canciones que no pueden faltar esa noche.</p>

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
          <div class="section-head">
            <h2 id="songs-title" class="heading">Las de la familia</h2>
            @if (d.playlistUrl) {
              <a class="link" [href]="d.playlistUrl" target="_blank" rel="noopener">
                Spotify
                <app-icon name="external" size="h-4 w-4" />
              </a>
            }
          </div>

          <ol class="rows">
            @for (song of d.tracks; track song.id) {
              <li class="row">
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
                <div class="min-w-0 flex-1">
                  <p class="truncate font-bold">{{ song.title }}</p>
                  <p class="meta truncate">{{ song.artist }}</p>
                  <p class="meta truncate">La puso {{ addedBy(song) }}</p>
                </div>
                @if (canDelete(song)) {
                  <button type="button" class="icon-btn -mr-2" [attr.aria-label]="'Quitar ' + song.title" (click)="remove(song)">
                    <app-icon name="trash" />
                  </button>
                }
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
              </li>
            } @empty {
              <li class="lede py-4">Todavía no suena nada. Busca la primera arriba.</li>
            }
          </ol>
        </section>

        @if (embedUrl(); as url) {
          <section class="section" aria-label="Reproductor de Spotify">
            <iframe
              [src]="url"
              title="Playlist de la familia en Spotify"
              class="h-[22rem] w-full rounded-2xl border-0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
            ></iframe>
          </section>
        }

        @if (auth.isAdmin()) {
          <section class="section" aria-labelledby="spotify-title">
            <h2 id="spotify-title" class="heading !text-xl">Solo para quien organiza</h2>
            <p class="meta mt-1">{{ spotifyText() }}</p>

            @if (d.spotifyConnected) {
              <button type="button" class="btn btn-secondary mt-4 w-full" (click)="sync()">
                <app-icon name="refresh" />
                Mandar a Spotify lo que falte
              </button>
            } @else if (d.spotifyConfigured) {
              <button type="button" class="btn btn-secondary mt-4 w-full" (click)="connect()">Conectar con Spotify</button>
            }

            <form class="mt-4" (ngSubmit)="saveUrl()">
              <label class="field-label" for="playlist-url">Enlace de una playlist de Spotify</label>
              <div class="flex gap-2">
                <input
                  id="playlist-url"
                  name="url"
                  type="url"
                  class="field"
                  placeholder="https://open.spotify.com/playlist/..."
                  [ngModel]="playlistUrl()"
                  (ngModelChange)="playlistUrl.set($event)"
                />
                <button type="submit" class="btn btn-secondary shrink-0" [disabled]="!playlistUrl().trim()">Usar</button>
              </div>
            </form>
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
  private readonly route = inject(ActivatedRoute);

  readonly data = signal<PlaylistResponse | null>(null);
  readonly loadError = signal('');
  readonly query = signal('');
  readonly results = signal<SearchTrackResult[] | null>(null);
  readonly searching = signal(false);
  readonly adding = signal(false);
  readonly playing = signal('');
  readonly playlistUrl = signal('');

  /** Un solo reproductor: al tocar otra canción, la anterior se calla. */
  private readonly player = new Audio();

  private readonly playlistId = computed(() => this.data()?.playlistId ?? null);
  readonly embedUrl = computed<SafeResourceUrl | null>(() => {
    const id = this.playlistId();
    // El identificador de Spotify solo tiene letras y números.
    if (!id || !/^[A-Za-z0-9]+$/.test(id)) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://open.spotify.com/embed/playlist/${id}?utm_source=generator&theme=0`,
    );
  });

  readonly spotifyText = computed(() => {
    const d = this.data();
    if (d?.spotifyConnected) return 'Spotify está conectado: cada canción nueva se agrega sola.';
    if (d?.spotifyConfigured) return 'Conecta tu cuenta una vez y la playlist se arma sola.';
    return 'El buscador ya funciona. Si tienen una playlist en Spotify, pega su enlace para escucharla aquí.';
  });

  async ngOnInit(): Promise<void> {
    this.player.addEventListener('ended', () => this.playing.set(''));

    const spotify = this.route.snapshot.queryParamMap.get('spotify');
    if (spotify === 'connected') this.feedback.success('Spotify quedó conectado');
    else if (spotify === 'error') this.feedback.error(null, 'No se pudo conectar con Spotify');
    else if (spotify === 'cancelled') this.feedback.error(null, 'Cancelaste la conexión con Spotify');

    await this.load();
  }

  ngOnDestroy(): void {
    this.player.pause();
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      const data = await this.api.getPlaylist();
      this.data.set(data);
      this.playlistUrl.set(data.playlistUrl ?? '');
    } catch (error) {
      this.loadError.set(errorMessage(error, 'No se pudo cargar la música.'));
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
    await this.feedback.run(async () => {
      this.results.set((await this.api.searchTracks(query)).results);
    });
    this.searching.set(false);
  }

  togglePreview(url: string): void {
    if (!url) return;
    if (this.playing() === url) {
      this.player.pause();
      this.playing.set('');
      return;
    }
    this.player.src = url;
    this.playing.set(url);
    this.player.play().catch(() => {
      this.playing.set('');
      this.feedback.error(null, 'No se pudo reproducir esa canción');
    });
  }

  alreadyAdded(result: SearchTrackResult): boolean {
    return (this.data()?.tracks ?? []).some(
      (t) =>
        (result.spotifyTrackId && t.spotifyTrackId === result.spotifyTrackId) ||
        (t.title === result.title && t.artist === result.artist),
    );
  }

  addedBy(song: PlaylistTrack): string {
    return firstName(song.addedByName) || song.addedByFamilyAlias || 'alguien';
  }

  canDelete(song: PlaylistTrack): boolean {
    return this.auth.isAdmin() || song.addedByMemberId === this.auth.member()?.id;
  }

  async add(result: SearchTrackResult): Promise<void> {
    const { source: _source, ...track } = result;
    this.adding.set(true);
    await this.feedback.run(async () => {
      await this.api.addTrack(track);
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

  async connect(): Promise<void> {
    await this.feedback.run(async () => {
      window.location.href = (await this.api.getSpotifyAuthUrl()).url;
    });
  }

  async sync(): Promise<void> {
    let message = '';
    const done = await this.feedback.run(async () => {
      const res = await this.api.syncSpotifyTracks();
      message =
        res.totalPending === 0
          ? 'No faltaba ninguna'
          : `Se mandaron ${res.syncedCount} de ${res.totalPending}`;
      await this.refresh();
    });
    if (done) this.feedback.success(message);
  }

  async saveUrl(): Promise<void> {
    await this.feedback.run(async () => {
      await this.api.linkSpotifyPlaylistUrl(this.playlistUrl().trim());
      await this.refresh();
    }, 'Playlist guardada');
  }

  private async refresh(): Promise<void> {
    this.data.set(await this.api.getPlaylist());
  }
}
