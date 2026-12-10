import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Activity,
  AliasSuggestion,
  Announcement,
  EventConfig,
  ExpensesResponse,
  FamilyGroup,
  LoginFamily,
  Photo,
  PinMode,
  PlaylistResponse,
  PublicEvent,
  RequirementAction,
  RsvpStatus,
  SearchTrackResult,
  SecretSantaResponse,
  ShoppingAction,
  ShoppingCategory,
  ShoppingItem,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  // Acceso
  getLoginFamilies() {
    return firstValueFrom(
      this.http.get<{ pinMode: PinMode; hasGlobalPin: boolean; families: LoginFamily[] }>(
        `${this.base}/auth/families`,
      ),
    );
  }

  // Evento
  getPublicEvent() {
    return firstValueFrom(this.http.get<PublicEvent>(`${this.base}/event/public`));
  }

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
    return firstValueFrom(this.http.post(`${this.base}/families/${familyId}/members`, payload));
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

  // Compras
  getShopping() {
    return firstValueFrom(this.http.get<ShoppingItem[]>(`${this.base}/shopping`));
  }

  createShoppingItem(payload: {
    title: string;
    category: ShoppingCategory;
    quantity?: string;
    notes?: string;
    claimAs?: 'NONE' | 'SELF' | 'FAMILY';
  }) {
    return firstValueFrom(this.http.post<ShoppingItem>(`${this.base}/shopping`, payload));
  }

  updateShoppingItem(id: string, action: ShoppingAction) {
    return firstValueFrom(
      this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, { action }),
    );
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
    shoppingItemId?: string | null;
    notes?: string;
  }) {
    return firstValueFrom(this.http.post(`${this.base}/expenses`, payload));
  }

  deleteExpense(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/expenses/${id}`));
  }

  // Amigo secreto
  getSecretSanta() {
    return firstValueFrom(this.http.get<SecretSantaResponse>(`${this.base}/secret-santa`));
  }

  updateSecretSantaMe(payload: { optIn?: boolean; wishlist?: string[] }) {
    return firstValueFrom(this.http.patch(`${this.base}/secret-santa/me`, payload));
  }

  revealSecretSanta() {
    return firstValueFrom(this.http.post(`${this.base}/secret-santa/reveal`, {}));
  }

  runSecretSantaDraw() {
    return firstValueFrom(
      this.http.post<{ drawn: boolean; note: string }>(`${this.base}/secret-santa/draw`, {}),
    );
  }

  resetSecretSantaDraw() {
    return firstValueFrom(this.http.delete(`${this.base}/secret-santa/draw`));
  }

  // Música
  getPlaylist() {
    return firstValueFrom(this.http.get<PlaylistResponse>(`${this.base}/playlist`));
  }

  searchTracks(query: string) {
    return firstValueFrom(
      this.http.get<{ results: SearchTrackResult[] }>(
        `${this.base}/playlist/search?q=${encodeURIComponent(query)}`,
      ),
    );
  }

  addTrack(track: Omit<SearchTrackResult, 'source'>) {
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

  getSpotifyAuthUrl() {
    return firstValueFrom(this.http.get<{ url: string }>(`${this.base}/playlist/spotify/auth-url`));
  }

  syncSpotifyTracks() {
    return firstValueFrom(
      this.http.post<{ syncedCount: number; totalPending: number }>(
        `${this.base}/playlist/spotify/sync`,
        {},
      ),
    );
  }

  linkSpotifyPlaylistUrl(playlistUrl: string) {
    return firstValueFrom(
      this.http.patch(`${this.base}/playlist/spotify/playlist-url`, { playlistUrl }),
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
