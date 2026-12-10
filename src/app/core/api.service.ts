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
  ItineraryItem,
  PlaylistResponse,
  SearchTrackResult,
  SecretSantaResponse,
  ShoppingItem,
} from './models';

@Injectable({ providedIn: 'root' })
export class ApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  // Auth & Public Families
  getPublicFamilies() {
    return firstValueFrom(
      this.http.get<{
        pinMode: 'FAMILY' | 'GLOBAL';
        hasGlobalPin: boolean;
        families: FamilyGroup[];
      }>(`${this.base}/auth/families`),
    );
  }

  // Event & Summary
  getEvent() {
    return firstValueFrom(this.http.get<EventConfig>(`${this.base}/event`));
  }

  updateEvent(payload: Partial<EventConfig> & { itinerary?: ItineraryItem[] }) {
    return firstValueFrom(this.http.patch<EventConfig>(`${this.base}/event`, payload));
  }

  getSummary() {
    return firstValueFrom(this.http.get<EventSummary>(`${this.base}/event/summary`));
  }

  // Families & Alias Generator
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
    members?: Array<{ fullName: string; isAdult: boolean; isAdmin?: boolean }>;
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

  addMember(familyId: string, payload: { fullName: string; isAdult: boolean; isAdmin?: boolean }) {
    return firstValueFrom(this.http.post(`${this.base}/families/${familyId}/members`, payload));
  }

  updateMember(
    memberId: string,
    payload: {
      fullName?: string;
      isAdult?: boolean;
      isAdmin?: boolean;
      rsvpStatus?: 'PENDING' | 'CONFIRMED' | 'DECLINED';
    },
  ) {
    return firstValueFrom(this.http.patch(`${this.base}/families/members/${memberId}`, payload));
  }

  deleteMember(memberId: string) {
    return firstValueFrom(this.http.delete(`${this.base}/families/members/${memberId}`));
  }

  // Announcements
  getAnnouncements() {
    return firstValueFrom(this.http.get<Announcement[]>(`${this.base}/announcements`));
  }

  createAnnouncement(payload: { title: string; body: string; emoji?: string; pinned?: boolean }) {
    return firstValueFrom(this.http.post<Announcement>(`${this.base}/announcements`, payload));
  }

  deleteAnnouncement(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/announcements/${id}`));
  }

  // Shopping
  getShopping() {
    return firstValueFrom(this.http.get<ShoppingItem[]>(`${this.base}/shopping`));
  }

  createShoppingItem(payload: {
    title: string;
    category: string;
    quantity?: string;
    notes?: string;
    estimatedCost?: number | null;
    claimAs?: 'NONE' | 'SELF' | 'FAMILY';
  }) {
    return firstValueFrom(this.http.post<ShoppingItem>(`${this.base}/shopping`, payload));
  }

  updateShoppingItem(
    id: string,
    payload: {
      title?: string;
      category?: string;
      quantity?: string;
      notes?: string;
      action?: 'CLAIM_SELF' | 'CLAIM_FAMILY' | 'UNCLAIM' | 'MARK_PURCHASED';
    },
  ) {
    return firstValueFrom(this.http.patch<ShoppingItem>(`${this.base}/shopping/${id}`, payload));
  }

  deleteShoppingItem(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/shopping/${id}`));
  }

  // Activities
  getActivities() {
    return firstValueFrom(this.http.get<Activity[]>(`${this.base}/activities`));
  }

  createActivity(payload: {
    title: string;
    description?: string;
    scheduledTime?: string;
    emoji?: string;
    requirements?: Array<{ itemName: string; quantity?: string }>;
  }) {
    return firstValueFrom(this.http.post<Activity>(`${this.base}/activities`, payload));
  }

  deleteActivity(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/activities/${id}`));
  }

  toggleActivityVote(id: string) {
    return firstValueFrom(this.http.post<{ voted: boolean }>(`${this.base}/activities/${id}/vote`, {}));
  }

  addActivityRequirement(activityId: string, payload: { itemName: string; quantity?: string }) {
    return firstValueFrom(
      this.http.post(`${this.base}/activities/${activityId}/requirements`, payload),
    );
  }

  updateActivityRequirement(
    reqId: string,
    payload: { action?: 'CLAIM_SELF' | 'CLAIM_FAMILY' | 'UNCLAIM' | 'MARK_READY' },
  ) {
    return firstValueFrom(
      this.http.patch(`${this.base}/activities/requirements/${reqId}`, payload),
    );
  }

  deleteActivityRequirement(reqId: string) {
    return firstValueFrom(this.http.delete(`${this.base}/activities/requirements/${reqId}`));
  }

  // Expenses
  getExpenses() {
    return firstValueFrom(this.http.get<ExpensesResponse>(`${this.base}/expenses`));
  }

  createExpense(payload: {
    description: string;
    amount: number;
    paidByMemberId?: string;
    paidByFamilyId?: string;
    shoppingItemId?: string | null;
    notes?: string;
  }) {
    return firstValueFrom(this.http.post(`${this.base}/expenses`, payload));
  }

  deleteExpense(id: string) {
    return firstValueFrom(this.http.delete(`${this.base}/expenses/${id}`));
  }

  // Secret Santa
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

  // Playlist & Spotify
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

  addTrack(payload: {
    title: string;
    artist: string;
    albumArtUrl?: string;
    spotifyUri?: string;
    spotifyTrackId?: string;
    previewUrl?: string;
    externalUrl?: string;
  }) {
    return firstValueFrom(this.http.post(`${this.base}/playlist/tracks`, payload));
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

  linkSpotifyPlaylistUrl(playlistUrl: string, playlistName?: string) {
    return firstValueFrom(
      this.http.patch(`${this.base}/playlist/spotify/playlist-url`, { playlistUrl, playlistName }),
    );
  }
}
