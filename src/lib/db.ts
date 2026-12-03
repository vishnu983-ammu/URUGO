import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import { defaultCategories } from "./default-categories";
import { WORKER_CATEGORY_SLUGS, defaultFreelancerSubcategories, freelancerFromVendor } from "./freelancers";
import { categoryMode, defaultMode, unitModeOf } from "./catalog";
import { deliverySettingsOf } from "./delivery";
import { DEFAULT_MEDIA } from "./media";
import { DEFAULT_FEATURES, FEATURE_KEYS } from "./remote-config";
import { emptyHero, KERALA_DISTRICTS } from "./districts";
import { hashPassword } from "./hash";
import { planForCount, defaultPlans } from "./plans";
import { applyMonetization } from "./monetization";
import { createSeed } from "./seed";
import type { Database } from "./types";

const DB_PATH = join(process.cwd(), "data", "db.json");
let writeQueue: Promise<void> = Promise.resolve();
let memory: Database | null = null;

function remember(db: Database) {
  memory = db;
  writeFileSync(DB_PATH, JSON.stringify(db));
}

export function adoptDatabase(db: Database) {
  remember(db);
}

function ensureFile() {
  if (!existsSync(DB_PATH)) {
    mkdirSync(dirname(DB_PATH), { recursive: true });
    writeFileSync(DB_PATH, JSON.stringify(createSeed(), null, 2), "utf8");
  }
}

function migrate(db: Database) {
  let changed = false;
  if (!Array.isArray(db.categories)) {
    db.categories = [];
    changed = true;
  }
  for (const cat of defaultCategories()) {
    if (!db.categories.some((c) => c.slug === cat.slug)) {
      db.categories.push(cat);
      changed = true;
    }
  }
  if (!Array.isArray(db.freelancerSubcategories)) {
    db.freelancerSubcategories = [];
    changed = true;
  }
  for (const sub of defaultFreelancerSubcategories()) {
    if (!db.freelancerSubcategories.some((item) => item.id === sub.id)) {
      db.freelancerSubcategories.push(sub);
      changed = true;
    }
  }
  for (const sub of db.freelancerSubcategories) {
    if (sub.mode !== "service" && sub.mode !== "product") {
      sub.mode = "service";
      changed = true;
    }
  }
  if (!Array.isArray(db.freelancers)) {
    db.freelancers = [];
    changed = true;
  }
  for (const vendor of db.vendors) {
    if (!WORKER_CATEGORY_SLUGS.includes(vendor.category)) continue;
    if (db.freelancers.some((person) => person.vendorId === vendor.id || person.id === `fl-${vendor.id}`)) continue;
    db.freelancers.push(freelancerFromVendor(vendor, db.partners));
    changed = true;
  }
  for (const cat of db.categories) {
    if (cat.mode !== "service" && cat.mode !== "product") {
      cat.mode = defaultMode(cat.slug);
      changed = true;
    }
    if (WORKER_CATEGORY_SLUGS.includes(cat.slug) && cat.active) {
      cat.active = false;
      changed = true;
    }
  }
  if (!Array.isArray(db.freelancerReviews)) {
    db.freelancerReviews = [];
    changed = true;
  }
  if (!Array.isArray(db.photoUpgrades)) {
    db.photoUpgrades = [];
    changed = true;
  }
  if (!Array.isArray(db.paymentUpgradeRequests)) {
    db.paymentUpgradeRequests = [];
    changed = true;
  }
  if (!Array.isArray(db.expiryAlerts)) {
    db.expiryAlerts = [];
    changed = true;
  }
  if (!Array.isArray(db.expiryEvents)) {
    db.expiryEvents = [];
    changed = true;
  }
  if (!Array.isArray(db.targetedNotifications)) {
    db.targetedNotifications = [];
    changed = true;
  }
  if (!Array.isArray(db.userNotifications)) {
    db.userNotifications = [];
    changed = true;
  }
  if (!Array.isArray(db.bloodDonors)) {
    db.bloodDonors = [];
    changed = true;
  }
  if (!Array.isArray(db.bloodRequests)) {
    db.bloodRequests = [];
    changed = true;
  }
  for (const donor of db.bloodDonors) {
    if (typeof donor.showNamePublicly !== "boolean") {
      donor.showNamePublicly = false;
      changed = true;
    }
    if (typeof donor.anonymous !== "boolean") {
      donor.anonymous = donor.showNamePublicly !== true;
      changed = true;
    }
    if (typeof donor.available !== "boolean") {
      donor.available = true;
      changed = true;
    }
    if (typeof donor.town !== "string") {
      donor.town = "";
      changed = true;
    }
    if (typeof donor.age !== "number") {
      donor.age = 0;
      changed = true;
    }
  }
  for (const campaign of db.targetedNotifications) {
    if (typeof campaign.showLaunchPopup !== "boolean") {
      campaign.showLaunchPopup = false;
      changed = true;
    }
  }
  for (const vendor of db.vendors) {
    if (vendor.planType !== "pro" && vendor.planType !== "free") {
      vendor.planType = "free";
      changed = true;
    }
    if (typeof vendor.verifiedUntil !== "string") {
      vendor.verifiedUntil = "";
      changed = true;
    }
    if (typeof vendor.isVerifiedBadge !== "boolean") {
      vendor.isVerifiedBadge = false;
      changed = true;
    }
    if (typeof vendor.listingPriority !== "number") {
      vendor.listingPriority = 0;
      changed = true;
    }
    if (typeof vendor.blacklisted !== "boolean") {
      vendor.blacklisted = false;
      changed = true;
    }
    if (typeof vendor.productQuota !== "number") {
      vendor.productQuota = 0;
      changed = true;
    }
    const delivery = deliverySettingsOf(vendor);
    if (vendor.hasDelivery !== delivery.hasDelivery || vendor.maxDeliveryKm !== delivery.maxDeliveryKm || vendor.freeDeliveryKm !== delivery.freeDeliveryKm || vendor.isPaidDeliveryEnabled !== delivery.isPaidDeliveryEnabled || vendor.paidDeliveryBaseFee !== delivery.paidDeliveryBaseFee || vendor.perKmCharge !== delivery.perKmCharge) {
      vendor.hasDelivery = delivery.hasDelivery;
      vendor.maxDeliveryKm = delivery.maxDeliveryKm;
      vendor.freeDeliveryKm = delivery.freeDeliveryKm;
      vendor.isPaidDeliveryEnabled = delivery.isPaidDeliveryEnabled;
      vendor.paidDeliveryBaseFee = delivery.paidDeliveryBaseFee;
      vendor.perKmCharge = delivery.perKmCharge;
      changed = true;
    }
    for (const product of vendor.products) {
      if (product.offerPrice != null && product.offerPrice < product.price && product.isSpecialOffer == null) {
        product.isSpecialOffer = true;
        product.offerStartDate = product.offerStartDate || "2026-01-01";
        product.offerEndDate = product.offerEndDate || "2027-12-31";
        changed = true;
      }
      if (product.unitMode !== "kg" && product.unitMode !== "pack") {
        product.unitMode = unitModeOf(product);
        changed = true;
      }
      if (!product.unit) {
        const unit = product.name.match(/(\d+(?:\.\d+)?\s?(?:kg|g|l|ml|pack|pc|pcs))$/i);
        if (unit) {
          product.unit = unit[1].replace(/\s+/g, " ");
          changed = true;
        }
      }
    }
  }
  for (const person of db.freelancers) {
    if (person.planType !== "pro" && person.planType !== "free") {
      person.planType = "free";
      changed = true;
    }
    if (typeof person.verifiedUntil !== "string") {
      person.verifiedUntil = "";
      changed = true;
    }
    if (typeof person.isVerifiedBadge !== "boolean") {
      person.isVerifiedBadge = false;
      changed = true;
    }
    if (typeof person.licenseNumber !== "string") {
      person.licenseNumber = "";
      changed = true;
    }
    if (typeof person.address !== "string") {
      person.address = "";
      changed = true;
    }
    if (typeof person.workStart !== "string") {
      person.workStart = "";
      changed = true;
    }
    if (typeof person.workEnd !== "string") {
      person.workEnd = "";
      changed = true;
    }
    if (!Array.isArray(person.workDays)) {
      person.workDays = [];
      changed = true;
    }
    if (typeof person.hasFieldService !== "boolean") {
      person.hasFieldService = true;
      changed = true;
    }
    if (typeof person.serviceRadiusKm !== "number") {
      person.serviceRadiusKm = 5;
      changed = true;
    }
    if (!Array.isArray(person.workPhotos)) {
      person.workPhotos = [];
      changed = true;
    }
    if (typeof person.photoQuota !== "number") {
      person.photoQuota = 0;
      changed = true;
    }
  }
  if (!db.settings || typeof db.settings.movingBannerEnabled !== "boolean") {
    db.settings = { movingBannerEnabled: true, pointsPerRupees: 100, district: "Alappuzha", features: { ...DEFAULT_FEATURES }, media: { ...DEFAULT_MEDIA } };
    changed = true;
  }
  if (typeof db.settings.pointsPerRupees !== "number") {
    db.settings.pointsPerRupees = 100;
    changed = true;
  }
  if (typeof db.settings.loyaltyPointsEnabled !== "boolean") {
    db.settings.loyaltyPointsEnabled = true;
    changed = true;
  }
  if (typeof db.settings.festivalThemeEnabled !== "boolean") {
    db.settings.festivalThemeEnabled = false;
    changed = true;
  }
  if (!["default", "onam", "vishu", "christmas", "eid", "new_year"].includes(db.settings.activeFestivalTheme ?? "")) {
    db.settings.activeFestivalTheme = "default";
    changed = true;
  }
  if (!db.settings.festivalHeroes || typeof db.settings.festivalHeroes !== "object") {
    db.settings.festivalHeroes = {};
    changed = true;
  }
  if (!db.settings.district) {
    db.settings.district = "Alappuzha";
    changed = true;
  }
  if (!db.settings.media) {
    db.settings.media = { ...DEFAULT_MEDIA };
    changed = true;
  }
  if (!Number.isFinite(db.settings.media.freePhotoLimit) || db.settings.media.freePhotoLimit < 1) {
    db.settings.media.freePhotoLimit = DEFAULT_MEDIA.freePhotoLimit;
    changed = true;
  }
  if (!Number.isFinite(db.settings.media.freeProductLimit) || db.settings.media.freeProductLimit < 1) {
    db.settings.media.freeProductLimit = DEFAULT_MEDIA.freeProductLimit;
    changed = true;
  }
  if (!Array.isArray(db.settings.media.proProductTiers) || db.settings.media.proProductTiers.length === 0) {
    db.settings.media.proProductTiers = [...DEFAULT_MEDIA.proProductTiers];
    changed = true;
  }
  if (!Number.isFinite(db.settings.media.proPhotoLimit) || db.settings.media.proPhotoLimit < db.settings.media.freePhotoLimit) {
    db.settings.media.proPhotoLimit = DEFAULT_MEDIA.proPhotoLimit;
    changed = true;
  }
  if (typeof db.settings.media.paymentQrUrl !== "string") {
    db.settings.media.paymentQrUrl = "";
    changed = true;
  }
  if (typeof db.settings.media.paymentNote !== "string") {
    db.settings.media.paymentNote = DEFAULT_MEDIA.paymentNote;
    changed = true;
  }
  if (typeof db.settings.media.paymentUpi !== "string") {
    db.settings.media.paymentUpi = "";
    changed = true;
  }
  if (!db.settings.features) {
    db.settings.features = { ...DEFAULT_FEATURES, show_offer_banner: db.settings.movingBannerEnabled !== false };
    changed = true;
  }
  for (const key of FEATURE_KEYS) {
    if (typeof db.settings.features[key] !== "boolean") {
      db.settings.features[key] = DEFAULT_FEATURES[key];
      changed = true;
    }
  }
  for (const key of ["show_voice_mascot", "enable_mascot_voice"]) {
    if (key in db.settings.features) {
      delete (db.settings.features as Record<string, unknown>)[key];
      changed = true;
    }
  }
  db.banners.forEach((banner, index) => {
    if (banner.actionType !== "whatsapp" && banner.actionType !== "shop") {
      banner.actionType = banner.vendorId ? "shop" : "whatsapp";
      changed = true;
    }
    if (typeof banner.displayOrder !== "number") {
      banner.displayOrder = index + 1;
      changed = true;
    }
    if (!banner.startsAt) {
      banner.startsAt = (banner.createdAt || "2026-01-01").slice(0, 10);
      changed = true;
    }
    if (!banner.endsAt) {
      banner.endsAt = "2027-12-31";
      changed = true;
    }
  });
  if (!Array.isArray(db.plans) || db.plans.length === 0) {
    db.plans = defaultPlans();
    changed = true;
  }
  if (!Array.isArray(db.districtHeroes)) {
    db.districtHeroes = [];
    changed = true;
  }
  for (const district of KERALA_DISTRICTS) {
    if (!db.districtHeroes.some((hero) => hero.district === district.name)) {
      db.districtHeroes.push(emptyHero(district.name));
      changed = true;
    }
  }
  for (const customer of db.customers) {
    if (typeof customer.blocked !== "boolean") {
      customer.blocked = false;
      changed = true;
    }
    if (typeof customer.district !== "string") {
      customer.district = customer.location?.district || "";
      changed = true;
    }
    if (typeof customer.address !== "string") {
      customer.address = customer.location?.locality || "";
      changed = true;
    }
    if (typeof customer.emailVerified !== "boolean") {
      customer.emailVerified = true;
      changed = true;
    }
  }
  if (!Array.isArray(db.pendingSignups)) {
    db.pendingSignups = [];
    changed = true;
  }
  if (!Array.isArray(db.realEstateListings)) {
    db.realEstateListings = [];
    changed = true;
  }
  if (!Array.isArray(db.buySellListings)) {
    db.buySellListings = [];
    changed = true;
  }
  for (const key of ["travelAgencies", "travelBookings", "travelReviews", "nearbyVehicles", "vehicleReviews", "matrimonyProfiles", "matrimonyPhotoRequests", "matrimonyInterests", "matrimonyShortlists", "jobPosts", "jobReports", "visitCounts"] as const) {
    if (!Array.isArray(db[key])) {
      db[key] = [];
      changed = true;
    }
  }
  if (!db.settings.matrimony || (db.settings.matrimony.mode !== "free" && db.settings.matrimony.mode !== "paid") || typeof db.settings.matrimony.fee !== "number") {
    const current = db.settings.matrimony;
    db.settings.matrimony = {
      enabled: current?.enabled !== false,
      mode: current?.mode === "paid" ? "paid" : "free",
      fee: typeof current?.fee === "number" ? Math.max(0, Math.round(current.fee)) : 499,
      promoEnabled: current?.promoEnabled === true,
      promoDays: typeof current?.promoDays === "number" ? Math.max(0, Math.round(current.promoDays)) : 0,
      promoStartedAt: typeof current?.promoStartedAt === "string" ? current.promoStartedAt : "",
      promoFreeCount: typeof current?.promoFreeCount === "number" ? Math.max(0, Math.round(current.promoFreeCount)) : 0,
      lockStar: current?.lockStar !== false,
      lockAddress: current?.lockAddress !== false,
      lockPhoto: current?.lockPhoto !== false,
      lockMobile: true,
    };
    changed = true;
  }
  if (db.settings.matrimony && typeof db.settings.matrimony.lockStar !== "boolean") {
    db.settings.matrimony.lockStar = true;
    db.settings.matrimony.lockAddress = true;
    db.settings.matrimony.lockPhoto = true;
    db.settings.matrimony.lockMobile = true;
    changed = true;
  }
  for (const profile of db.matrimonyProfiles ?? []) {
    const textDefaults: Record<string, string> = {
      dob: "", height: "", maritalStatus: "", star: "", rasi: "", religion: "", caste: "", motherTongue: "", diet: "",
      company: "", income: "", workLocation: "", fatherName: "", fatherOccupation: "", motherName: "", motherOccupation: "",
      siblings: "", familyType: "", houseName: "", address: "", state: "Kerala",
    };
    for (const [key, value] of Object.entries(textDefaults)) {
      if (typeof (profile as unknown as Record<string, unknown>)[key] !== "string") {
        (profile as unknown as Record<string, string>)[key] = value;
        changed = true;
      }
    }
    if (typeof profile.starLocked !== "boolean") {
      profile.starLocked = true;
      changed = true;
    }
    if (typeof profile.addressLocked !== "boolean") {
      profile.addressLocked = true;
      changed = true;
    }
    if ((profile.gender === "male" || profile.gender === "female") && profile.lookingFor !== (profile.gender === "male" ? "female" : "male")) {
      profile.lookingFor = profile.gender === "male" ? "female" : "male";
      changed = true;
    }
  }
  for (const request of db.matrimonyPhotoRequests ?? []) {
    if (request.field !== "photo" && request.field !== "star" && request.field !== "address") {
      request.field = "photo";
      changed = true;
    }
  }
  if (!db.settings.jobs || typeof db.settings.jobs.fee !== "number" || typeof db.settings.jobs.durationDays !== "number" || typeof db.settings.jobs.yearlyFreeQuota !== "number" || typeof db.settings.jobs.reportThreshold !== "number" || !Array.isArray(db.settings.jobs.bannedOwnerIds)) {
    const current = db.settings.jobs;
    db.settings.jobs = {
      enabled: current?.enabled !== false,
      fee: typeof current?.fee === "number" ? Math.max(0, Math.round(current.fee)) : 199,
      durationDays: typeof current?.durationDays === "number" ? Math.max(1, Math.round(current.durationDays)) : 30,
      yearlyFreeQuota: typeof current?.yearlyFreeQuota === "number" ? Math.max(0, Math.round(current.yearlyFreeQuota)) : 2,
      quotaPeriod: current?.quotaPeriod === "rolling" ? "rolling" : "calendar",
      reportThreshold: typeof current?.reportThreshold === "number" ? Math.max(1, Math.round(current.reportThreshold)) : 3,
      bannedOwnerIds: Array.isArray(current?.bannedOwnerIds) ? current.bannedOwnerIds.filter((item) => typeof item === "string") : [],
    };
    changed = true;
  }
  if (db.settings.jobs && db.settings.jobs.quotaPeriod !== "calendar" && db.settings.jobs.quotaPeriod !== "rolling") {
    db.settings.jobs.quotaPeriod = "calendar";
    changed = true;
  }
  if (!db.settings.vehicles || typeof db.settings.vehicles.callEnabled !== "boolean" || typeof db.settings.vehicles.whatsappEnabled !== "boolean") {
    db.settings.vehicles = {
      callEnabled: db.settings.vehicles?.callEnabled !== false,
      whatsappEnabled: db.settings.vehicles?.whatsappEnabled !== false,
    };
    changed = true;
  }
  if (!db.settings.buySell || typeof db.settings.buySell.freeTrialDays !== "number" || typeof db.settings.buySell.paidFee !== "number" || typeof db.settings.buySell.paidDurationDays !== "number" || typeof db.settings.buySell.enabled !== "boolean") {
    const current = db.settings.buySell;
    const trial = typeof current?.freeTrialDays === "number" ? current.freeTrialDays : 10;
    const paidDays = typeof current?.paidDurationDays === "number" ? current.paidDurationDays : 30;
    db.settings.buySell = {
      enabled: current?.enabled !== false,
      freeTrialDays: Math.min(10, Math.max(1, Math.round(trial))),
      paidFee: typeof current?.paidFee === "number" ? Math.max(0, Math.round(current.paidFee)) : 199,
      paidDurationDays: Math.max(1, Math.round(paidDays)),
    };
    changed = true;
  }
  if (!db.settings.realEstate || typeof db.settings.realEstate.fee !== "number" || typeof db.settings.realEstate.durationDays !== "number" || typeof db.settings.realEstate.enabled !== "boolean") {
    db.settings.realEstate = {
      enabled: db.settings.realEstate?.enabled !== false,
      fee: typeof db.settings.realEstate?.fee === "number" ? db.settings.realEstate.fee : 499,
      durationDays: typeof db.settings.realEstate?.durationDays === "number" ? db.settings.realEstate.durationDays : 30,
    };
    changed = true;
  }
  for (const key of ["partners", "partnerRequests", "passwordResets", "loyaltyClaims", "loyaltyLedger", "marketingPackages", "marketingInquiries", "orders", "supportChats"] as const) {
    if (!Array.isArray(db[key])) {
      db[key] = [];
      changed = true;
    }
  }
  const approved = db.vendors.filter((v) => v.status === "approved").sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  approved.forEach((vendor, index) => {
    if (typeof vendor.verified !== "boolean") {
      vendor.verified = true;
      changed = true;
    }
    if (!vendor.shopCode) {
      vendor.shopCode = String(index + 1).padStart(3, "0");
      changed = true;
    }
    if (typeof vendor.whatsappOrderEnabled !== "boolean") {
      vendor.whatsappOrderEnabled = false;
      changed = true;
    }
    if (typeof vendor.inAppOrderEnabled !== "boolean") {
      vendor.inAppOrderEnabled = true;
      changed = true;
    }
    if (!vendor.district) {
      vendor.district = "Alappuzha";
      changed = true;
    }
    if (!vendor.planId) {
      vendor.planId = planForCount(vendor.products.length, db.plans).id;
      changed = true;
    }
  });
  if (db.partners.length === 0 && db.vendors.some((v) => v.id === "v-more")) {
    db.partners.push({
      id: "partner-demo-more",
      vendorId: "v-more",
      name: "Demo partner — More Super Market",
      email: "partner@cherthala.hub",
      phone: "9876543210",
      passwordHash: hashPassword("Partner@2026"),
      createdAt: new Date().toISOString(),
    });
    changed = true;
  }
  if (applyMonetization(db)) changed = true;
  return changed;
}

export function readDb(): Database {
  if (!memory) {
    ensureFile();
    memory = JSON.parse(readFileSync(DB_PATH, "utf8")) as Database;
  }
  const db = structuredClone(memory);
  if (migrate(db)) {
    remember(db);
    void import("@/lib/supabase/store").then(({ pushDatabase }) => pushDatabase(db));
  }
  return structuredClone(memory as Database);
}

async function writeDb(mutator: (db: Database) => void): Promise<Database> {
  const db = readDb();
  mutator(db);
  const { pushDatabase } = await import("@/lib/supabase/store");
  const stored = await pushDatabase(db);
  remember(stored ?? db);
  return structuredClone(memory as Database);
}

export async function updateDb(mutator: (db: Database) => void): Promise<Database> {
  const run = writeQueue.then(() => writeDb(mutator));
  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

export function publicCustomer(c: Database["customers"][number]) {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    email: c.email,
    dob: c.dob,
    gender: c.gender,
    interests: c.interests,
    createdAt: c.createdAt,
    district: c.district || c.location?.district || "",
    address: c.address || "",
    blocked: Boolean(c.blocked),
    location: c.location
      ? {
          latitude: c.location.latitude,
          longitude: c.location.longitude,
          district: c.location.district,
          locality: c.location.locality,
          municipality: c.location.municipality,
          source: c.location.source,
          updatedAt: c.location.updatedAt,
        }
      : undefined,
  };
}

export function withCategoryName(db: Database, vendor: Database["vendors"][number]) {
  const category = db.categories.find((c) => c.slug === vendor.category);
  return { ...vendor, categoryName: category?.name ?? vendor.category, categoryMode: categoryMode(category, vendor.category) };
}
