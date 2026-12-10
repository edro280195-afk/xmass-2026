export type RsvpStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED';
export type PinMode = 'FAMILY' | 'GLOBAL';

export interface ItineraryItem {
  id: string;
  time: string;
  title: string;
  description?: string;
}

export interface PublicEvent {
  title: string;
  subtitle: string;
  eventDate: string;
}

export interface EventConfig extends PublicEvent {
  id: string;
  locationName: string;
  locationAddress: string;
  mapsUrl: string;
  wazeUrl: string;
  itinerary: ItineraryItem[];
  pinMode: PinMode;
  sharedPin?: string | null;
  giftBudget: number;
  secretSantaLocked: boolean;
  spotifyConfigured: boolean;
  spotifyConnected: boolean;
  spotifyPlaylistId?: string | null;
  spotifyPlaylistUrl?: string | null;
  spotifyPlaylistName?: string | null;
  heroPhotoId: string | null;
  heroPhotoPath: string | null;
  inviteCode: string | null;
}

export interface Member {
  id: string;
  familyGroupId?: string;
  fullName: string;
  isAdult: boolean;
  isAdmin: boolean;
  rsvpStatus: RsvpStatus;
  onboardingSeen?: boolean;
  secretSantaOptIn?: boolean;
  wishlist?: string[];
}

export interface FamilyProfile {
  id: string;
  name: string;
  alias: string;
  avatarEmoji: string;
  accentColor: string;
}

export interface FamilyGroup extends FamilyProfile {
  hasPin?: boolean;
  pin?: string | null;
  members: Member[];
}

/** Lo mínimo que se muestra antes de iniciar sesión. */
export interface LoginFamily extends FamilyProfile {
  hasPin: boolean;
  members: Array<{ id: string; fullName: string; isAdult: boolean }>;
}

export interface AliasSuggestion {
  alias: string;
  emoji: string;
  emblem?: string;
  accentColor: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  pinned: boolean;
  authorMemberId?: string | null;
  authorName?: string;
  authorFamilyAlias?: string;
  createdAt: string;
}

export type ShoppingCategory =
  | 'CENA'
  | 'BEBIDAS'
  | 'POSTRES'
  | 'DESECHABLES'
  | 'DECORACION'
  | 'OTROS';

export type ShoppingAction = 'CLAIM_SELF' | 'CLAIM_FAMILY' | 'UNCLAIM' | 'MARK_PURCHASED';

export interface ShoppingItem {
  id: string;
  title: string;
  category: ShoppingCategory;
  quantity: string;
  notes: string;
  status: 'PENDING' | 'CLAIMED' | 'PURCHASED';
  estimatedCost: number | null;
  claimedByMemberId: string | null;
  claimedByFamilyId: string | null;
  claimedByMemberName: string | null;
  claimedByFamilyName: string | null;
  claimedByFamilyAlias: string | null;
  claimedByFamilyEmoji: string | null;
  createdByMemberId: string | null;
  createdByName: string | null;
}

export type RequirementAction = 'CLAIM_SELF' | 'CLAIM_FAMILY' | 'UNCLAIM' | 'MARK_READY';

export interface ActivityRequirement {
  id: string;
  activityId: string;
  itemName: string;
  quantity: string;
  status: 'PENDING' | 'CLAIMED' | 'READY';
  assignedMemberId: string | null;
  assignedFamilyId: string | null;
  assignedMemberName: string | null;
  assignedFamilyName: string | null;
  assignedFamilyAlias: string | null;
}

export interface Activity {
  id: string;
  title: string;
  description: string;
  scheduledTime: string;
  createdByMemberId: string | null;
  createdByName: string;
  requirements: ActivityRequirement[];
}

export interface ExpenseItem {
  id: string;
  description: string;
  amount: number;
  paidByMemberId: string | null;
  paidByFamilyId: string | null;
  paidByMemberName: string | null;
  paidByFamilyName: string | null;
  paidByFamilyAlias: string | null;
  notes: string;
  createdAt: string;
}

export interface FamilyBalance {
  familyId: string;
  familyName: string;
  alias: string;
  avatarEmoji: string;
  accentColor: string;
  adultsCount: number;
  expectedShare: number;
  totalPaid: number;
  balance: number;
}

export interface Settlement {
  fromFamilyId: string;
  fromFamilyName: string;
  fromFamilyAlias: string;
  toFamilyId: string;
  toFamilyName: string;
  toFamilyAlias: string;
  amount: number;
}

export interface ExpensesResponse {
  expenses: ExpenseItem[];
  summary: {
    totalSpent: number;
    confirmedAdultsCount: number;
    totalAdultsCount: number;
    usingConfirmedOnly: boolean;
    sharePerAdult: number;
    familyBalances: FamilyBalance[];
    settlements: Settlement[];
  };
}

export interface SecretSantaParticipant {
  id: string;
  fullName: string;
  familyName: string;
  familyAlias: string;
  familyEmoji: string;
  wishlist: string[];
}

export interface SecretSantaResponse {
  budget: number;
  locked: boolean;
  myOptIn: boolean;
  myWishlist: string[];
  participants: SecretSantaParticipant[];
  myAssignment: {
    revealed: boolean;
    receiverId: string;
    receiverName: string;
    receiverFamilyName: string;
    receiverFamilyAlias: string;
    receiverFamilyEmoji: string;
    receiverWishlist: string[];
  } | null;
}

export interface SearchTrackResult {
  title: string;
  artist: string;
  albumArtUrl: string;
  spotifyUri: string;
  spotifyTrackId: string;
  previewUrl: string;
  externalUrl: string;
  source: 'spotify' | 'itunes';
}

export interface PlaylistTrack {
  id: string;
  title: string;
  artist: string;
  albumArtUrl: string;
  spotifyUri: string;
  spotifyTrackId: string;
  previewUrl: string;
  externalUrl: string;
  addedByMemberId: string | null;
  addedByName: string;
  addedByFamilyAlias: string;
  syncedToSpotify: boolean;
  votesCount: number;
  hasVoted: boolean;
}

export interface PlaylistResponse {
  spotifyConfigured: boolean;
  spotifyConnected: boolean;
  playlistId: string | null;
  playlistUrl: string | null;
  playlistName: string;
  tracks: PlaylistTrack[];
}

export interface Photo {
  id: string;
  caption: string;
  width: number;
  height: number;
  createdAt: string;
  authorName: string | null;
  familyAlias: string | null;
  isCover: boolean;
  canDelete: boolean;
  imagePath: string;
  thumbPath: string;
}
