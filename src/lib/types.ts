export type Gender = "female" | "male" | "other" | "unspecified";
export type VendorStatus = "pending" | "approved" | "rejected";
export type Role = "customer" | "partner" | "admin" | "super_admin";
export type CategorySlug = string;

export type CategoryMode = "service" | "product";

export type Category = {
  id: string;
  name: string;
  slug: string;
  malayalam: string;
  icon: string;
  image: string;
  color: string;
  displayOrder: number;
  active: boolean;
  mode?: CategoryMode;
  freePhotoLimit?: number | null;
  proPhotoLimit?: number | null;
  freeProductLimit?: number | null;
  proProductTiers?: number[] | null;
};

export type FeatureFlags = {
  show_search_bar: boolean;
  show_offer_banner: boolean;
  show_nearby_businesses: boolean;
  show_special_deals: boolean;
  show_loyalty_section: boolean;
};

export type MediaSettings = {
  freePhotoLimit: number;
  proPhotoLimit: number;
  freeProductLimit: number;
  proProductTiers: number[];
  paymentQrUrl: string;
  paymentNote: string;
};

export type AppSettings = {
  movingBannerEnabled: boolean;
  pointsPerRupees: number;
  district: string;
  features: FeatureFlags;
  media: MediaSettings;
};

export type DistrictHero = {
  district: string;
  customImage: string;
  active: boolean;
  seasonalImage: string;
  seasonalStartsAt: string;
  seasonalEndsAt: string;
  seasonalActive: boolean;
};

export type DayHours = { open: string; close: string } | null;

export type OpeningHours = {
  mon: DayHours;
  tue: DayHours;
  wed: DayHours;
  thu: DayHours;
  fri: DayHours;
  sat: DayHours;
  sun: DayHours;
};

export type SubscriptionPlan = {
  id: string;
  name: string;
  price: number;
  productLimit: number;
  validityDays: number;
  active: boolean;
};

export type Product = {
  id: string;
  name: string;
  price: number;
  unit?: string;
  offerPrice?: number;
  image?: string;
  active?: boolean;
  isSpecialOffer?: boolean;
  offerStartDate?: string;
  offerEndDate?: string;
};

export type VendorOffer = {
  id: string;
  title: string;
  detail: string;
  active?: boolean;
  startsAt?: string;
  endsAt?: string;
};

export type Vendor = {
  id: string;
  name: string;
  category: CategorySlug;
  categoryName?: string;
  description: string;
  address: string;
  area: string;
  lat: number;
  lng: number;
  phone: string;
  phone2?: string;
  whatsapp: string;
  gallery: string[];
  products: Product[];
  offers: VendorOffer[];
  status: VendorStatus;
  verified?: boolean;
  planType?: "free" | "pro";
  verifiedUntil?: string;
  shopCode?: string;
  logo?: string;
  hours?: OpeningHours | null;
  manuallyClosed?: boolean;
  planId?: string;
  photoQuota?: number;
  productQuota?: number;
  categoryMode?: CategoryMode;
  ownerName?: string;
  district?: string;
  openNow?: boolean | null;
  ratingAvg: number;
  ratingCount: number;
  createdAt: string;
  distanceKm?: number;
};

export type Review = {
  id: string;
  vendorId: string;
  customerId: string;
  customerName: string;
  stars: number;
  comment: string;
  createdAt: string;
};

export type Customer = {
  id: string;
  name: string;
  phone: string;
  email: string;
  dob: string;
  gender: Gender;
  passwordHash: string;
  interests: CategorySlug[];
  createdAt: string;
  points?: number;
  district?: string;
  address?: string;
  blocked?: boolean;
  fcmToken?: string;
  location?: {
    latitude: number;
    longitude: number;
    district: string;
    locality: string;
    municipality: string;
    source: "gps" | "manual";
    updatedAt: string;
  };
};

export type Session = {
  token: string;
  userId: string;
  role: Role;
  createdAt: string;
};

export type BannerAction = "whatsapp" | "shop";

export type Banner = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  vendorId?: string;
  href?: string;
  active: boolean;
  startsAt?: string;
  endsAt?: string;
  createdAt: string;
  actionType?: BannerAction;
  whatsappNumber?: string;
  whatsappMessage?: string;
  displayOrder?: number;
};

export type Partner = {
  id: string;
  vendorId: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  createdAt: string;
};

export type PartnerRequest = {
  id: string;
  businessName: string;
  ownerName: string;
  phone: string;
  address: string;
  category: string;
  area: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
};

export type PasswordReset = {
  id: string;
  role: "customer" | "partner";
  userId: string;
  tokenHash: string;
  expiresAt: string;
  used: boolean;
};

export type LoyaltyClaim = {
  id: string;
  customerId: string;
  vendorId: string;
  shopCode: string;
  billAmount: number;
  points: number;
  clientRequestId: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
  decidedAt?: string;
  decidedBy?: string;
  note?: string;
};

export type LoyaltyLedgerEntry = {
  id: string;
  customerId: string;
  claimId: string;
  vendorId: string;
  points: number;
  billAmount: number;
  createdAt: string;
};

export type NotificationTarget = {
  all?: boolean;
  gender?: Gender;
  ageMin?: number;
  ageMax?: number;
  category?: CategorySlug;
};

export type AppNotification = {
  id: string;
  title: string;
  body: string;
  target: NotificationTarget;
  recipientIds: string[];
  createdAt: string;
};

export type FreelancerSubcategory = {
  id: string;
  name: string;
  icon: string;
  image: string;
  displayOrder: number;
  active: boolean;
  mode?: CategoryMode;
};

export type FreelancerStatus = "pending" | "approved" | "rejected";

export type Freelancer = {
  id: string;
  partnerId?: string;
  vendorId?: string;
  fullName: string;
  subcategoryId: string;
  phone: string;
  whatsappNumber: string;
  district: string;
  locality: string;
  latitude: number;
  longitude: number;
  experienceYears: number;
  bio: string;
  profilePhotoUrl: string;
  licenseNumber?: string;
  address?: string;
  workStart?: string;
  workEnd?: string;
  workDays?: string[];
  hasFieldService?: boolean;
  serviceRadiusKm?: number;
  workPhotos?: string[];
  photoQuota?: number;
  manageToken?: string;
  isVerified: boolean;
  planType?: "free" | "pro";
  verifiedUntil?: string;
  rating: number;
  reviewCount: number;
  isAvailable: boolean;
  status: FreelancerStatus;
  createdAt: string;
};

export type FreelancerReview = {
  id: string;
  freelancerId: string;
  customerId: string;
  customerName: string;
  stars: number;
  comment: string;
  createdAt: string;
};

export type PhotoUpgradeStatus = "pending_approval" | "approved" | "rejected";

export type PhotoUpgradeRequest = {
  id: string;
  targetType: "freelancer" | "vendor";
  targetId: string;
  targetName: string;
  screenshotUrl: string;
  status: PhotoUpgradeStatus;
  createdAt: string;
  decidedAt?: string;
  kind?: "photos" | "products";
  requestedQuota?: number;
};

export type TargetedNotification = {
  id: string;
  title: string;
  details: string;
  imageUrl: string;
  actionType: "whatsapp" | "shop" | "both";
  whatsappNumber: string;
  whatsappMessage: string;
  linkedShopId: string;
  validUntil: string;
  targetFiltersJson: string;
  recipientUserIds: string[];
  createdAt: string;
  showLaunchPopup?: boolean;
};

export type UserNotification = {
  id: string;
  userId: string;
  notificationId: string;
  isRead: boolean;
  createdAt: string;
  dismissedAt?: string;
};

export type Database = {
  customers: Customer[];
  vendors: Vendor[];
  reviews: Review[];
  sessions: Session[];
  banners: Banner[];
  notifications: AppNotification[];
  targetedNotifications: TargetedNotification[];
  userNotifications: UserNotification[];
  categories: Category[];
  freelancerSubcategories: FreelancerSubcategory[];
  freelancers: Freelancer[];
  freelancerReviews: FreelancerReview[];
  photoUpgrades: PhotoUpgradeRequest[];
  settings: AppSettings;
  plans: SubscriptionPlan[];
  partners: Partner[];
  partnerRequests: PartnerRequest[];
  passwordResets: PasswordReset[];
  loyaltyClaims: LoyaltyClaim[];
  loyaltyLedger: LoyaltyLedgerEntry[];
  districtHeroes: DistrictHero[];
  admin: { id: string; email: string; name: string; passwordHash: string };
};
