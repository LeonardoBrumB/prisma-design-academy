import "server-only";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { randomBytes, createHash } from "node:crypto";
import { db, hashPassword, checkPassword, type Role } from "./db";

export type User = { id: number; name: string; email: string; role: Role };

// In production the cookie uses the __Host- prefix (HTTPS only, no domain, path /).
const COOKIE = process.env.VERCEL ? "__Host-prisma_sid" : "prisma_sid";
const WEEK = 7 * 24 * 3600;
const now = () => Math.floor(Date.now() / 1000);
// the database stores only the token hash: if it leaks, the sessions are useless
const tokenHash = (t: string) => createHash("sha256").update(t).digest("hex");

export const homeFor = (r: Role) => (r === "student" ? "/student" : r === "teacher" ? "/teacher" : "/admin");

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim().slice(0, 64);
}

/** Records security events (shown in the Security tab of the admin panel). */
export async function logEvent(kind: string, detail = "") {
  try {
    const ip = await clientIp();
    await db().prepare("INSERT INTO security_log (at,kind,detail,ip) VALUES (?,?,?,?)").run(now(), kind, detail.slice(0, 160), ip);
    await db().prepare("DELETE FROM security_log WHERE id < (SELECT MAX(id) FROM security_log) - 300").run();
  } catch {}
}

export async function getUser(): Promise<User | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length !== 64) return null;
  const row = await db()
    .prepare("SELECT u.id,u.name,u.email,u.role FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=? AND s.expires>?")
    .get(tokenHash(token), now()) as User | undefined;
  return row ?? null;
}

export async function requireRole(...roles: Role[]): Promise<User> {
  const u = await getUser();
  if (!u) redirect("/login");
  if (!roles.includes(u.role)) {
    await logEvent("access_denied", `${u.email} (${u.role}) tried to open the ${roles.join("/")} area`);
    redirect(homeFor(u.role));
  }
  return u;
}

// ---- attempt counters (stored in the database, valid on any server) ----
// Login itself is not rate limited; this is only used by the reset-code flow.
const WINDOW = 600; // 10 minutes

export async function currentSessionHash() {
  const t = (await cookies()).get(COOKIE)?.value;
  return t ? tokenHash(t) : "";
}
export const rateLimit = { WINDOW, isBlocked: (k: string[]) => isBlocked(k), fail: (k: string, max: number) => registerFail(k, max) };

async function isBlocked(keys: string[]) {
  for (const k of keys) {
    const r = await db().prepare("SELECT until FROM attempts WHERE key=?").get(k) as { until: number } | undefined;
    if (r && r.until > now()) return true;
  }
  return false;
}
async function registerFail(key: string, max: number) {
  const t = now();
  const r = await db().prepare("SELECT n,first FROM attempts WHERE key=?").get(key) as { n: number; first: number } | undefined;
  if (!r || t - r.first > WINDOW) {
    await db().prepare("INSERT INTO attempts (key,n,first,until) VALUES (?,1,?,0) ON CONFLICT(key) DO UPDATE SET n=1,first=excluded.first,until=0").run(key, t);
  } else {
    const n = r.n + 1;
    await db().prepare("UPDATE attempts SET n=?,until=? WHERE key=?").run(n, n >= max ? t + WINDOW : 0, key);
  }
}

let dummy: string | undefined;

export async function login(email: string, password: string): Promise<{ error?: string; role?: Role }> {
  const key = email.toLowerCase().slice(0, 120);
  const row = await db().prepare("SELECT id,pass,role FROM users WHERE email=?").get(key) as { id: number; pass: string; role: Role } | undefined;
  // same response time whether the e-mail exists or not (so nobody can find out who has an account)
  const ok = row ? checkPassword(password, row.pass) : (checkPassword(password, (dummy ??= hashPassword("x"))), false);
  if (!row || !ok) {
    await logEvent("login_failed", key);
    return { error: "Incorrect e-mail or password." };
  }
  await db().prepare("DELETE FROM sessions WHERE expires<?").run(now());
  const token = randomBytes(32).toString("hex");
  await db().prepare("INSERT INTO sessions (token,user_id,expires) VALUES (?,?,?)").run(tokenHash(token), row.id, now() + WEEK);
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: "lax", secure: !!process.env.VERCEL, path: "/", maxAge: WEEK });
  if (row.role === "admin") await logEvent("admin_login", key);
  return { role: row.role };
}

export async function logout() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await db().prepare("DELETE FROM sessions WHERE token=?").run(tokenHash(token));
  jar.delete(COOKIE);
}
