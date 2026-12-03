import { cookies } from "next/headers";
import { readDb, updateDb } from "./db";
import { newToken } from "./hash";
import type { Role, Session } from "./types";

export const COOKIE = "chl_session";

export async function createSession(userId: string, role: Role) {
  const session: Session = {
    token: newToken(),
    userId,
    role,
    createdAt: new Date().toISOString(),
  };
  await updateDb((db) => {
    db.sessions.push(session);
  });
  const jar = await cookies();
  jar.set(COOKIE, session.token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return session;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    await updateDb((db) => {
      db.sessions = db.sessions.filter((s) => s.token !== token);
    });
  }
  jar.delete(COOKIE);
}

export async function getSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  return readDb().sessions.find((s) => s.token === token) ?? null;
}

export async function requireCustomer() {
  const session = await getSession();
  if (!session || session.role !== "customer") return null;
  const customer = readDb().customers.find((c) => c.id === session.userId);
  if (!customer || customer.blocked) return null;
  return customer;
}

export async function requirePartner() {
  const session = await getSession();
  if (!session || session.role !== "partner") return null;
  const db = readDb();
  const partner = db.partners.find((p) => p.id === session.userId);
  if (!partner) return null;
  const vendor = db.vendors.find((v) => v.id === partner.vendorId);
  if (!vendor || partner.blacklisted || vendor.blacklisted) return null;
  return { partner, vendor };
}

export async function requireAdmin() {
  const session = await getSession();
  if (!session || (session.role !== "admin" && session.role !== "super_admin")) return null;
  const db = readDb();
  return db.admin.id === session.userId ? db.admin : null;
}

export async function requireSuperAdmin() {
  const session = await getSession();
  if (!session || session.role !== "super_admin") return null;
  const db = readDb();
  return db.admin.id === session.userId ? db.admin : null;
}
