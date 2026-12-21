export type RsvpStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED';
export type PinMode = 'FAMILY' | 'GLOBAL';

export interface ItineraryItem {
  id: string;
  time: string;
  title: string;
  description?: string;
}

/** Lo que se ve de una celebración antes de iniciar sesión. */
export interface EventSummary {
  title: string;
  subtitle: string;
  eventDate: string;
}

export interface EventConfig extends EventSummary {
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
  heroPhotoId: string | null;
  heroPhotoPath: string | null;
  inviteCode: string | null;
}

export interface Member {
  id: string;
  eventId?: string;
  familyGroupId?: string;
  fullName: string;
  isAdult: boolean;
  isAdmin: boolean;
  rsvpStatus: RsvpStatus;
  onboardingSeen?: boolean;
  secretSantaOptIn?: boolean;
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
  expenseId: string | null;
  actualCost: number | null;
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
  shoppingItemId: string | null;
  notes: string;
  createdAt: string;
}

export interface UnpricedPurchase {
  id: string;
  title: string;
  quantity: string;
  claimedByMemberId: string | null;
  claimedByFamilyId: string | null;
  claimedByMemberName: string | null;
  claimedByFamilyAlias: string | null;
  claimedByFamilyEmoji: string | null;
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
  unpricedItems?: UnpricedPurchase[];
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

/** Un regalo que alguien quisiera: con texto, con enlace de tienda o con foto. */
export interface Wish {
  id: string;
  memberId: string;
  title: string;
  url: string;
  price: string;
  notes: string;
  /** Dirección completa o ruta del API; null si no tiene imagen. */
  imagePath: string | null;
}

export interface WishlistResponse {
  memberId: string;
  fullName: string;
  canEdit: boolean;
  items: Wish[];
}

export interface SecretSantaPerson {
  id: string;
  fullName: string;
  familyGroupId: string;
  familyName: string;
  familyAlias: string;
  familyEmoji: string;
  familyColor: string;
  wishCount: number;
  /** Es de mi misma casa. */
  sameHome: boolean;
  /** Ya abrió su regalo (no se sabe qué le salió). */
  opened: boolean;
  /** Puedo confirmarlo, sacarlo o ayudarle con su lista. */
  canManage: boolean;
}

/** A quién le toca regalar a alguien de mi casa. */
export interface RelativeReveal {
  receiver: Pick<
    SecretSantaPerson,
    'id' | 'fullName' | 'familyAlias' | 'familyEmoji' | 'familyColor'
  >;
  receiverWishlist: Wish[];
}

export interface SecretSantaResponse {
  title: string;
  eventDate: string;
  budget: number;
  locked: boolean;
  myOptIn: boolean;
  myWishlist: Wish[];
  participants: SecretSantaPerson[];
  others: SecretSantaPerson[];
  myAssignment: {
    revealed: boolean;
    receiver: SecretSantaPerson;
    receiverWishlist: Wish[];
  } | null;
}

export interface SearchTrackResult {
  title: string;
  artist: string;
  albumArtUrl: string;
  previewUrl: string;
  externalUrl: string;
}

export interface PlaylistTrack extends SearchTrackResult {
  id: string;
  addedByMemberId: string | null;
  addedByName: string | null;
  addedByFamilyAlias: string;
  votesCount: number;
  hasVoted: boolean;
}

export interface PlaylistResponse {
  playlistUrl: string | null;
  tracks: PlaylistTrack[];
}

export interface Photo {
  id: string;
  caption: string;
  mediaType?: 'photo' | 'video';
  durationMs?: number;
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
