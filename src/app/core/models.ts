export interface ItineraryItem {
  id: string;
  time: string;
  title: string;
  description?: string;
  emoji?: string;
}

export interface EventConfig {
  id: string;
  title: string;
  subtitle: string;
  eventDate: string;
  locationName: string;
  locationAddress: string;
  mapsUrl: string;
  wazeUrl: string;
  itinerary: ItineraryItem[];
  pinMode: 'FAMILY' | 'GLOBAL';
  sharedPin?: string | null;
  giftBudget: number;
  secretSantaLocked: boolean;
  spotifyConfigured: boolean;
  spotifyConnected: boolean;
  spotifyPlaylistId?: string | null;
  spotifyPlaylistUrl?: string | null;
  spotifyPlaylistName?: string | null;
}

export interface Member {
  id: string;
  familyGroupId?: string;
  fullName: string;
  isAdult: boolean;
  isAdmin: boolean;
  rsvpStatus: 'PENDING' | 'CONFIRMED' | 'DECLINED';
  onboardingSeen?: boolean;
  secretSantaOptIn?: boolean;
  wishlist?: string[];
}

export interface FamilyGroup {
  id: string;
  name: string;
  alias: string;
  avatarEmoji: string;
  accentColor: string;
  hasPin?: boolean;
  pin?: string | null;
  members: Member[];
}

export interface AliasSuggestion {
  alias: string;
  emoji: string;
  accentColor: string;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  emoji: string;
  pinned: boolean;
  authorMemberId?: string | null;
  authorName?: string;
  authorFamilyAlias?: string;
  createdAt: string;
}

export interface EventSummary {
  familiesCount: number;
  rsvp: {
    totalMembers: number;
    confirmedTotal: number;
    confirmedAdults: number;
    confirmedKids: number;
    pending: number;
  };
  shopping: {
    total: number;
    pending: number;
    claimed: number;
    purchased: number;
  };
  activities: {
    total: number;
    requirementsTotal: number;
    requirementsReady: number;
  };
  expenses: {
    count: number;
    totalSpent: number;
    sharePerAdult: number;
  };
  secretSanta: {
    participantsCount: number;
  };
  playlist: {
    tracksCount: number;
  };
  announcements: Announcement[];
}

export interface ShoppingItem {
  id: string;
  title: string;
  category: 'CENA' | 'BEBIDAS' | 'POSTRES' | 'DESECHABLES' | 'DECORACION' | 'OTROS';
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
  emoji: string;
  createdByMemberId: string | null;
  createdByName: string;
  votesCount: number;
  hasVoted: boolean;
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
  paidByFamilyEmoji: string | null;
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

export interface SecretSantaResponse {
  budget: number;
  locked: boolean;
  myOptIn: boolean;
  myWishlist: string[];
  participants: Array<{
    id: string;
    fullName: string;
    familyName: string;
    familyAlias: string;
    familyEmoji: string;
    wishlist: string[];
  }>;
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
  addedByFamilyEmoji: string;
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
