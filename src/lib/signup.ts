import { createHash, randomInt, timingSafeEqual } from "crypto";
import { KERALA_DISTRICTS } from "./districts";
import { SIGNUP_SEGMENTS } from "./signup-options";
import type { Gender } from "./types";

export const OTP_MINUTES = 10;
export const RESEND_SECONDS = 45;
export { SIGNUP_SEGMENTS };

const GENDERS: Gender[] = ["female", "male", "other", "unspecified"];
const DISTRICTS = new Set(KERALA_DISTRICTS.map((item) => item.name));

export function passwordError(password: string) {
  if (password.length < 8) return "Password must be at least 8 characters.";
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
    return "Use an uppercase letter, a lowercase letter, and a number.";
  }
  return "";
}

export function signupFields(body: Record<string, unknown>) {
  const name = String(body.name ?? "").trim();
  const phone = String(body.phone ?? "").replace(/\s+/g, "");
  const email = String(body.email ?? "").trim().toLowerCase();
  const dob = String(body.dob ?? "");
  const gender = String(body.gender ?? "") as Gender;
  const password = String(body.password ?? "");
  const district = String(body.district ?? "").trim();
  if (name.length < 2 || !/[a-zA-Z]/.test(name)) return { error: "Enter your full name." };
  if (!/^[6-9]\d{9}$/.test(phone)) return { error: "Enter a valid 10-digit mobile number." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Enter a valid email ID." };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return { error: "Enter your date of birth." };
  if (!GENDERS.includes(gender)) return { error: "Select a gender." };
  const strength = passwordError(password);
  if (strength) return { error: strength };
  if (district && !DISTRICTS.has(district)) return { error: "Choose a Kerala district or leave it blank." };
  return { name, phone, email, dob, gender, password, district };
}

export function allowedInterests(requested: unknown, categorySlugs: Set<string>) {
  const known = new Set([...categorySlugs, ...SIGNUP_SEGMENTS.map((item) => item.id)]);
  if (!Array.isArray(requested)) return [];
  return [...new Set(requested.map((item) => String(item)).filter((item) => known.has(item)))].slice(0, 24);
}

export function newOtpCode() {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function hashOtp(pendingId: string, code: string) {
  return createHash("sha256").update(`${pendingId}:${code}`).digest("hex");
}

export function otpMatches(pendingId: string, code: string, stored: string) {
  const next = Buffer.from(hashOtp(pendingId, code));
  const current = Buffer.from(stored);
  return next.length === current.length && timingSafeEqual(next, current);
}

export async function sendSignupOtp(email: string, code: string) {
  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER || "";
  const pass = process.env.SMTP_PASS || "";
  if (!host || !from || !user || !pass) return { delivered: false as const };
  try {
    const socket = await import("node:net").then(({ connect }) => new Promise<import("node:net").Socket>((resolve, reject) => {
      const connection = connect(port, host, () => resolve(connection));
      connection.setTimeout(8000, () => {
        connection.destroy();
        reject(new Error("timeout"));
      });
      connection.on("error", reject);
    }));
    const read = () => new Promise<string>((resolve) => socket.once("data", (chunk) => resolve(String(chunk))));
    const write = async (line: string) => {
      socket.write(`${line}\r\n`);
      return read();
    };
    await read();
    await write(`EHLO localhost`);
    if (port !== 465) await write("STARTTLS");
    await write("AUTH LOGIN");
    await write(Buffer.from(user).toString("base64"));
    await write(Buffer.from(pass).toString("base64"));
    await write(`MAIL FROM:<${from}>`);
    await write(`RCPT TO:<${email}>`);
    await write("DATA");
    socket.write(`From: ${from}\r\nTo: ${email}\r\nSubject: Your verification code\r\n\r\nYour verification code is ${code}. It expires in ${OTP_MINUTES} minutes.\r\n.\r\n`);
    const result = await read();
    socket.end();
    return { delivered: result.startsWith("250") };
  } catch {
    return { delivered: false as const };
  }
}
