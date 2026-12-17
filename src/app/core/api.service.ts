import { HttpClient } from '@angular/common/http';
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

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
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
  getEvent() {
    return firstValueFrom(this.http.get<EventConfig>(`${this.base}/event`));
  }

  updateEvent(payload: Partial<EventConfig>) {
    return firstValueFrom(this.http.patch<EventConfig>(`${this.base}/event`, payload));
  }

  regenerateInviteCode() {
    return firstValueFrom(
      this.http.post<{ inviteCode: string }>(`${this.base}/event/invite-code`, {}),
    );
  }

  deleteEvent() {
    return firstValueFrom(this.http.delete(`${this.base}/event`));
  }

  // Familias
  getFamilies() {
    return firstValueFrom(this.http.get<FamilyGroup[]>(`${this.base}/families`));
  }

  getAliasSuggestions(count = 6) {
    return firstValueFrom(
      this.http.get<{ suggestions: AliasSuggestion[] }>(
        `${this.base}/families/alias-suggestions?count=${count}`,
      ),
    );
  }

  createFamily(payload: {
    name: string;
    alias?: string;
    avatarEmoji?: string;
    accentColor?: string;
    pin?: string | null;
    members?: Array<{ fullName: string; isAdult: boolean }>;
  }) {
    return firstValueFrom(this.http.post<FamilyGroup>(`${this.base}/families`, payload));
  }

  updateFamily(
    id: string,
    payload: {
      name?: string;
      alias?: string;
      avatarEmoji?: string;
      accentColor?: string;
      pin?: string | null;
    },
  ) {
    return firstValueFrom(this.http.patch<FamilyGroup>(`${this.base}/families/${id}`, payload));
  }

  deleteFamily(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/families/${id}`));
  }

  addMember(familyId: string, payload: { fullName: string; isAdult: boolean }) {
    return firstValueFrom(
      this.http.post<{ id: string }>(`${this.base}/families/${familyId}/members`, payload),
    );
  }

  updateMember(
    memberId: string,
    payload: { fullName?: string; isAdult?: boolean; isAdmin?: boolean; rsvpStatus?: RsvpStatus },
  ) {
    return firstValueFrom(this.http.patch(`${this.base}/families/members/${memberId}`, payload));
  }

  deleteMember(memberId: string) {
    return firstValueFrom(this.http.delete(`${this.base}/families/members/${memberId}`));
  }

  // Avisos
  getAnnouncements() {
    return firstValueFrom(this.http.get<Announcement[]>(`${this.base}/announcements`));
  }

  createAnnouncement(payload: { title: string; body: string; pinned?: boolean }) {
    return firstValueFrom(this.http.post<Announcement>(`${this.base}/announcements`, payload));
  }

  deleteAnnouncement(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/announcements/${id}`));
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
    return firstValueFrom(this.http.get<ShoppingItem[]>(`${this.base}/shopping`));
  }

  /** Agrega una o varias cosas de golpe. */
  addShoppingItems(items: Array<{ title: string; quantity: string; category: ShoppingCategory }>) {
    return firstValueFrom(this.http.post<{ added: number }>(`${this.base}/shopping/bulk`, { items }));
  }

  updateShoppingItem(id: string, action: ShoppingAction) {
    return firstValueFrom(
      this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, { action }),
    );
  }

  setShoppingStatus(id: string, status: ShoppingItem['status']) {
    return firstValueFrom(this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, { status }));
  }

  updateShoppingDetails(id: string, details: { quantity: string; notes: string }) {
    return firstValueFrom(this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, details));
  }

  deleteShoppingItem(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/shopping/${id}`));
  }

  // Juegos
  getActivities() {
    return firstValueFrom(this.http.get<Activity[]>(`${this.base}/activities`));
  }

  createActivity(payload: {
    title: string;
    description?: string;
    scheduledTime?: string;
    requirements?: Array<{ itemName: string; quantity?: string }>;
  }) {
    return firstValueFrom(this.http.post<Activity>(`${this.base}/activities`, payload));
  }

  deleteActivity(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/activities/${id}`));
  }

  addActivityRequirement(activityId: string, itemName: string) {
    return firstValueFrom(
      this.http.post(`${this.base}/activities/${activityId}/requirements`, { itemName }),
    );
  }

  updateActivityRequirement(reqId: string, action: RequirementAction) {
    return firstValueFrom(
      this.http.patch(`${this.base}/activities/requirements/${reqId}`, { action }),
    );
  }

  deleteActivityRequirement(reqId: string) {
    return firstValueFrom(this.http.delete(`${this.base}/activities/requirements/${reqId}`));
  }

  // Gastos
  getExpenses() {
    return firstValueFrom(this.http.get<ExpensesResponse>(`${this.base}/expenses`));
  }

  createExpense(payload: {
    description: string;
    amount: number;
    paidByMemberId?: string | null;
    paidByFamilyId?: string | null;
    shoppingItemId?: string | null;
    notes?: string;
  }) {
    return firstValueFrom(this.http.post(`${this.base}/expenses`, payload));
  }

  updateExpense(
    id: string,
    payload: { description?: string; amount?: number; notes?: string },
  ) {
    return firstValueFrom(this.http.patch(`${this.base}/expenses/${id}`, payload));
  }

  deleteExpense(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/expenses/${id}`));
  }

  // Amigo secreto
  getSecretSanta() {
    return firstValueFrom(this.http.get<SecretSantaResponse>(`${this.base}/secret-santa`));
  }

  setSecretSantaParticipation(memberId: string, optIn: boolean) {
    return firstValueFrom(
      this.http.patch(`${this.base}/secret-santa/participants/${memberId}`, { optIn }),
    );
  }

  revealSecretSanta() {
    return firstValueFrom(this.http.post(`${this.base}/secret-santa/reveal`, {}));
  }

  /** Para quien no usa celular: ver a quién le toca a alguien de mi casa. */
  revealSecretSantaFor(memberId: string) {
    return firstValueFrom(
      this.http.post<RelativeReveal>(`${this.base}/secret-santa/reveal/${memberId}`, {}),
    );
  }

  runSecretSantaDraw() {
    return firstValueFrom(
      this.http.post<{ drawn: boolean; note: string }>(`${this.base}/secret-santa/draw`, {}),
    );
  }

  resetSecretSantaDraw() {
    return firstValueFrom(this.http.delete(`${this.base}/secret-santa/draw`));
  }

  // Listas de regalos
  getWishlist(memberId: string) {
    return firstValueFrom(this.http.get<WishlistResponse>(`${this.base}/wishlist/${memberId}`));
  }

  addWish(payload: {
    memberId: string;
    title?: string;
    url?: string;
    price?: string;
    notes?: string;
    photo?: string;
  }) {
    return firstValueFrom(this.http.post<Wish>(`${this.base}/wishlist`, payload));
  }

  /** Pega uno o varios enlaces (o un regalo por renglón). */
  importWishes(memberId: string, text: string) {
    return firstValueFrom(
      this.http.post<{ added: Wish[] }>(`${this.base}/wishlist/import`, { memberId, text }),
    );
  }

  updateWish(
    id: string,
    payload: { title?: string; url?: string; price?: string; notes?: string; photo?: string },
  ) {
    return firstValueFrom(this.http.patch<Wish>(`${this.base}/wishlist/${id}`, payload));
  }

  deleteWish(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/wishlist/${id}`));
  }

  // Música
  getPlaylist() {
    return firstValueFrom(this.http.get<PlaylistResponse>(`${this.base}/playlist`));
  }

  addTrack(track: SearchTrackResult) {
    return firstValueFrom(this.http.post(`${this.base}/playlist/tracks`, track));
  }

  toggleTrackVote(id: string) {
    return firstValueFrom(
      this.http.post<{ voted: boolean }>(`${this.base}/playlist/tracks/${id}/vote`, {}),
    );
  }

  deleteTrack(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/playlist/tracks/${id}`));
  }

  setPlaylistLink(url: string) {
    return firstValueFrom(
      this.http.patch<{ playlistUrl: string | null }>(`${this.base}/playlist/link`, { url }),
    );
  }

  // Álbum de fotos
  getPhotos() {
    return firstValueFrom(this.http.get<Photo[]>(`${this.base}/photos`));
  }

  uploadPhoto(payload: { image: string; thumb: string; width: number; height: number }) {
    return firstValueFrom(this.http.post<{ id: string }>(`${this.base}/photos`, payload));
  }

  deletePhoto(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/photos/${id}`));
  }
}
