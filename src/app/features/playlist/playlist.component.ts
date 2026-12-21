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
import { TenantStateService } from '../../core/tenant-state.service';
import { IconComponent } from '../../shared/icon.component';

/** Página gratuita que convierte una lista escrita en una playlist de Spotify o YouTube. */
const CONVERTER_URL = 'https://www.tunemymusic.com/es/transfer/freetext-to-spotify';
const HELP_SEEN_KEY = 'music_help';

type SortMode = 'votes' | 'recent' | 'mine';

interface Player {
  src: SafeResourceUrl;
  height: number;
}

interface QuickMood {
  label: string;
  query: string;
}

const QUICK_MOODS: readonly QuickMood[] = [
  { label: 'Navidad', query: 'Navidad clasicos' },
  { label: 'Cumbia', query: 'Los Angeles Azules cumbia fiesta' },
  { label: 'Pop 2000s', query: 'Luis Miguel pop fiesta' },
  { label: 'Bailable', query: 'fiesta bailable mexico' },
  { label: 'Villancicos', query: 'villancicos navidad espanol' },
  { label: 'Norteño', query: 'nortenas fiesta clasicas' },
];

@Component({
  selector: 'app-playlist',
  imports: [FormsModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page">
      <div class="flex items-end justify-between gap-3">
        <div class="min-w-0">
          <h1 class="title rise">La música</h1>
          <p class="lede rise mt-2" style="--i: 1">
            Busca, escucha un adelanto y arma la playlist al instante con toda la familia.
          </p>
        </div>
        @if (allTracks().length > 0) {
          <span class="count-pill mb-1 shrink-0">{{ allTracks().length }}</span>
        }
      </div>

      <!-- Buscador en vivo con sugerencias rápidas -->
      <div class="rise mt-5" style="--i: 2">
        <form class="flex gap-2" role="search" (ngSubmit)="searchNow()">
          <div class="relative min-w-0 flex-1">
            <input
              name="query"
              type="search"
              enterkeyhint="search"
              autocomplete="off"
              class="field !pr-10"
              maxlength="80"
              aria-label="Buscar canción o artista"
              placeholder="Escribe canción o artista..."
              [ngModel]="query()"
              (ngModelChange)="onQuery($event)"
            />
            @if (query()) {
              <button
                type="button"
                class="icon-btn absolute top-1/2 right-1 -translate-y-1/2 !h-9 !w-9 !text-night-800/70"
                aria-label="Limpiar búsqueda"
                (click)="clearSearch()"
              >
                <app-icon name="x" size="h-4 w-4" />
              </button>
            }
          </div>
          <button
            type="submit"
            class="btn btn-primary !w-[3.25rem] shrink-0 !px-0"
            aria-label="Buscar"
            [disabled]="!query().trim()"
          >
            <app-icon name="search" />
          </button>
        </form>

        <!-- Chips de ambiente: 1 toque para explorar música rápido -->
        <div class="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
          @for (mood of moods; track mood.label) {
            <button
              type="button"
              class="chip !min-h-9 shrink-0 !px-3.5 !text-xs"
              [attr.aria-pressed]="activeMood() === mood.label"
              (click)="pickMood(mood)"
            >
              {{ mood.label }}
            </button>
          }
          <button
            type="button"
            class="chip !min-h-9 shrink-0 !px-3.5 !text-xs"
            [attr.aria-pressed]="manualOpen()"
            (click)="manualOpen.set(!manualOpen())"
          >
            <app-icon name="plus" size="h-3.5 w-3.5" />
            Escribir manual
          </button>
        </div>

        @if (manualOpen()) {
          <form
            class="panel animate-fade-in mt-3 space-y-2.5 p-4"
            (ngSubmit)="addManual()"
          >
            <p class="text-sm font-bold text-snow">Agregar cualquier canción a mano</p>
            <input
              name="manualTitle"
              class="field !min-h-11 !py-2"
              maxlength="120"
              placeholder="Nombre de la canción"
              [ngModel]="manualTitle()"
              (ngModelChange)="manualTitle.set($event)"
            />
            <div class="flex gap-2">
              <input
                name="manualArtist"
                class="field !min-h-11 min-w-0 flex-1 !py-2"
                maxlength="120"
                placeholder="Artista (opcional)"
                [ngModel]="manualArtist()"
                (ngModelChange)="manualArtist.set($event)"
              />
              <button
                type="submit"
                class="btn btn-primary !min-h-11 shrink-0 !px-4"
                [disabled]="!manualTitle().trim() || manualSaving()"
              >
                {{ manualSaving() ? '...' : 'Agregar' }}
              </button>
            </div>
          </form>
        }
      </div>

      <!-- Resultados instantáneos -->
      @if (searching()) {
        <div class="mt-4 space-y-2.5" aria-label="Buscando">
          <div class="skeleton h-14"></div>
          <div class="skeleton h-14"></div>
          <div class="skeleton h-14"></div>
        </div>
      } @else if (results() !== null) {
        <section class="animate-fade-in mt-4" aria-label="Resultados de búsqueda">
          <div class="mb-2 flex items-center justify-between">
            <p class="meta">Toca + para sumar al instante</p>
            <button type="button" class="link !min-h-8 !text-xs" (click)="clearSearch()">
              Cerrar resultados
            </button>
          </div>
          <ul class="rows">
            @for (result of results(); track trackKey(result)) {
              <li class="row">
                <button
                  type="button"
                  class="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-glacier-200/10"
                  [disabled]="!result.previewUrl"
                  [attr.aria-label]="(playingUrl() === result.previewUrl ? 'Pausar ' : 'Escuchar ') + result.title"
                  (click)="togglePreview(result)"
                >
                  @if (result.albumArtUrl) {
                    <img [src]="result.albumArtUrl" alt="" loading="lazy" class="h-full w-full object-cover" />
                  } @else {
                    <span class="grid h-full w-full place-items-center text-glacier-300">
                      <app-icon name="music" />
                    </span>
                  }
                  @if (result.previewUrl) {
                    <span class="absolute inset-0 grid place-items-center bg-night-950/45 transition-opacity">
                      <app-icon [name]="playingUrl() === result.previewUrl ? 'pause' : 'play'" [filled]="true" />
                    </span>
                  }
                </button>
                <div class="min-w-0 flex-1">
                  <p class="truncate font-bold">{{ result.title }}</p>
                  <p class="meta truncate">{{ result.artist }}</p>
                </div>
                @if (alreadyAdded(result)) {
                  <span
                    class="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-glacier-200/15 text-glacier-200"
                    aria-label="Ya está en la lista"
                  >
                    <app-icon name="check" />
                  </span>
                } @else {
                  <button
                    type="button"
                    class="icon-btn border border-glacier-200/35 bg-glacier-200/10 text-snow active:scale-90"
                    [attr.aria-label]="'Agregar ' + result.title"
                    [disabled]="isAdding(result)"
                    (click)="add(result)"
                  >
                    <app-icon name="plus" />
                  </button>
                }
              </li>
            } @empty {
              <li class="p-4 text-center">
                <p class="lede">No encontramos esa canción en el catálogo.</p>
                <button
                  type="button"
                  class="btn btn-secondary btn-sm mt-3"
                  (click)="openManualFromQuery()"
                >
                  <app-icon name="plus" size="h-4 w-4" />
                  Agregar "{{ query().trim() }}" manualmente
                </button>
              </li>
            }
          </ul>
        </section>
      }

      <!-- Mini-reproductor continuo de adelantos -->
      @if (nowPlaying(); as np) {
        <section
          class="panel animate-fade-in sticky top-3 z-20 mt-4 p-3.5 backdrop-blur-md"
          aria-label="Reproductor de adelantos"
        >
          <div class="flex items-center gap-3">
            <div class="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-glacier-200/15">
              @if (np.albumArtUrl) {
                <img [src]="np.albumArtUrl" alt="" class="h-full w-full object-cover" />
              } @else {
                <span class="grid h-full w-full place-items-center text-glacier-300">
                  <app-icon name="music" />
                </span>
              }
            </div>
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-bold text-snow">{{ np.title }}</p>
              <p class="meta truncate text-xs">{{ np.artist }}</p>
            </div>
            <div class="flex items-center gap-0.5">
              <button
                type="button"
                class="icon-btn !h-9 !w-9"
                aria-label="Canción anterior"
                [disabled]="playableSongs().length < 2"
                (click)="stepQueue(-1)"
              >
                <app-icon name="skipPrev" size="h-4 w-4" />
              </button>
              <button
                type="button"
                class="grid h-10 w-10 place-items-center rounded-full bg-snow text-night-900 transition active:scale-90"
                [attr.aria-label]="isPaused() ? 'Reproducir' : 'Pausar'"
                (click)="toggleCurrentPlayback()"
              >
                <app-icon [name]="isPaused() ? 'play' : 'pause'" [filled]="true" size="h-4 w-4" />
              </button>
              <button
                type="button"
                class="icon-btn !h-9 !w-9"
                aria-label="Siguiente canción"
                [disabled]="playableSongs().length < 2"
                (click)="stepQueue(1)"
              >
                <app-icon name="skipNext" size="h-4 w-4" />
              </button>
              <button
                type="button"
                class="icon-btn !h-9 !w-9"
                aria-label="Detener reproductor"
                (click)="stopPlayback()"
              >
                <app-icon name="x" size="h-4 w-4" />
              </button>
            </div>
          </div>
          <div class="mt-2.5 h-1.5 overflow-hidden rounded-full bg-glacier-200/15">
            <div
              class="h-full rounded-full bg-glacier-300 transition-[width] duration-200"
              [style.width.%]="playProgress() * 100"
            ></div>
          </div>
        </section>
      }

      @if (loadError()) {
        <p class="lede mt-8">{{ loadError() }}</p>
        <button type="button" class="btn btn-secondary mt-4 w-full" (click)="load()">Intentar de nuevo</button>
      } @else if (!data()) {
        <div class="mt-8 space-y-3" aria-label="Cargando">
          <div class="skeleton h-14"></div>
          <div class="skeleton h-14"></div>
          <div class="skeleton h-14"></div>
        </div>
      } @else if (data(); as d) {
        <!-- Lista principal de canciones de la celebración -->
        <section class="section !mt-7" aria-labelledby="songs-title">
          <div class="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 id="songs-title" class="heading">Las de la familia</h2>
            @if (playableSongs().length > 0) {
              <button
                type="button"
                class="chip !min-h-9 !px-3.5 !text-xs"
                (click)="playAllPreviews()"
              >
                <app-icon name="play" [filled]="true" size="h-3.5 w-3.5" />
                Escuchar fila
              </button>
            }
          </div>

          @if (allTracks().length > 1) {
            <div class="segmented mb-3" role="group" aria-label="Ordenar canciones">
              <button type="button" [attr.aria-pressed]="sortMode() === 'votes'" (click)="sortMode.set('votes')">
                Más votadas
              </button>
              <button type="button" [attr.aria-pressed]="sortMode() === 'recent'" (click)="sortMode.set('recent')">
                Recientes
              </button>
              <button type="button" [attr.aria-pressed]="sortMode() === 'mine'" (click)="sortMode.set('mine')">
                Mías
              </button>
            </div>
          }

          @if (allTracks().length >= 8) {
            <input
              name="filterList"
              type="search"
              class="field mb-3 !min-h-11 !py-2 !text-sm"
              placeholder="Filtrar canciones de la lista..."
              [ngModel]="listFilter()"
              (ngModelChange)="listFilter.set($event)"
            />
          }

          <ol class="rows">
            @for (song of songs(); track song.id; let idx = $index) {
              <li
                class="transition-colors"
                [class.bg-glacier-200/[0.08]]="openSong() === song.id || playingUrl() === song.previewUrl"
              >
                <div class="row">
                  <button
                    type="button"
                    class="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-glacier-200/10"
                    [disabled]="!song.previewUrl"
                    [attr.aria-label]="(playingUrl() === song.previewUrl && !isPaused() ? 'Pausar ' : 'Escuchar ') + song.title"
                    (click)="togglePreview(song)"
                  >
                    @if (song.albumArtUrl) {
                      <img [src]="song.albumArtUrl" alt="" loading="lazy" class="h-full w-full object-cover" />
                    } @else {
                      <span class="grid h-full w-full place-items-center text-glacier-300">
                        <app-icon name="music" />
                      </span>
                    }
                    @if (song.previewUrl) {
                      <span class="absolute inset-0 grid place-items-center bg-night-950/45">
                        <app-icon
                          [name]="playingUrl() === song.previewUrl && !isPaused() ? 'pause' : 'play'"
                          [filled]="true"
                        />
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
                      <span class="meta block truncate text-xs">La puso {{ addedBy(song) }}</span>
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
                      <span>{{ song.votesCount }}</span>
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
              <li class="lede py-5 text-center">
                {{
                  listFilter().trim() || sortMode() === 'mine'
                    ? 'No hay canciones en este filtro.'
                    : 'Todavía no suena nada. Toca un estilo arriba o busca la primera.'
                }}
              </li>
            }
          </ol>

          @if (allTracks().length > 0) {
            <div class="mt-3 flex flex-wrap gap-2">
              <button type="button" class="btn btn-secondary btn-sm flex-1" (click)="copySongs()">
                <app-icon name="copy" size="h-4 w-4" />
                Copiar lista
              </button>
              <button type="button" class="btn btn-secondary btn-sm flex-1" (click)="shareSongList()">
                <app-icon name="share" size="h-4 w-4" />
                Compartir lista
              </button>
            </div>
          }
        </section>

        <!-- Playlist vinculada (Spotify / YouTube / Apple Music) -->
        @if (d.playlistUrl) {
          <section class="section" aria-labelledby="playlist-title">
            <h2 id="playlist-title" class="heading">La playlist para la fiesta</h2>
            <p class="meta mt-1">
              Ábrela directo en {{ serviceName() }} para ponerla en la bocina sin pausas.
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
            <div class="mt-3 flex gap-2.5">
              <button type="button" class="btn btn-primary flex-1" (click)="sharePlaylist()">
                <app-icon name="share" />
                Compartir
              </button>
              <a class="btn btn-secondary flex-1" [href]="d.playlistUrl" target="_blank" rel="noopener noreferrer">
                Abrir en {{ serviceName() }}
                <app-icon name="external" size="h-4 w-4" />
              </a>
            </div>
            @if (auth.isAdmin()) {
              <button type="button" class="link mt-1" [disabled]="saving()" (click)="saveLink('')">
                Quitar enlace de playlist
              </button>
            }
          </section>
        }

        <!-- Exportación rápida a Spotify / YouTube / Apple Music -->
        @if (allTracks().length > 0) {
          <section class="section" aria-labelledby="export-title">
            <div class="panel p-5">
              <h2 id="export-title" class="heading !text-xl">
                {{ d.playlistUrl ? 'Actualizar playlist en Spotify' : 'Pásala a Spotify o YouTube en 1 minuto' }}
              </h2>
              <p class="meta mt-1">
                Copia las {{ allTracks().length }} canciones ya ordenadas por votos y conviértelas gratis.
              </p>

              <a
                class="btn btn-primary mt-4 w-full"
                [href]="converterUrl"
                target="_blank"
                rel="noopener noreferrer"
                (click)="copySongs()"
              >
                <app-icon name="copy" />
                Copiar {{ allTracks().length }} canciones y abrir convertidor
              </a>

              @if (auth.isAdmin()) {
                <form class="mt-4 flex gap-2 border-t border-glacier-200/15 pt-4" (ngSubmit)="saveLink(link())">
                  <input
                    name="url"
                    class="field min-w-0"
                    inputmode="url"
                    aria-label="Enlace de la playlist"
                    placeholder="Pega enlace de Spotify, YouTube o Apple Music"
                    [ngModel]="link()"
                    (ngModelChange)="link.set($event)"
                  />
                  <button
                    type="submit"
                    class="btn btn-secondary shrink-0"
                    [disabled]="saving() || !link().trim()"
                  >
                    {{ saving() ? '...' : 'Guardar' }}
                  </button>
                </form>
              }

              @if (helpOpen()) {
                <ol class="mt-4 space-y-2 border-t border-glacier-200/15 pt-4 text-sm text-mist">
                  <li><strong class="text-snow">1.</strong> Toca el botón rojo arriba: copia tus canciones y abre Tune My Music.</li>
                  <li><strong class="text-snow">2.</strong> Pega la lista en el cuadro grande y elige tu Spotify, YouTube o Apple Music.</li>
                  <li><strong class="text-snow">3.</strong> Copia el enlace de tu playlist nueva y pégalo aquí para toda la familia.</li>
                </ol>
                <button type="button" class="link mt-2 !text-xs" (click)="closeHelp()">Ocultar pasos</button>
              } @else {
                <button type="button" class="link mt-2 !text-xs" (click)="helpOpen.set(true)">
                  Ver instrucciones paso a paso
                </button>
              }
            </div>
          </section>
        }
      }
    </div>
  `,
})
export class PlaylistComponent implements OnInit, OnDestroy {
  readonly auth = inject(AuthService);
  private readonly api = inject(ApiService);
  private readonly tenant = inject(TenantStateService);
  private readonly feedback = inject(FeedbackService);
  private readonly sanitizer = inject(DomSanitizer);

  readonly moods = QUICK_MOODS;
  readonly converterUrl = CONVERTER_URL;

  readonly data = signal<PlaylistResponse | null>(null);
  readonly loadError = signal('');
  readonly query = signal('');
  readonly activeMood = signal('');
  readonly results = signal<SearchTrackResult[] | null>(null);
  readonly searching = signal(false);
  readonly addingKeys = signal<ReadonlySet<string>>(new Set());
  readonly saving = signal(false);
  readonly openSong = signal('');
  readonly link = signal('');
  readonly sortMode = signal<SortMode>('votes');
  readonly listFilter = signal('');
  readonly manualOpen = signal(false);
  readonly manualTitle = signal('');
  readonly manualArtist = signal('');
  readonly manualSaving = signal(false);
  readonly helpOpen = signal(false);

  // Estado del mini-reproductor continuo
  readonly nowPlaying = signal<SearchTrackResult | null>(null);
  readonly playingUrl = computed(() => this.nowPlaying()?.previewUrl ?? '');
  readonly isPaused = signal(true);
  readonly playProgress = signal(0);

  readonly allTracks = computed(() => this.data()?.tracks ?? []);

  readonly songs = computed(() => {
    const mode = this.sortMode();
    const myId = this.auth.member()?.id;
    const filter = this.listFilter().trim().toLowerCase();

    let list = [...this.allTracks()];
    if (mode === 'mine' && myId) {
      list = list.filter((s) => s.addedByMemberId === myId);
    }
    if (filter) {
      list = list.filter(
        (s) =>
          s.title.toLowerCase().includes(filter) ||
          s.artist.toLowerCase().includes(filter) ||
          (s.addedByName ?? '').toLowerCase().includes(filter),
      );
    }
    if (mode === 'votes') {
      list.sort((a, b) => b.votesCount - a.votesCount);
    }
    return list;
  });

  readonly playableSongs = computed(() => this.songs().filter((s) => Boolean(s.previewUrl)));

  private readonly addedKeySet = computed(() => {
    const set = new Set<string>();
    for (const track of this.allTracks()) {
      set.add(this.trackKey(track));
    }
    return set;
  });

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

  private readonly audio = new Audio();
  private searchTimer: ReturnType<typeof setTimeout> | null = null;
  private searchAbort: AbortController | null = null;
  private readonly votingIds = new Set<string>();

  async ngOnInit(): Promise<void> {
    this.helpOpen.set(this.tenant.getItem(HELP_SEEN_KEY) !== '1');
    this.audio.preload = 'none';
    this.audio.addEventListener('ended', this.onAudioEnded);
    this.audio.addEventListener('timeupdate', this.onAudioTime);
    this.audio.addEventListener('pause', this.onAudioPause);
    this.audio.addEventListener('play', this.onAudioPlay);

    const cached = this.tenant.getCached<PlaylistResponse>('playlist');
    if (cached) {
      this.data.set(cached);
      this.link.set(cached.playlistUrl ?? '');
    }
    await this.load();
  }

  ngOnDestroy(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchAbort?.abort();
    this.audio.pause();
    this.audio.removeEventListener('ended', this.onAudioEnded);
    this.audio.removeEventListener('timeupdate', this.onAudioTime);
    this.audio.removeEventListener('pause', this.onAudioPause);
    this.audio.removeEventListener('play', this.onAudioPlay);
  }

  async load(): Promise<void> {
    this.loadError.set('');
    try {
      const fresh = await this.api.getPlaylist();
      this.data.set(fresh);
      this.link.set(fresh.playlistUrl ?? '');
    } catch (error) {
      if (!this.data()) {
        this.loadError.set(errorMessage(error, 'No se pudo cargar la música.'));
      }
    }
  }

  closeHelp(): void {
    this.tenant.setItem(HELP_SEEN_KEY, '1');
    this.helpOpen.set(false);
  }

  trackKey(track: Pick<SearchTrackResult, 'title' | 'artist'>): string {
    return `${track.title.trim().toLowerCase()}|${track.artist.trim().toLowerCase()}`;
  }

  alreadyAdded(result: SearchTrackResult): boolean {
    return this.addedKeySet().has(this.trackKey(result));
  }

  isAdding(result: SearchTrackResult): boolean {
    return this.addingKeys().has(this.trackKey(result));
  }

  onQuery(value: string): void {
    this.query.set(value);
    this.activeMood.set('');
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const trimmed = value.trim();
    if (!trimmed) {
      this.searchAbort?.abort();
      this.results.set(null);
      this.searching.set(false);
      return;
    }
    if (trimmed.length < 2) return;
    this.searchTimer = setTimeout(() => void this.runSearch(trimmed), 260);
  }

  searchNow(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const trimmed = this.query().trim();
    if (trimmed) void this.runSearch(trimmed);
  }

  pickMood(mood: QuickMood): void {
    if (this.activeMood() === mood.label) {
      this.clearSearch();
      return;
    }
    this.activeMood.set(mood.label);
    this.query.set(mood.label);
    this.manualOpen.set(false);
    void this.runSearch(mood.query);
  }

  clearSearch(): void {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    this.searchAbort?.abort();
    this.query.set('');
    this.activeMood.set('');
    this.results.set(null);
    this.searching.set(false);
  }

  openManualFromQuery(): void {
    this.manualTitle.set(this.query().trim());
    this.manualOpen.set(true);
  }

  private async runSearch(term: string): Promise<void> {
    this.searchAbort?.abort();
    const ctrl = new AbortController();
    this.searchAbort = ctrl;
    this.searching.set(true);
    try {
      const tracks = await searchSongs(term, ctrl.signal);
      if (ctrl.signal.aborted) return;
      this.results.set(tracks);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      this.feedback.error(error, 'No pudimos buscar. Revisa tu internet e intenta de nuevo.');
    } finally {
      if (this.searchAbort === ctrl) this.searching.set(false);
    }
  }

  /** Agrega en 1 sola petición sin bloquear las demás canciones. */
  async add(result: SearchTrackResult): Promise<void> {
    const key = this.trackKey(result);
    if (this.addingKeys().has(key) || this.alreadyAdded(result)) return;

    this.setAddingKey(key, true);
    try {
      const created = await this.api.addTrack(result);
      this.data.update((curr) => {
        if (!curr) return curr;
        if (curr.tracks.some((t) => t.id === created.id)) return curr;
        const next: PlaylistResponse = { ...curr, tracks: [created, ...curr.tracks] };
        this.tenant.setCached('playlist', next);
        return next;
      });
      this.feedback.success(
        created.alreadyExists ? 'Esa canción ya estaba en la lista' : `Agregada: ${created.title}`,
      );
    } catch (error) {
      this.feedback.error(error, 'No se pudo agregar la canción');
    } finally {
      this.setAddingKey(key, false);
    }
  }

  async addManual(): Promise<void> {
    const title = this.manualTitle().trim();
    if (!title || this.manualSaving()) return;
    this.manualSaving.set(true);
    try {
      const created = await this.api.addTrack({
        title,
        artist: this.manualArtist().trim() || 'Varios',
        albumArtUrl: '',
        previewUrl: '',
        externalUrl: '',
      });
      this.data.update((curr) => {
        if (!curr) return curr;
        if (curr.tracks.some((t) => t.id === created.id)) return curr;
        const next: PlaylistResponse = { ...curr, tracks: [created, ...curr.tracks] };
        this.tenant.setCached('playlist', next);
        return next;
      });
      this.manualTitle.set('');
      this.manualArtist.set('');
      this.manualOpen.set(false);
      this.feedback.success(`Agregada: ${created.title}`);
    } catch (error) {
      this.feedback.error(error, 'No se pudo agregar la canción');
    } finally {
      this.manualSaving.set(false);
    }
  }

  /** Voto optimista al instante (0 ms) con sincronización en 1 petición. */
  async vote(song: PlaylistTrack): Promise<void> {
    if (this.votingIds.has(song.id)) return;
    this.votingIds.add(song.id);

    const prevVoted = song.hasVoted;
    const prevCount = song.votesCount;
    const nextVoted = !prevVoted;
    const nextCount = Math.max(0, prevCount + (nextVoted ? 1 : -1));
    this.patchTrack(song.id, { hasVoted: nextVoted, votesCount: nextCount });

    try {
      const res = await this.api.toggleTrackVote(song.id);
      this.patchTrack(song.id, { hasVoted: res.voted, votesCount: res.votesCount });
    } catch (error) {
      this.patchTrack(song.id, { hasVoted: prevVoted, votesCount: prevCount });
      this.feedback.error(error, 'No se pudo guardar tu voto');
    } finally {
      this.votingIds.delete(song.id);
    }
  }

  async remove(song: PlaylistTrack): Promise<void> {
    const accepted = await this.feedback.confirm({
      title: 'Quitar canción',
      message: `"${song.title}" saldrá de la lista.`,
      confirmLabel: 'Sí, quitarla',
    });
    if (!accepted) return;

    const prev = this.data();
    if (this.playingUrl() === song.previewUrl) this.stopPlayback();
    this.data.update((curr) => {
      if (!curr) return curr;
      const next = { ...curr, tracks: curr.tracks.filter((t) => t.id !== song.id) };
      this.tenant.setCached('playlist', next);
      return next;
    });

    try {
      await this.api.deleteTrack(song.id);
    } catch (error) {
      if (prev) {
        this.data.set(prev);
        this.tenant.setCached('playlist', prev);
      }
      this.feedback.error(error, 'No se pudo quitar la canción');
    }
  }

  async saveLink(url: string): Promise<void> {
    this.saving.set(true);
    try {
      const { playlistUrl } = await this.api.setPlaylistLink(url.trim());
      this.data.update((curr) => {
        if (!curr) return curr;
        const next = { ...curr, playlistUrl };
        this.tenant.setCached('playlist', next);
        return next;
      });
      this.link.set(playlistUrl ?? '');
      this.feedback.success(playlistUrl ? 'Playlist guardada' : 'Enlace quitado');
    } catch (error) {
      this.feedback.error(error, 'Revisa el enlace de la playlist');
    } finally {
      this.saving.set(false);
    }
  }

  // ---------- Reproductor continuo de adelantos ----------

  togglePreview(track: SearchTrackResult): void {
    if (!track.previewUrl) return;
    if (this.playingUrl() === track.previewUrl) {
      this.toggleCurrentPlayback();
      return;
    }
    this.playTrack(track);
  }

  playAllPreviews(): void {
    const first = this.playableSongs()[0];
    if (first) this.playTrack(first);
  }

  toggleCurrentPlayback(): void {
    if (!this.nowPlaying()) return;
    if (this.audio.paused) {
      void this.audio.play().catch(() => this.feedback.error(null, 'No se pudo reproducir'));
    } else {
      this.audio.pause();
    }
  }

  stepQueue(dir: 1 | -1): void {
    const queue = this.playableSongs();
    if (queue.length === 0) return;
    const currentUrl = this.playingUrl();
    const index = queue.findIndex((s) => s.previewUrl === currentUrl);
    const nextIndex = index < 0 ? 0 : (index + dir + queue.length) % queue.length;
    this.playTrack(queue[nextIndex]);
  }

  stopPlayback(): void {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.nowPlaying.set(null);
    this.isPaused.set(true);
    this.playProgress.set(0);
  }

  private playTrack(track: SearchTrackResult): void {
    if (!track.previewUrl) return;
    this.nowPlaying.set(track);
    this.playProgress.set(0);
    this.audio.src = track.previewUrl;
    this.audio.play().catch(() => {
      this.isPaused.set(true);
      this.feedback.error(null, 'No se pudo reproducir ese adelanto');
    });
  }

  private readonly onAudioEnded = (): void => {
    const queue = this.playableSongs();
    const index = queue.findIndex((s) => s.previewUrl === this.playingUrl());
    if (index >= 0 && index < queue.length - 1) {
      this.playTrack(queue[index + 1]);
    } else {
      this.isPaused.set(true);
      this.playProgress.set(0);
    }
  };

  private readonly onAudioTime = (): void => {
    const dur = this.audio.duration;
    if (dur && Number.isFinite(dur)) {
      this.playProgress.set(Math.min(1, this.audio.currentTime / dur));
    }
  };

  private readonly onAudioPause = (): void => this.isPaused.set(true);
  private readonly onAudioPlay = (): void => this.isPaused.set(false);

  // ---------- Compartir / copiar / enlaces ----------

  toggleSong(id: string): void {
    this.openSong.update((open) => (open === id ? '' : id));
  }

  youtubeSearch(song: PlaylistTrack): string {
    return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${song.title} ${song.artist}`)}`;
  }

  spotifySearch(song: PlaylistTrack): string {
    return `https://open.spotify.com/search/${encodeURIComponent(`${song.title} ${song.artist}`)}`;
  }

  addedBy(song: PlaylistTrack): string {
    return firstName(song.addedByName) || song.addedByFamilyAlias || 'alguien';
  }

  canDelete(song: PlaylistTrack): boolean {
    return this.auth.isAdmin() || song.addedByMemberId === this.auth.member()?.id;
  }

  private formattedSongsText(): string {
    return [...this.allTracks()]
      .sort((a, b) => b.votesCount - a.votesCount)
      .map((song) => `${song.artist} - ${song.title}`)
      .join('\n');
  }

  async copySongs(): Promise<void> {
    const text = this.formattedSongsText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      this.feedback.success('Lista copiada. Lista para pegar.');
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand('copy');
        this.feedback.success('Lista copiada. Lista para pegar.');
      } catch {
        this.feedback.error(null, 'No se pudo copiar la lista');
      } finally {
        area.remove();
      }
    }
  }

  async shareSongList(): Promise<void> {
    const text = `La música de nuestra fiesta:\n\n${this.formattedSongsText()}`;
    const result = await shareText(text);
    if (result === 'copied') this.feedback.success('Lista copiada para compartir');
    if (result === 'failed') this.feedback.error(null, 'No se pudo compartir');
  }

  async sharePlaylist(): Promise<void> {
    const result = await shareText(`La música de nuestra Navidad:\n${this.playlistUrl()}`);
    if (result === 'copied') this.feedback.success('Copiamos el enlace. Pégalo donde quieras.');
    if (result === 'failed') this.feedback.error(null, 'No se pudo compartir');
  }

  private setAddingKey(key: string, active: boolean): void {
    this.addingKeys.update((curr) => {
      const next = new Set(curr);
      if (active) next.add(key);
      else next.delete(key);
      return next;
    });
  }

  private patchTrack(id: string, changes: Partial<PlaylistTrack>): void {
    this.data.update((curr) => {
      if (!curr) return curr;
      const next: PlaylistResponse = {
        ...curr,
        tracks: curr.tracks.map((t) => (t.id === id ? { ...t, ...changes } : t)),
      };
      this.tenant.setCached('playlist', next);
      return next;
    });
  }
}
