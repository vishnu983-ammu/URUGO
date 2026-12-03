import { WEEK_DAYS } from "./media";
import type { Freelancer, FreelancerSubcategory, Partner, Vendor } from "./types";

export const WORKER_CATEGORY_SLUGS = ["electrician", "plumber"];

const SLUG_TO_SUB: Record<string, string> = {
  electrician: "sub-electrician",
  plumber: "sub-plumber",
};

export function defaultFreelancerSubcategories(): FreelancerSubcategory[] {
  return [
    { id: "sub-electrician", name: "Electrician", icon: "bolt", image: "", displayOrder: 1, active: true, mode: "service" },
    { id: "sub-plumber", name: "Plumber", icon: "drop", image: "", displayOrder: 2, active: true, mode: "service" },
    { id: "sub-ac", name: "AC Mechanic", icon: "wrench", image: "", displayOrder: 3, active: true, mode: "service" },
    { id: "sub-carpenter", name: "Carpenter", icon: "wrench", image: "", displayOrder: 4, active: true, mode: "service" },
    { id: "sub-painter", name: "Painter", icon: "pen", image: "", displayOrder: 5, active: true, mode: "service" },
    { id: "sub-cctv", name: "CCTV Technician", icon: "bolt", image: "", displayOrder: 6, active: true, mode: "service" },
  ];
}

export function readServiceFields(body: Record<string, unknown>) {
  const rawDays = Array.isArray(body.work_days) ? body.work_days : Array.isArray(body.workDays) ? body.workDays : [];
  const workDays = rawDays.map(String).filter((day) => (WEEK_DAYS as readonly string[]).includes(day));
  const hasFieldService = Boolean(body.has_field_service ?? body.hasFieldService);
  const radius = Math.max(1, Math.min(80, Number(body.service_radius_km ?? body.serviceRadiusKm) || 5));
  const photos = (Array.isArray(body.work_photos) ? body.work_photos : Array.isArray(body.workPhotos) ? body.workPhotos : []).map(String).filter(Boolean);
  return {
    licenseNumber: String(body.license_number ?? body.licenseNumber ?? "").trim(),
    address: String(body.address ?? "").trim(),
    workStart: String(body.work_start ?? body.workStart ?? "").slice(0, 5),
    workEnd: String(body.work_end ?? body.workEnd ?? "").slice(0, 5),
    workDays,
    hasFieldService,
    serviceRadiusKm: hasFieldService ? radius : 0,
    workPhotos: photos,
  };
}

export function freelancerFromVendor(vendor: Vendor, partners: Partner[]): Freelancer {
  return {
    id: `fl-${vendor.id}`,
    partnerId: partners.find((partner) => partner.vendorId === vendor.id)?.id,
    vendorId: vendor.id,
    fullName: vendor.name,
    subcategoryId: SLUG_TO_SUB[vendor.category] ?? "sub-electrician",
    phone: vendor.phone,
    whatsappNumber: vendor.whatsapp,
    district: vendor.district || "Alappuzha",
    locality: vendor.area,
    latitude: vendor.lat,
    longitude: vendor.lng,
    experienceYears: 0,
    bio: vendor.description,
    profilePhotoUrl: vendor.gallery[0] || "",
    licenseNumber: "",
    address: vendor.address,
    workStart: "",
    workEnd: "",
    workDays: [],
    hasFieldService: true,
    serviceRadiusKm: 5,
    workPhotos: vendor.gallery.slice(0, 3),
    photoQuota: 0,
    isVerified: false,
    planType: "free",
    verifiedUntil: "",
    isVerifiedBadge: false,
    rating: vendor.ratingAvg || 0,
    reviewCount: vendor.ratingCount || 0,
    isAvailable: vendor.status === "approved" && !vendor.manuallyClosed,
    status: vendor.status === "approved" ? "approved" : vendor.status === "rejected" ? "rejected" : "pending",
    createdAt: vendor.createdAt,
  };
}
