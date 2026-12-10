import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { PlaylistResponse, SearchTrackResult } from '../../core/models';

@Component({
  selector: 'app-playlist',
  standalone: true,
  imports: [FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="space-y-6">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span class="text-xs font-bold tracking-wider text-green-300 uppercase">Fase 6</span>
          <h1 class="font-display text-3xl font-bold text-amber-50">
            🎵 Playlist Navideña Familiar
          </h1>
          <p class="mt-1 text-xs text-emerald-100/75">
            Busca tus canciones favoritas (villancicos, cumbias, clásicos de fiesta) y súmalas a la playlist oficial.
          </p>
        </div>

        @if (data()?.playlistUrl) {
          <a
            [href]="data()!.playlistUrl!"
            target="_blank"
            rel="noopener"
            class="inline-flex items-center gap-2 rounded-2xl bg-[#1DB954] px-4 py-2.5 text-xs font-extrabold text-black shadow-lg hover:brightness-110"
          >
            🎧 Abrir en Spotify
          </a>
        }
      </div>

      @if (statusBanner()) {
        <div class="rounded-2xl border border-emerald-400/40 bg-emerald-500/20 px-4 py-3 text-sm font-semibold text-emerald-100">
          {{ statusBanner() }}
        </div>
      }

      <!-- Admin Spotify Connection Box -->
      @if (auth.isAdmin() && data(); as d) {
        <section class="festive-card rounded-3xl border-green-400/25 p-5">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-lg">🎧</span>
                <h2 class="font-bold text-amber-50">Integración con Spotify (Organizador)</h2>
                @if (d.spotifyConnected) {
                  <span class="rounded-full bg-green-500/25 px-2.5 py-0.5 text-[11px] font-bold text-green-200">
                    ✅ Conectado y sincronizando
                  </span>
                } @else if (d.spotifyConfigured) {
                  <span class="rounded-full bg-amber-500/25 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                    ⚡ Credenciales listas — falta autorizar
                  </span>
                } @else {
                  <span class="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-bold text-white/75">
                    Modo catálogo (sin llaves Spotify aún)
                  </span>
                }
              </div>
              <p class="mt-1 text-xs text-emerald-100/75">
                @if (d.spotifyConnected) {
                  Cada canción que agregue la familia se guarda aquí y se manda automáticamente a tu playlist de Spotify.
                } @else if (d.spotifyConfigured) {
                  Conecta tu cuenta Spotify Premium una sola vez para crear la playlist y sincronizar en automático.
                } @else {
                  El buscador ya funciona con previews gratis. Cuando agregues SPOTIFY_CLIENT_ID y SPOTIFY_CLIENT_SECRET al .env del API, podrás conectar tu cuenta aquí.
                }
              </p>
            </div>

            <div class="flex flex-wrap gap-2">
              @if (d.spotifyConfigured && !d.spotifyConnected) {
                <button
                  type="button"
                  (click)="connectSpotify()"
                  class="cursor-pointer rounded-xl bg-[#1DB954] px-4 py-2 text-xs font-extrabold text-black hover:brightness-110"
                >
                  Conectar Spotify Premium
                </button>
              }
              @if (d.spotifyConnected) {
                <button
                  type="button"
                  (click)="syncPending()"
                  class="cursor-pointer rounded-xl bg-green-500/25 px-4 py-2 text-xs font-bold text-green-100 hover:bg-green-500/35"
                >
                  🔄 Sincronizar pendientes
                </button>
              }
            </div>
          </div>

          <!-- Optional manual playlist embed link -->
          <div class="mt-4 flex flex-wrap gap-2 border-t border-white/10 pt-3">
            <input
              type="text"
              [ngModel]="manualPlaylistUrl()"
              (ngModelChange)="manualPlaylistUrl.set($event)"
              placeholder="O pega el enlace de una playlist existente de Spotify (https://open.spotify.com/playlist/...)"
              class="min-w-[260px] flex-1 rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs text-white"
            />
            <button
              type="button"
              (click)="saveManualPlaylistUrl()"
              class="cursor-pointer rounded-xl bg-white/10 px-4 py-2 text-xs font-bold text-amber-100 hover:bg-white/20"
            >
              Vincular enlace
            </button>
          </div>
        </section>
      }

      <!-- Search + Add Songs -->
      <section class="festive-card rounded-3xl p-6">
        <h2 class="font-display mb-3 text-xl font-bold text-amber-50">
          🔍 Buscar y agregar canción
        </h2>
        <form (ngSubmit)="search()" class="flex gap-2">
          <input
            type="text"
            name="searchQ"
            [ngModel]="searchQuery()"
            (ngModelChange)="searchQuery.set($event)"
            placeholder="Busca por canción o artista (ej. Luis Miguel Navidad, Mariah Carey, Los Ángeles Azules...)"
            class="flex-1 rounded-2xl border border-white/15 bg-black/30 px-4 py-3 text-sm text-white focus:border-amber-300 focus:outline-none"
          />
          <button
            type="submit"
            [disabled]="searching() || !searchQuery().trim()"
            class="cursor-pointer rounded-2xl bg-gradient-to-r from-red-600 to-amber-500 px-6 py-3 text-xs font-extrabold text-white disabled:opacity-45"
          >
            {{ searching() ? 'Buscando...' : 'Buscar' }}
          </button>
        </form>

        @if (searchResults().length > 0) {
          <div class="mt-4 grid gap-2.5 sm:grid-cols-2">
            @for (r of searchResults(); track $index) {
              <div
                class="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3"
              >
                <div class="flex min-w-0 items-center gap-3">
                  @if (r.albumArtUrl) {
                    <img
                      [src]="r.albumArtUrl"
                      [alt]="r.title"
                      class="h-12 w-12 shrink-0 rounded-xl object-cover"
                    />
                  } @else {
                    <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl">
                      🎵
                    </div>
                  }
                  <div class="min-w-0">
                    <div class="truncate text-sm font-bold text-amber-50">{{ r.title }}</div>
                    <div class="truncate text-xs text-emerald-100/75">{{ r.artist }}</div>
                    @if (r.previewUrl) {
                      <audio
                        [src]="r.previewUrl"
                        controls
                        class="mt-1 h-7 w-40 opacity-85"
                      ></audio>
                    }
                  </div>
                </div>

                <button
                  type="button"
                  (click)="addTrack(r)"
                  class="shrink-0 cursor-pointer rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-emerald-950 hover:brightness-110"
                >
                  + Agregar
                </button>
              </div>
            }
          </div>
        }
      </section>

      <!-- Spotify Embed + Family Tracklist -->
      <div class="grid gap-6 lg:grid-cols-5">
        @if (embedUrl(); as safeUrl) {
          <section class="festive-card rounded-3xl p-4 lg:col-span-2">
            <h2 class="font-display mb-3 text-lg font-bold text-amber-50">
              🎧 Reproductor Spotify
            </h2>
            <iframe
              [src]="safeUrl"
              width="100%"
              height="420"
              frameborder="0"
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              class="rounded-2xl"
            ></iframe>
          </section>
        }

        <section
          class="festive-card rounded-3xl p-6"
          [class]="embedUrl() ? 'lg:col-span-3' : 'lg:col-span-5'"
        >
          <h2 class="font-display mb-4 text-xl font-bold text-amber-50">
            🎶 Canciones propuestas por la familia ({{ data()?.tracks?.length || 0 }})
          </h2>

          <div class="space-y-2.5">
            @for (t of data()?.tracks || []; track t.id) {
              <div
                class="flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-3"
              >
                <div class="flex min-w-0 items-center gap-3">
                  @if (t.albumArtUrl) {
                    <img
                      [src]="t.albumArtUrl"
                      [alt]="t.title"
                      class="h-12 w-12 shrink-0 rounded-xl object-cover"
                    />
                  } @else {
                    <div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-xl">
                      🎶
                    </div>
                  }
                  <div class="min-w-0">
                    <div class="flex items-center gap-2">
                      <span class="truncate text-sm font-bold text-amber-50">{{ t.title }}</span>
                      @if (t.syncedToSpotify) {
                        <span
                          class="shrink-0 rounded-full bg-green-500/20 px-2 py-0.5 text-[10px] font-bold text-green-300"
                        >
                          Spotify ✓
                        </span>
                      }
                    </div>
                    <div class="truncate text-xs text-emerald-100/75">{{ t.artist }}</div>
                    <div class="text-[11px] text-amber-200/75">
                      {{ t.addedByFamilyEmoji }} Propuesta por {{ t.addedByName }}
                      @if (t.addedByFamilyAlias) {
                        · {{ t.addedByFamilyAlias }}
                      }
                    </div>
                  </div>
                </div>

                <div class="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    (click)="toggleVote(t.id)"
                    class="cursor-pointer rounded-xl border px-3 py-1.5 text-xs font-bold transition"
                    [class]="
                      t.hasVoted
                        ? 'border-pink-400 bg-pink-500/25 text-pink-100'
                        : 'border-white/10 bg-white/5 text-white/80 hover:bg-white/15'
                    "
                  >
                    ❤️ {{ t.votesCount }}
                  </button>
                  @if (auth.isAdmin() || t.addedByMemberId === auth.member()?.id) {
                    <button
                      type="button"
                      (click)="deleteTrack(t.id)"
                      class="cursor-pointer text-xs text-red-300/70 hover:text-red-200"
                    >
                      🗑️
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <p class="py-6 text-center text-sm text-emerald-100/60">
                ¡Aún no hay canciones! Busca arriba la primera rolita navideña o cumbia para romper el hielo.
              </p>
            }
          </div>
        </section>
      </div>
    </div>
  `,
})
export class PlaylistComponent implements OnInit {
  private readonly api = inject(ApiService);
  readonly auth = inject(AuthService);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly route = inject(ActivatedRoute);

  readonly data = signal<PlaylistResponse | null>(null);
  readonly searchQuery = signal('');
  readonly searching = signal(false);
  readonly searchResults = signal<SearchTrackResult[]>([]);
  readonly statusBanner = signal('');
  readonly manualPlaylistUrl = signal('');

  readonly embedUrl = computed<SafeResourceUrl | null>(() => {
    const id = this.data()?.playlistId;
    if (!id) return null;
    return this.sanitizer.bypassSecurityTrustResourceUrl(
      `https://open.spotify.com/embed/playlist/${id}?utm_source=generator&theme=0`,
    );
  });

  async ngOnInit(): Promise<void> {
    const spotifyState = this.route.snapshot.queryParamMap.get('spotify');
    if (spotifyState === 'connected') {
      this.statusBanner.set('🎧 ¡Spotify conectado con éxito! Ya creamos y vinculamos tu playlist de Navidad 2026.');
    } else if (spotifyState === 'error') {
      this.statusBanner.set('No se pudo completar la conexión con Spotify. Revisa tus credenciales y Redirect URI.');
    }
    await this.reload();
  }

  async reload(): Promise<void> {
    const res = await this.api.getPlaylist();
    this.data.set(res);
    this.manualPlaylistUrl.set(res.playlistUrl || '');
  }

  async search(): Promise<void> {
    if (!this.searchQuery().trim()) return;
    this.searching.set(true);
    try {
      const res = await this.api.searchTracks(this.searchQuery().trim());
      this.searchResults.set(res.results);
    } finally {
      this.searching.set(false);
    }
  }

  async addTrack(r: SearchTrackResult): Promise<void> {
    await this.api.addTrack({
      title: r.title,
      artist: r.artist,
      albumArtUrl: r.albumArtUrl,
      spotifyUri: r.spotifyUri,
      spotifyTrackId: r.spotifyTrackId,
      previewUrl: r.previewUrl,
      externalUrl: r.externalUrl,
    });
    this.statusBanner.set(`🎵 "${r.title}" agregada a la playlist familiar.`);
    await this.reload();
  }

  async toggleVote(id: string): Promise<void> {
    await this.api.toggleTrackVote(id);
    await this.reload();
  }

  async deleteTrack(id: string): Promise<void> {
    await this.api.deleteTrack(id);
    await this.reload();
  }

  async connectSpotify(): Promise<void> {
    const res = await this.api.getSpotifyAuthUrl();
    window.location.href = res.url;
  }

  async syncPending(): Promise<void> {
    const res = await this.api.syncSpotifyTracks();
    this.statusBanner.set(
      `🔄 Sincronizadas ${res.syncedCount} de ${res.totalPending} canciones pendientes a Spotify.`,
    );
    await this.reload();
  }

  async saveManualPlaylistUrl(): Promise<void> {
    await this.api.linkSpotifyPlaylistUrl(this.manualPlaylistUrl());
    this.statusBanner.set('✅ Enlace de playlist de Spotify guardado.');
    await this.reload();
  }
}
