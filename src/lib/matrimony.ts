import type { AppSettings, MatrimonyField, MatrimonyGender, MatrimonyInterest, MatrimonyProfile, MatrimonySettings } from "./types";

export const NAKSHATRAMS = ["Aswathi", "Bharani", "Karthika", "Rohini", "Makayiram", "Thiruvathira", "Punartham", "Pooyam", "Ayilyam", "Makam", "Pooram", "Uthram", "Atham", "Chithira", "Chothi", "Visakham", "Anizham", "Thrikketta", "Moolam", "Pooradam", "Uthradam", "Thiruvonam", "Avittam", "Chathayam", "Pooruruttathi", "Uthrattathi", "Revathi"];

export function matrimonySettings(settings: AppSettings | undefined): MatrimonySettings {
  const fee = Math.round(Number(settings?.matrimony?.fee ?? 499));
  const days = Math.round(Number(settings?.matrimony?.promoDays ?? 0));
  const count = Math.round(Number(settings?.matrimony?.promoFreeCount ?? 0));
  return {
    enabled: settings?.matrimony?.enabled !== false,
    mode: settings?.matrimony?.mode === "paid" ? "paid" : "free",
    fee: Number.isFinite(fee) ? Math.max(0, fee) : 499,
    promoEnabled: settings?.matrimony?.promoEnabled === true,
    promoDays: Number.isFinite(days) ? Math.max(0, days) : 0,
    promoStartedAt: settings?.matrimony?.promoStartedAt ?? "",
    promoFreeCount: Number.isFinite(count) ? Math.max(0, count) : 0,
    lockStar: settings?.matrimony?.lockStar !== false,
    lockAddress: settings?.matrimony?.lockAddress !== false,
    lockPhoto: settings?.matrimony?.lockPhoto !== false,
    lockMobile: true,
  };
}

export function oppositeGender(gender: MatrimonyGender): MatrimonyGender {
  return gender === "male" ? "female" : "male";
}

export function ageFromDob(value: string, now = new Date()) {
  const dob = new Date(`${value}T00:00:00`);
  if (Number.isNaN(dob.getTime())) return NaN;
  let age = now.getFullYear() - dob.getFullYear();
  const month = now.getMonth() - dob.getMonth();
  if (month < 0 || (month === 0 && now.getDate() < dob.getDate())) age -= 1;
  return age;
}

export function registeredCount(profiles: MatrimonyProfile[]) {
  return profiles.filter((item) => item.status !== "rejected").length;
}

export function registrationOffer(settings: AppSettings | undefined, profiles: MatrimonyProfile[], now = Date.now()) {
  const current = matrimonySettings(settings);
  if (current.mode !== "paid") return { required: false, fee: 0, promo: false };
  if (!current.promoEnabled) return { required: current.fee > 0, fee: current.fee, promo: false };
  const daysOn = current.promoDays > 0 && current.promoStartedAt && now < Date.parse(current.promoStartedAt) + current.promoDays * 86_400_000;
  const countOn = current.promoFreeCount > 0 && registeredCount(profiles) < current.promoFreeCount;
  const promo = current.promoDays === 0 && current.promoFreeCount === 0 ? true : Boolean(daysOn || countOn);
  return { required: !promo && current.fee > 0, fee: promo ? 0 : current.fee, promo };
}

export function hasPrivateFiles(profile: Pick<MatrimonyProfile, "proofUrl" | "selfieUrl">) {
  return profile.proofUrl.startsWith("data:") && profile.selfieUrl.startsWith("data:");
}

export function biodataFrom(body: Record<string, unknown>, defaults: MatrimonySettings) {
  const text = (key: string, alt = "") => String(body[key] ?? body[alt] ?? "").trim();
  const name = text("name");
  const gender = text("gender") as MatrimonyGender;
  const dob = text("dob");
  const age = ageFromDob(dob);
  const height = text("height");
  const maritalStatus = text("marital_status", "maritalStatus");
  const star = text("star");
  const district = text("district");
  const education = text("education");
  const profession = text("profession");
  const fatherName = text("father_name", "fatherName");
  const motherName = text("mother_name", "motherName");
  const address = text("address");
  const houseName = text("house_name", "houseName");
  if (name.length < 2) return { error: "Add your full name." };
  if (gender !== "female" && gender !== "male") return { error: "Choose male or female." };
  if (!Number.isFinite(age) || age < 18 || age > 80) return { error: "Date of birth must make the age from 18 to 80." };
  if (height.length < 2) return { error: "Add your height." };
  if (!["Never married", "Divorced", "Widowed"].includes(maritalStatus)) return { error: "Choose a marital status." };
  if (!NAKSHATRAMS.includes(star)) return { error: "Choose a star / nakshatram." };
  if (text("religion").length < 2) return { error: "Add your religion." };
  if (text("caste").length < 2) return { error: "Add your caste or community." };
  if (text("mother_tongue", "motherTongue").length < 2) return { error: "Add your mother tongue." };
  if (education.length < 2 || profession.length < 2) return { error: "Add education and occupation." };
  if (fatherName.length < 2 || motherName.length < 2) return { error: "Add your father's and mother's names." };
  if (houseName.length < 2 || address.length < 4) return { error: "Add the house name and full address." };
  if (!district) return { error: "Choose a district." };
  const flag = (key: string, alt: string, fallback: boolean) => {
    const value = body[key] ?? body[alt];
    return typeof value === "boolean" ? value : fallback;
  };
  return {
    value: {
      name,
      gender,
      lookingFor: oppositeGender(gender),
      age,
      dob,
      height,
      maritalStatus,
      star,
      rasi: text("rasi"),
      religion: text("religion"),
      caste: text("caste"),
      motherTongue: text("mother_tongue", "motherTongue"),
      diet: text("diet"),
      education,
      profession,
      company: text("company"),
      income: text("income"),
      workLocation: text("work_location", "workLocation"),
      about: text("about"),
      fatherName,
      fatherOccupation: text("father_occupation", "fatherOccupation"),
      motherName,
      motherOccupation: text("mother_occupation", "motherOccupation"),
      siblings: text("siblings"),
      familyType: text("family_type", "familyType"),
      houseName,
      address,
      district,
      state: text("state") || "Kerala",
      starLocked: flag("star_locked", "starLocked", defaults.lockStar),
      addressLocked: flag("address_locked", "addressLocked", defaults.lockAddress),
      photoLocked: flag("photo_locked", "photoLocked", defaults.lockPhoto),
    },
  };
}

export function publicCard(profile: MatrimonyProfile, options: { photo: boolean; star: boolean; address: boolean; phone: string; interest: string; shortlisted: boolean; pending: MatrimonyField[] }) {
  const photoOpen = !profile.photoLocked || options.photo;
  const starOpen = !profile.starLocked || options.star;
  const addressOpen = !profile.addressLocked || options.address;
  return {
    id: profile.id,
    name: profile.name,
    gender: profile.gender,
    age: profile.age,
    dob: profile.dob,
    height: profile.height,
    maritalStatus: profile.maritalStatus,
    star: starOpen ? profile.star : "",
    rasi: starOpen ? profile.rasi : "",
    starLocked: !starOpen,
    religion: profile.religion,
    caste: profile.caste,
    motherTongue: profile.motherTongue,
    diet: profile.diet,
    education: profile.education,
    profession: profile.profession,
    company: profile.company,
    income: profile.income,
    workLocation: profile.workLocation,
    about: profile.about,
    fatherName: profile.fatherName,
    fatherOccupation: profile.fatherOccupation,
    motherName: profile.motherName,
    motherOccupation: profile.motherOccupation,
    siblings: profile.siblings,
    familyType: profile.familyType,
    houseName: addressOpen ? profile.houseName : "",
    address: addressOpen ? profile.address : "",
    addressLocked: !addressOpen,
    district: profile.district,
    state: profile.state,
    photoLocked: !photoOpen,
    photoUrl: photoOpen ? profile.photoUrl : "",
    phone: options.phone,
    interest: options.interest,
    shortlisted: options.shortlisted,
    pending: options.pending,
  };
}

export function phoneFor(interest: MatrimonyInterest | undefined) {
  return interest?.status === "accepted" && interest.mobileShared ? true : false;
}
