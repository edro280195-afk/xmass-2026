import { HttpClient, HttpEventType, HttpRequest } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Activity,
  AliasSuggestion,
  Announcement,
  EventConfig,
  EventSummary,
  ExpensesResponse,
  FamilyGroup,
  LoginFamily,
  Photo,
  PinMode,
  PlaylistResponse,
  PlaylistTrack,
  RequirementAction,
  RsvpStatus,
  SearchTrackResult,
  RelativeReveal,
  SecretSantaResponse,
  ShoppingAction,
  ShoppingCategory,
  ShoppingItem,
  Wish,
  WishlistResponse,
} from './models';
import { TenantStateService } from './tenant-state.service';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly tenant = inject(TenantStateService);
  private readonly base = environment.apiUrl;

  // Acceso
  getLoginFamilies() {
    return firstValueFrom(
      this.http.get<{
        event: EventSummary;
        pinMode: PinMode;
        hasGlobalPin: boolean;
        families: LoginFamily[];
      }>(`${this.base}/auth/families`),
    );
  }

  // Evento
  async getEvent(fresh = false) {
    const ev = await this.tenant.fetch(
      'event',
      () => firstValueFrom(this.http.get<EventConfig>(`${this.base}/event`)),
      fresh ? 0 : 15_000,
    );
    if (ev.title) this.tenant.celebrationTitle.set(ev.title);
    return ev;
  }

  async updateEvent(payload: Partial<EventConfig>) {
    const updated = await firstValueFrom(this.http.patch<EventConfig>(`${this.base}/event`, payload));
    this.tenant.setCached('event', updated);
    if (updated.title) this.tenant.celebrationTitle.set(updated.title);
    return updated;
  }

  async regenerateInviteCode() {
    const res = await firstValueFrom(
      this.http.post<{ inviteCode: string }>(`${this.base}/event/invite-code`, {}),
    );
    this.tenant.invalidate('event');
    return res;
  }

  async deleteEvent() {
    const res = await firstValueFrom(this.http.delete(`${this.base}/event`));
    this.tenant.clearAll();
    return res;
  }

  // Familias
  getFamilies() {
    return this.tenant.fetch('families', () =>
      firstValueFrom(this.http.get<FamilyGroup[]>(`${this.base}/families`)),
    );
  }

  getAliasSuggestions(count = 6) {
    return firstValueFrom(
      this.http.get<{ suggestions: AliasSuggestion[] }>(
        `${this.base}/families/alias-suggestions?count=${count}`,
      ),
    );
  }

  async createFamily(payload: {
    name: string;
    alias?: string;
    avatarEmoji?: string;
    accentColor?: string;
    pin?: string | null;
    members?: Array<{ fullName: string; isAdult: boolean }>;
  }) {
    const res = await firstValueFrom(this.http.post<FamilyGroup>(`${this.base}/families`, payload));
    this.tenant.invalidate('families');
    this.tenant.invalidate('santa');
    this.tenant.invalidate('expenses');
    return res;
  }

  async updateFamily(
    id: string,
    payload: {
      name?: string;
      alias?: string;
      avatarEmoji?: string;
      accentColor?: string;
      pin?: string | null;
    },
  ) {
    const res = await firstValueFrom(
      this.http.patch<FamilyGroup>(`${this.base}/families/${id}`, payload),
    );
    this.tenant.invalidate('families');
    this.tenant.invalidate('santa');
    this.tenant.invalidate('expenses');
    return res;
  }

  async deleteFamily(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/families/${id}`));
    this.tenant.invalidate('families');
    this.tenant.invalidate('santa');
    this.tenant.invalidate('expenses');
    return res;
  }

  async addMember(familyId: string, payload: { fullName: string; isAdult: boolean }) {
    const res = await firstValueFrom(
      this.http.post<{ id: string }>(`${this.base}/families/${familyId}/members`, payload),
    );
    this.tenant.invalidate('families');
    this.tenant.invalidate('santa');
    this.tenant.invalidate('expenses');
    return res;
  }

  async updateMember(
    memberId: string,
    payload: { fullName?: string; isAdult?: boolean; isAdmin?: boolean; rsvpStatus?: RsvpStatus },
  ) {
    const res = await firstValueFrom(
      this.http.patch(`${this.base}/families/members/${memberId}`, payload),
    );
    this.tenant.invalidate('families');
    this.tenant.invalidate('expenses');
    return res;
  }

  async deleteMember(memberId: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/families/members/${memberId}`));
    this.tenant.invalidate('families');
    this.tenant.invalidate('santa');
    this.tenant.invalidate('expenses');
    return res;
  }

  // Avisos
  getAnnouncements() {
    return this.tenant.fetch('announcements', () =>
      firstValueFrom(this.http.get<Announcement[]>(`${this.base}/announcements`)),
    );
  }

  async createAnnouncement(payload: { title: string; body: string; pinned?: boolean }) {
    const res = await firstValueFrom(
      this.http.post<Announcement>(`${this.base}/announcements`, payload),
    );
    this.tenant.invalidate('announcements');
    return res;
  }

  async deleteAnnouncement(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/announcements/${id}`));
    this.tenant.invalidate('announcements');
    return res;
  }

  // Avisos al celular
  getPushKey() {
    return firstValueFrom(this.http.get<{ publicKey: string }>(`${this.base}/notifications/key`));
  }

  subscribePush(device: {
    endpoint: string;
    keys: { p256dh: string; auth: string };
    wantsFun?: boolean;
  }) {
    return firstValueFrom(
      this.http.post<{ wantsFun: boolean }>(`${this.base}/notifications/subscribe`, device),
    );
  }

  unsubscribePush(endpoint: string) {
    return firstValueFrom(this.http.post(`${this.base}/notifications/unsubscribe`, { endpoint }));
  }

  testPush(endpoint: string) {
    return firstValueFrom(
      this.http.post<{ sent: boolean }>(`${this.base}/notifications/test`, { endpoint }),
    );
  }

  // Compras
  getShopping() {
    return this.tenant.fetch('shopping', () =>
      firstValueFrom(this.http.get<ShoppingItem[]>(`${this.base}/shopping`)),
    );
  }

  /** Agrega una o varias cosas de golpe. */
  async addShoppingItems(items: Array<{ title: string; quantity: string; category: ShoppingCategory }>) {
    const res = await firstValueFrom(
      this.http.post<{ added: number }>(`${this.base}/shopping/bulk`, { items }),
    );
    this.tenant.invalidate('shopping');
    return res;
  }

  async updateShoppingItem(id: string, action: ShoppingAction) {
    const res = await firstValueFrom(
      this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, { action }),
    );
    this.tenant.invalidate('shopping');
    this.tenant.invalidate('expenses');
    return res;
  }

  async setShoppingStatus(id: string, status: ShoppingItem['status']) {
    const res = await firstValueFrom(
      this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, { status }),
    );
    this.tenant.invalidate('shopping');
    this.tenant.invalidate('expenses');
    return res;
  }

  async updateShoppingDetails(id: string, details: { quantity: string; notes: string }) {
    const res = await firstValueFrom(
      this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, details),
    );
    this.tenant.invalidate('shopping');
    return res;
  }

  async deleteShoppingItem(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/shopping/${id}`));
    this.tenant.invalidate('shopping');
    this.tenant.invalidate('expenses');
    return res;
  }

  // Juegos
  getActivities() {
    return this.tenant.fetch('activities', () =>
      firstValueFrom(this.http.get<Activity[]>(`${this.base}/activities`)),
    );
  }

  async createActivity(payload: {
    title: string;
    description?: string;
    scheduledTime?: string;
    requirements?: Array<{ itemName: string; quantity?: string }>;
  }) {
    const res = await firstValueFrom(this.http.post<Activity>(`${this.base}/activities`, payload));
    this.tenant.invalidate('activities');
    return res;
  }

  async deleteActivity(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/activities/${id}`));
    this.tenant.invalidate('activities');
    return res;
  }

  async addActivityRequirement(activityId: string, itemName: string) {
    const res = await firstValueFrom(
      this.http.post(`${this.base}/activities/${activityId}/requirements`, { itemName }),
    );
    this.tenant.invalidate('activities');
    return res;
  }

  async updateActivityRequirement(reqId: string, action: RequirementAction) {
    const res = await firstValueFrom(
      this.http.patch(`${this.base}/activities/requirements/${reqId}`, { action }),
    );
    this.tenant.invalidate('activities');
    return res;
  }

  async deleteActivityRequirement(reqId: string) {
    const res = await firstValueFrom(
      this.http.delete(`${this.base}/activities/requirements/${reqId}`),
    );
    this.tenant.invalidate('activities');
    return res;
  }

  // Gastos
  getExpenses() {
    return this.tenant.fetch('expenses', () =>
      firstValueFrom(this.http.get<ExpensesResponse>(`${this.base}/expenses`)),
    );
  }

  async createExpense(payload: {
    description: string;
    amount: number;
    paidByMemberId?: string | null;
    paidByFamilyId?: string | null;
    shoppingItemId?: string | null;
    notes?: string;
  }) {
    const res = await firstValueFrom(this.http.post(`${this.base}/expenses`, payload));
    this.tenant.invalidate('expenses');
    this.tenant.invalidate('shopping');
    return res;
  }

  async updateExpense(
    id: string,
    payload: { description?: string; amount?: number; notes?: string },
  ) {
    const res = await firstValueFrom(this.http.patch(`${this.base}/expenses/${id}`, payload));
    this.tenant.invalidate('expenses');
    this.tenant.invalidate('shopping');
    return res;
  }

  async deleteExpense(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/expenses/${id}`));
    this.tenant.invalidate('expenses');
    this.tenant.invalidate('shopping');
    return res;
  }

  // Amigo secreto
  getSecretSanta() {
    return this.tenant.fetch('santa', () =>
      firstValueFrom(this.http.get<SecretSantaResponse>(`${this.base}/secret-santa`)),
    );
  }

  async setSecretSantaParticipation(memberId: string, optIn: boolean) {
    const res = await firstValueFrom(
      this.http.patch(`${this.base}/secret-santa/participants/${memberId}`, { optIn }),
    );
    this.tenant.invalidate('santa');
    return res;
  }

  async revealSecretSanta() {
    const res = await firstValueFrom(this.http.post(`${this.base}/secret-santa/reveal`, {}));
    this.tenant.invalidate('santa');
    return res;
  }

  /** Para quien no usa celular: ver a quién le toca a alguien de mi casa. */
  async revealSecretSantaFor(memberId: string) {
    const res = await firstValueFrom(
      this.http.post<RelativeReveal>(`${this.base}/secret-santa/reveal/${memberId}`, {}),
    );
    this.tenant.invalidate('santa');
    return res;
  }

  async runSecretSantaDraw() {
    const res = await firstValueFrom(
      this.http.post<{ drawn: boolean; note: string }>(`${this.base}/secret-santa/draw`, {}),
    );
    this.tenant.invalidate('santa');
    return res;
  }

  async resetSecretSantaDraw() {
    const res = await firstValueFrom(this.http.delete(`${this.base}/secret-santa/draw`));
    this.tenant.invalidate('santa');
    return res;
  }

  // Listas de regalos
  getWishlist(memberId: string) {
    return firstValueFrom(this.http.get<WishlistResponse>(`${this.base}/wishlist/${memberId}`));
  }

  async addWish(payload: {
    memberId: string;
    title?: string;
    url?: string;
    price?: string;
    notes?: string;
    photo?: string;
  }) {
    const res = await firstValueFrom(this.http.post<Wish>(`${this.base}/wishlist`, payload));
    this.tenant.invalidate('santa');
    return res;
  }

  /** Pega uno o varios enlaces (o un regalo por renglón). */
  async importWishes(memberId: string, text: string) {
    const res = await firstValueFrom(
      this.http.post<{ added: Wish[] }>(`${this.base}/wishlist/import`, { memberId, text }),
    );
    this.tenant.invalidate('santa');
    return res;
  }

  async updateWish(
    id: string,
    payload: { title?: string; url?: string; price?: string; notes?: string; photo?: string },
  ) {
    const res = await firstValueFrom(this.http.patch<Wish>(`${this.base}/wishlist/${id}`, payload));
    this.tenant.invalidate('santa');
    return res;
  }

  async deleteWish(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/wishlist/${id}`));
    this.tenant.invalidate('santa');
    return res;
  }

  // Música
  getPlaylist() {
    return this.tenant.fetch('playlist', () =>
      firstValueFrom(this.http.get<PlaylistResponse>(`${this.base}/playlist`)),
    );
  }

  async addTrack(track: SearchTrackResult) {
    const res = await firstValueFrom(
      this.http.post<PlaylistTrack & { alreadyExists?: boolean }>(
        `${this.base}/playlist/tracks`,
        track,
      ),
    );
    this.tenant.invalidate('playlist');
    return res;
  }

  async toggleTrackVote(id: string) {
    const res = await firstValueFrom(
      this.http.post<{ voted: boolean; votesCount: number }>(
        `${this.base}/playlist/tracks/${id}/vote`,
        {},
      ),
    );
    this.tenant.invalidate('playlist');
    return res;
  }

  async deleteTrack(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/playlist/tracks/${id}`));
    this.tenant.invalidate('playlist');
    return res;
  }

  async setPlaylistLink(url: string) {
    const res = await firstValueFrom(
      this.http.patch<{ playlistUrl: string | null }>(`${this.base}/playlist/link`, { url }),
    );
    this.tenant.invalidate('playlist');
    return res;
  }

  // Álbum de fotos y videos
  getPhotos() {
    return this.tenant.fetch('photos', () =>
      firstValueFrom(this.http.get<Photo[]>(`${this.base}/photos`)),
    );
  }

  async uploadPhoto(payload: {
    image: string;
    thumb: string;
    caption?: string;
    width: number;
    height: number;
  }) {
    const res = await firstValueFrom(
      this.http.post<{ id: string; imagePath: string; thumbPath: string }>(
        `${this.base}/photos`,
        payload,
      ),
    );
    this.tenant.invalidate('photos');
    return res;
  }

  /** Sube un video binario con reporte de progreso en tiempo real (0..1). */
  async uploadVideo(
    videoBlob: Blob,
    meta: {
      mimeType: string;
      thumb: string;
      caption?: string;
      width: number;
      height: number;
      durationMs: number;
    },
    onProgress?: (ratio: number) => void,
  ): Promise<{ id: string; mediaType: 'video'; durationMs: number; imagePath: string; thumbPath: string }> {
    const metaBytes = new TextEncoder().encode(JSON.stringify(meta));
    const header = new Uint8Array(4);
    new DataView(header.buffer).setUint32(0, metaBytes.byteLength, false);
    const body = new Blob([header, metaBytes, videoBlob], { type: 'application/octet-stream' });

    const req = new HttpRequest('POST', `${this.base}/photos/video`, body, {
      reportProgress: true,
    });

    let responseBody:
      | { id: string; mediaType: 'video'; durationMs: number; imagePath: string; thumbPath: string }
      | undefined;

    await new Promise<void>((resolve, reject) => {
      this.http.request(req).subscribe({
        next: (event) => {
          if (event.type === HttpEventType.UploadProgress && event.total) {
            onProgress?.(Math.min(0.98, event.loaded / event.total));
          } else if (event.type === HttpEventType.Response) {
            onProgress?.(1);
            responseBody = event.body as typeof responseBody;
            resolve();
          }
        },
        error: reject,
      });
    });

    if (!responseBody) throw new Error('No se recibió respuesta del servidor');
    this.tenant.invalidate('photos');
    return responseBody;
  }

  async deletePhoto(id: string) {
    const res = await firstValueFrom(this.http.delete(`${this.base}/photos/${id}`));
    this.tenant.invalidate('photos');
    return res;
  }
}
