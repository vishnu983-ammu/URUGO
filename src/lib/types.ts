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
  loyaltyPoints?: number;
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
  paymentUpi?: string;
};

export type FestivalThemeId = "default" | "onam" | "vishu" | "christmas" | "eid" | "new_year";

export type AppSettings = {
  movingBannerEnabled: boolean;
  pointsPerRupees: number;
  loyaltyPointsEnabled?: boolean;
  festivalThemeEnabled?: boolean;
  activeFestivalTheme?: FestivalThemeId;
  festivalHeroes?: Partial<Record<FestivalThemeId, string>>;
  district: string;
  features: FeatureFlags;
  media: MediaSettings;
  monetization?: MonetizationSettings;
  realEstate?: RealEstateSettings;
  buySell?: BuySellSettings;
  vehicles?: VehicleChannelSettings;
  matrimony?: MatrimonySettings;
  jobs?: JobSettings;
  appName?: string;
  splashVideoEnabled?: boolean;
  splashVideoUrl?: string;
  splashVideoSeconds?: number;
  splashVideoFrequency?: "launch" | "session" | "day";
  androidBuilds?: AndroidBuilds;
};

export type AndroidBuildStatus = "ready" | "unavailable";

export type AndroidBuilds = {
  version: string;
  builtAt: string;
  status: AndroidBuildStatus;
  apkUrl: string;
  aabUrl: string;
  manual?: boolean;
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
  unitMode?: "kg" | "pack";
  offerPrice?: number;
  image?: string;
  active?: boolean;
  isSpecialOffer?: boolean;
  offerStartDate?: string;
  offerEndDate?: string;
  loyaltyPoints?: number;
};

export type VendorOffer = {
  id: string;
  title: string;
  detail: string;
  active?: boolean;
  startsAt?: string;
  endsAt?: string;
  frontScreen?: boolean;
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
  isVerifiedBadge?: boolean;
  listingPriority?: number;
  blacklisted?: boolean;
  entitlements?: Partial<Record<PaidFeatureKey, { expiresAt: string; quota?: number }>>;
  shopCode?: string;
  logo?: string;
  hours?: OpeningHours | null;
  manuallyClosed?: boolean;
  planId?: string;
  photoQuota?: number;
  productQuota?: number;
  hasDelivery?: boolean;
  maxDeliveryKm?: number;
  freeDeliveryKm?: number;
  isPaidDeliveryEnabled?: boolean;
  paidDeliveryBaseFee?: number;
  perKmCharge?: number;
  whatsappOrderEnabled?: boolean;
  inAppOrderEnabled?: boolean;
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
  emailVerified?: boolean;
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

export type PendingSignup = {
  id: string;
  name: string;
  phone: string;
  email: string;
  dob: string;
  gender: Gender;
  passwordHash: string;
  interests: string[];
  district: string;
  otpHash: string;
  otpChannel?: "supabase" | "local";
  otpExpiresAt: string;
  resendAt: string;
  attempts: number;
  createdAt: string;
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
  district?: string;
};

export type Partner = {
  id: string;
  vendorId: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  blacklisted?: boolean;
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
  entryType?: "claim" | "transfer_debit" | "transfer_credit";
  partnerId?: string;
  note?: string;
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
  isVerifiedBadge?: boolean;
  listingPriority?: number;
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

export type RealEstateSettings = {
  enabled: boolean;
  fee: number;
  durationDays: number;
};

export type RealEstateKind = "sale" | "rent" | "lease";
export type RealEstateCategory = "plot" | "house" | "apartment" | "commercial";

export type RealEstateRenewal = {
  transactionId: string;
  receiptUrl: string;
  amount: number;
  durationDays: number;
  createdAt: string;
};

export type RealEstateListing = {
  id: string;
  ownerId: string;
  ownerRole: "customer" | "partner";
  ownerName: string;
  status: "pending" | "active" | "rejected" | "expired";
  listingType: RealEstateKind;
  propertyCategory: RealEstateCategory;
  title: string;
  price: number;
  location: string;
  area: string;
  description: string;
  phone: string;
  whatsapp: string;
  photos: string[];
  transactionId: string;
  receiptUrl: string;
  amount: number;
  durationDays: number;
  createdAt: string;
  approvedAt?: string;
  expiresAt?: string;
  reason?: string;
  pendingRenewal?: RealEstateRenewal;
};

export type BuySellSettings = {
  enabled: boolean;
  freeTrialDays: number;
  paidFee: number;
  paidDurationDays: number;
};

export type BuySellCategory = "vehicles" | "phones" | "appliances" | "computers" | "other";
export type BuySellPlan = "trial" | "paid";

export type BuySellPayment = {
  transactionId: string;
  receiptUrl: string;
  amount: number;
  durationDays: number;
  createdAt: string;
};

export type BuySellListing = {
  id: string;
  ownerId: string;
  ownerRole: "customer" | "partner";
  ownerName: string;
  status: "pending" | "active" | "rejected" | "expired";
  plan: BuySellPlan;
  category: BuySellCategory;
  title: string;
  brand: string;
  price: number;
  location: string;
  description: string;
  phone: string;
  whatsapp: string;
  photos: string[];
  itemType?: string;
  vehicleType?: string;
  model?: string;
  year?: number;
  fuel?: string;
  km?: number;
  transactionId: string;
  receiptUrl: string;
  amount: number;
  durationDays: number;
  createdAt: string;
  approvedAt?: string;
  expiresAt?: string;
  freeUsedAt?: string;
  reason?: string;
  pendingUpgrade?: BuySellPayment;
};

export type TravelService = "flight" | "train" | "bus" | "tour" | "visa" | "cab";
export type TravelBookingKind = "flight" | "train" | "bus" | "service";
export type TravelBookingStatus = "pending" | "booked" | "completed";

export type TravelAgency = {
  id: string;
  ownerId: string;
  ownerRole: "customer" | "partner";
  name: string;
  ownerName: string;
  phone: string;
  whatsapp: string;
  location: string;
  latitude: number;
  longitude: number;
  services: TravelService[];
  details: string;
  status: "pending" | "approved" | "rejected";
  planType?: "free" | "pro";
  isVerified?: boolean;
  verifiedUntil?: string;
  isVerifiedBadge?: boolean;
  listingPriority?: number;
  rating: number;
  reviewCount: number;
  createdAt: string;
};

export type TravelBooking = {
  id: string;
  agencyId: string;
  kind: TravelBookingKind;
  title: string;
  travelDate: string;
  passenger: string;
  status: TravelBookingStatus;
  fare: number;
  notes: string;
  createdAt: string;
};

export type TravelReview = {
  id: string;
  agencyId: string;
  customerId: string;
  customerName: string;
  stars: number;
  createdAt: string;
};

export type VehicleChannelSettings = {
  callEnabled: boolean;
  whatsappEnabled: boolean;
};

export type VehicleType = "auto" | "car" | "taxi";

export type NearbyVehicle = {
  id: string;
  ownerId: string;
  ownerRole: "customer" | "partner";
  driverName: string;
  phone: string;
  whatsapp: string;
  vehicleType: VehicleType;
  vehicleNumber: string;
  location: string;
  latitude: number;
  longitude: number;
  photoUrl: string;
  status: "pending" | "approved" | "rejected";
  callEnabled: boolean;
  whatsappEnabled: boolean;
  isVerifiedBadge?: boolean;
  planType?: "free" | "pro";
  isVerified?: boolean;
  verifiedUntil?: string;
  rating: number;
  reviewCount: number;
  available: boolean;
  createdAt: string;
};

export type VehicleReview = {
  id: string;
  vehicleId: string;
  customerId: string;
  customerName: string;
  stars: number;
  createdAt: string;
};

export type MatrimonySettings = {
  enabled: boolean;
  mode: "free" | "paid";
  fee: number;
  promoEnabled: boolean;
  promoDays: number;
  promoStartedAt: string;
  promoFreeCount: number;
  lockStar: boolean;
  lockAddress: boolean;
  lockPhoto: boolean;
  lockMobile: boolean;
};

export type MatrimonyGender = "female" | "male";

export type MatrimonyProfile = {
  id: string;
  ownerId: string;
  ownerRole: "customer" | "partner";
  name: string;
  gender: MatrimonyGender;
  lookingFor: MatrimonyGender;
  age: number;
  district: string;
  education: string;
  profession: string;
  about: string;
  phone: string;
  photoUrl: string;
  photoLocked: boolean;
  dob: string;
  height: string;
  maritalStatus: string;
  star: string;
  rasi: string;
  religion: string;
  caste: string;
  motherTongue: string;
  diet: string;
  company: string;
  income: string;
  workLocation: string;
  fatherName: string;
  fatherOccupation: string;
  motherName: string;
  motherOccupation: string;
  siblings: string;
  familyType: string;
  houseName: string;
  address: string;
  state: string;
  starLocked: boolean;
  addressLocked: boolean;
  proofUrl: string;
  selfieUrl: string;
  status: "pending_payment" | "pending" | "approved" | "rejected" | "blocked";
  transactionId: string;
  receiptUrl: string;
  amount: number;
  createdAt: string;
  approvedAt?: string;
  reason?: string;
};

export type MatrimonyField = "photo" | "star" | "address";

export type MatrimonyPhotoRequest = {
  id: string;
  profileId: string;
  requesterProfileId: string;
  field: MatrimonyField;
  status: "pending" | "accepted" | "rejected";
  createdAt: string;
};

export type MatrimonyInterest = {
  id: string;
  fromProfileId: string;
  toProfileId: string;
  status: "pending" | "accepted" | "rejected";
  mobileShared: boolean;
  mobileAnswered: boolean;
  createdAt: string;
};

export type MatrimonyShortlist = {
  id: string;
  ownerProfileId: string;
  profileId: string;
  createdAt: string;
};

export type JobSettings = {
  enabled: boolean;
  fee: number;
  durationDays: number;
  yearlyFreeQuota: number;
  quotaPeriod: "calendar" | "rolling";
  reportThreshold: number;
  bannedOwnerIds: string[];
};

export type JobCategory = "sales" | "delivery" | "driver" | "office" | "hotel" | "technician" | "helper" | "other";
export type JobShift = "full_time" | "part_time" | "shift";
export type JobReportReason = "money" | "fake" | "spam";

export type JobPost = {
  id: string;
  ownerId: string;
  ownerRole: "customer" | "partner";
  ownerName: string;
  title: string;
  company: string;
  location: string;
  district: string;
  lat: number;
  lng: number;
  category: JobCategory;
  shift: JobShift;
  salary: number;
  qualification: string;
  description: string;
  phone: string;
  whatsapp: string;
  imageUrl: string;
  status: "pending_payment" | "active" | "rejected" | "closed" | "hidden" | "blocked" | "expired";
  usedFreeQuota: boolean;
  transactionId: string;
  receiptUrl: string;
  amount: number;
  durationDays: number;
  expiresAt: string;
  reportCount: number;
  createdAt: string;
  publishedAt?: string;
  reason?: string;
};

export type JobReport = {
  id: string;
  jobId: string;
  reporterId: string;
  reason: JobReportReason;
  createdAt: string;
};

export type PaidFeatureKey = "products" | "photos" | "offers" | "verified_badge" | "order_channels";

export type FeatureRule = {
  freeLimit: number;
  proLimit: number;
  fee: number;
  validityDays: number;
  benefits?: string;
};

export type MonetizationSettings = {
  alertDays: number[];
  rules: Record<PaidFeatureKey, FeatureRule>;
  categoryOverrides: { categoryId: string; feature: PaidFeatureKey; freeLimit?: number; proLimit?: number; fee?: number; validityDays?: number }[];
};

export type PaymentUpgradeRequest = {
  id: string;
  partnerId: string;
  shopId: string;
  shopName: string;
  featureKey: PaidFeatureKey;
  amount: number;
  transactionId: string;
  receiptUrl: string;
  requestedQuota?: number;
  status: "pending" | "approved" | "rejected";
  reason?: string;
  createdAt: string;
  approvedAt?: string;
  expiresAt?: string;
};

export type ExpiryAlert = {
  id: string;
  alertKey: string;
  date: string;
  audience: "partner" | "admin";
  shopId: string;
  shopName: string;
  partnerId: string;
  featureKey: PaidFeatureKey;
  daysRemaining: number;
  message: string;
  createdAt: string;
};

export type ExpiryEvent = {
  id: string;
  shopId: string;
  shopName: string;
  featureKey: PaidFeatureKey;
  expiredAt: string;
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

export const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;
export type BloodGroup = (typeof BLOOD_GROUPS)[number];

export type BloodDonor = {
  id: string;
  userId: string;
  fullName: string;
  phoneNumber: string;
  district: string;
  town?: string;
  age?: number;
  bloodGroup: BloodGroup;
  consentGiven: boolean;
  showNamePublicly?: boolean;
  anonymous?: boolean;
  available?: boolean;
  contactRequest?: boolean;
  contactCall?: boolean;
  contactWhatsapp?: boolean;
  updatedAt: string;
};

export type BloodRequest = {
  id: string;
  requesterId: string;
  donorId: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
};

export type ShopOrderStatus = "new" | "accepted" | "out_for_delivery" | "delivered" | "rejected" | "completed";

export type ShopOrderItem = {
  productId: string;
  name: string;
  mode: "kg" | "pack";
  unit: string;
  qty: number;
  price: number;
  lineTotal: number;
};

export type ShopOrder = {
  id: string;
  vendorId: string;
  partnerId: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  items: ShopOrderItem[];
  fulfillment: "delivery" | "pickup";
  address: string;
  distanceKm: number;
  deliveryFee: number;
  deliveryBreakdown: string;
  pickupTime: string;
  itemsSubtotal: number;
  total: number;
  status: ShopOrderStatus;
  etaMinutes?: number;
  readyMinutes?: number;
  deliveryPartnerName?: string;
  deliveryPartnerPhone?: string;
  deliveryOtp?: string;
  deliveryOtpVerified?: boolean;
  rejectReason?: string;
  createdAt: string;
};

export type MarketingPackage = {
  id: string;
  title: string;
  durationDays: number;
  amount: number;
  description: string;
  active: boolean;
  createdAt: string;
};

export type SupportMessage = {
  id: string;
  partnerId: string;
  shopId: string;
  senderRole: "partner" | "super_admin";
  messageText: string;
  isRead: boolean;
  createdAt: string;
};

export type MarketingInquiry = {
  id: string;
  packageId: string;
  partnerId: string;
  vendorId: string;
  shopName: string;
  createdAt: string;
};

export type VisitEntityType = "shop" | "banner" | "offer" | "job" | "buy_sell" | "real_estate" | "travel" | "vehicle" | "freelancer";

export type VisitCount = {
  entityType: VisitEntityType;
  entityId: string;
  day: string;
  views: number;
};

export type Database = {
  customers: Customer[];
  pendingSignups: PendingSignup[];
  vendors: Vendor[];
  reviews: Review[];
  sessions: Session[];
  banners: Banner[];
  notifications: AppNotification[];
  targetedNotifications: TargetedNotification[];
  userNotifications: UserNotification[];
  bloodDonors: BloodDonor[];
  bloodRequests: BloodRequest[];
  categories: Category[];
  freelancerSubcategories: FreelancerSubcategory[];
  freelancers: Freelancer[];
  freelancerReviews: FreelancerReview[];
  photoUpgrades: PhotoUpgradeRequest[];
  paymentUpgradeRequests: PaymentUpgradeRequest[];
  expiryAlerts: ExpiryAlert[];
  expiryEvents: ExpiryEvent[];
  settings: AppSettings;
  plans: SubscriptionPlan[];
  partners: Partner[];
  partnerRequests: PartnerRequest[];
  passwordResets: PasswordReset[];
  loyaltyClaims: LoyaltyClaim[];
  loyaltyLedger: LoyaltyLedgerEntry[];
  marketingPackages: MarketingPackage[];
  marketingInquiries: MarketingInquiry[];
  orders: ShopOrder[];
  supportChats: SupportMessage[];
  realEstateListings: RealEstateListing[];
  buySellListings: BuySellListing[];
  travelAgencies: TravelAgency[];
  travelBookings: TravelBooking[];
  travelReviews: TravelReview[];
  nearbyVehicles: NearbyVehicle[];
  vehicleReviews: VehicleReview[];
  matrimonyProfiles: MatrimonyProfile[];
  matrimonyPhotoRequests: MatrimonyPhotoRequest[];
  matrimonyInterests: MatrimonyInterest[];
  matrimonyShortlists: MatrimonyShortlist[];
  jobPosts: JobPost[];
  jobReports: JobReport[];
  visitCounts: VisitCount[];
  districtHeroes: DistrictHero[];
  admin: { id: string; email: string; name: string; passwordHash: string };
};
