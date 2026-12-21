"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomInt, createHash, timingSafeEqual } from "node:crypto";
import { db, atLimit, hashPassword, checkPassword, type Role } from "./db";
import { getUser, requireRole, login, logout, homeFor, logEvent, clientIp, currentSessionHash, rateLimit } from "./auth";

export type FormState = { error?: string; ok?: string; code?: string; values?: Record<string, string> } | undefined;
// strips control and invisible characters (used to hide malicious text)
const INVISIBLE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;
const s = (f: FormData, k: string, max = 500) => String(f.get(k) ?? "").replace(INVISIBLE, "").trim().slice(0, max);
// blocks HTML markup and script schemes hidden in text
const hasMarkup = (t: string) => /<\s*\/?\s*[a-z!?]|javascript\s*:|data\s*:\s*text\/html|on[a-z]+\s*=/i.test(t);
const MARKUP = { error: "That text has characters that are not allowed (like < or >). Please write plain text only." };
const EMAIL = /^[^@\s<>"']+@[^@\s<>"']+\.[^@\s<>"']+$/;

// Public demo: only YouTube links or the sample video are accepted.
const VIDEO_HOSTS = ["youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com", "commondatastorage.googleapis.com", "interactive-examples.mdn.mozilla.net"];
const validVideo = (u: string) => { try { const x = new URL(u); return x.protocol === "https:" && VIDEO_HOSTS.includes(x.hostname); } catch { return false; } };

const hasLink = (t: string) => /https?:\/\/|www\.|\.(com|net|org|br|io|xyz|ru)\b/i.test(t);
const FULL = { error: "The demo has reached its item limit. It resets every day." };

export async function loginAction(_: FormState, f: FormData): Promise<FormState> {
  const email = s(f, "email", 120), pw = String(f.get("password") ?? "").slice(0, 200);
  if (!email || !pw) return { error: "Enter your e-mail and password." };
  const r = await login(email, pw);
  if (r.error || !r.role) return { error: r.error };
  redirect(homeFor(r.role));
}
export async function logoutAction() { await logout(); redirect("/"); }

// ---------- password: change and reset ----------
const LOCKED = "The original demo accounts keep a fixed password for every visitor. Ask an admin to create a new user (for example test@prisma.demo) to try changing a password.";
const codeHash = (email: string, code: string) => createHash("sha256").update(`${email}:${code}`).digest("hex");
const nowS = () => Math.floor(Date.now() / 1000);

export async function changePassword(_: FormState, f: FormData): Promise<FormState> {
  const u = await getUser();
  if (!u) redirect("/login");
  const cur = String(f.get("current") ?? "").slice(0, 200), next = String(f.get("next") ?? ""), again = String(f.get("again") ?? "");
  if (u.id <= 6) return { error: LOCKED };
  if (next.length < 10 || next.length > 200) return { error: "The new password must be 10 to 200 characters long." };
  if (next !== again) return { error: "The confirmation does not match the new password." };
  if (next === cur) return { error: "The new password must be different from the current one." };
  const row = await db().prepare("SELECT pass FROM users WHERE id=?").get(u.id) as { pass: string } | undefined;
  if (!row || !checkPassword(cur, row.pass)) {
    await logEvent("password_change_failed", u.email);
    return { error: "The current password is incorrect." };
  }
  await db().prepare("UPDATE users SET pass=? WHERE id=?").run(hashPassword(next), u.id);
  await db().prepare("DELETE FROM sessions WHERE user_id=? AND token<>?").run(u.id, await currentSessionHash()); // signs out other devices
  await logEvent("password_changed", u.email);
  return { ok: "Password changed. Your other signed-in devices were signed out." };
}

export async function requestReset(_: FormState, f: FormData): Promise<FormState> {
  const email = s(f, "email", 120).toLowerCase();
  if (!EMAIL.test(email)) return { error: "Enter a valid e-mail." };
  const ipKey = [`r:${await clientIp()}`];
  if (await rateLimit.isBlocked(ipKey)) return { error: "Too many requests. Please wait 10 minutes." };
  await rateLimit.fail(ipKey[0], 30);
  const generic = "If this e-mail has an account, we sent a 6-digit code. It is valid for 15 minutes.";
  const user = await db().prepare("SELECT id FROM users WHERE email=?").get(email) as { id: number } | undefined;
  if (!user || user.id <= 6) { await logEvent("reset_requested", email); return { ok: generic, values: { email } }; }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db().prepare("INSERT INTO password_resets (email,code_hash,expires,tries) VALUES (?,?,?,0) ON CONFLICT(email) DO UPDATE SET code_hash=excluded.code_hash,expires=excluded.expires,tries=0").run(email, codeHash(email, code), nowS() + 900);
  await logEvent("reset_requested", email);
  const key = process.env.RESEND_API_KEY, from = process.env.RESET_FROM;
  if (key && from) {
    await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to: [email], subject: "Your password reset code", text: `Your code: ${code}\nIt is valid for 15 minutes. If this was not you, ignore this e-mail.` }) }).catch(() => {});
    return { ok: generic, values: { email } };
  }
  // no e-mail service (demo): the code is shown on screen only for @prisma.demo accounts, which are fictional
  return email.endsWith("@prisma.demo") ? { ok: generic, code, values: { email } } : { ok: generic, values: { email } };
}

export async function confirmReset(_: FormState, f: FormData): Promise<FormState> {
  const email = s(f, "email", 120).toLowerCase(), code = s(f, "code", 6), next = String(f.get("next") ?? "");
  if (!/^\d{6}$/.test(code)) return { error: "The code has 6 digits.", values: { email } };
  if (next.length < 10 || next.length > 200) return { error: "The new password must be 10 to 200 characters long.", values: { email } };
  const ipKey = [`x:${await clientIp()}`];
  if (await rateLimit.isBlocked(ipKey)) return { error: "Too many attempts. Please wait 10 minutes.", values: { email } };
  const r = await db().prepare("SELECT code_hash,expires,tries FROM password_resets WHERE email=?").get(email) as { code_hash: string; expires: number; tries: number } | undefined;
  const bad = async () => {
    await rateLimit.fail(ipKey[0], 30);
    if (r) { if (r.tries + 1 >= 5) await db().prepare("DELETE FROM password_resets WHERE email=?").run(email); else await db().prepare("UPDATE password_resets SET tries=tries+1 WHERE email=?").run(email); }
    await logEvent("reset_failed", email);
    return { error: "Invalid or expired code. Please request a new one.", values: { email } } as FormState;
  };
  if (!r || r.expires < nowS()) return bad();
  const a = Buffer.from(r.code_hash, "hex"), b = Buffer.from(codeHash(email, code), "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) return bad();
  const user = await db().prepare("SELECT id FROM users WHERE email=?").get(email) as { id: number } | undefined;
  if (!user || user.id <= 6) return bad();
  await db().prepare("UPDATE users SET pass=? WHERE id=?").run(hashPassword(next), user.id);
  await db().prepare("DELETE FROM password_resets WHERE email=?").run(email); // single-use code
  await db().prepare("DELETE FROM sessions WHERE user_id=?").run(user.id);
  await logEvent("password_reset", email);
  return { ok: "Password reset! You can now sign in with your new password.", values: { email } };
}

export async function enrollAction(_: FormState, f: FormData): Promise<FormState> {
  const name = s(f, "name", 100), email = s(f, "email", 120), phone = s(f, "phone", 30), course = Number(f.get("course"));
  if (name.length < 3) return { error: "Enter your full name." };
  if (hasMarkup(name) || hasMarkup(phone)) { await logEvent("text_blocked", "enrollment"); return MARKUP; }
  if (!EMAIL.test(email)) return { error: "Enter a valid e-mail." };
  if (!(await db().prepare("SELECT 1 FROM courses WHERE id=?").get(course))) return { error: "Choose a course." };
  if (await atLimit("enrollments", 60)) return FULL;
  await db().prepare("INSERT INTO enrollments (name,email,phone,course_id) VALUES (?,?,?,?)").run(name, email, phone, course);
  revalidatePath("/admin");
  return { ok: "Enrollment request received! Our team will e-mail you within 2 business days." };
}

// ---------- student ----------
async function visibleLesson(id: number) {
  return db().prepare("SELECT id FROM lessons WHERE id=? AND published=1").get(id);
}
export async function toggleLike(lessonId: number) {
  const u = await requireRole("student");
  if (!(await visibleLesson(lessonId))) return;
  const has = await db().prepare("SELECT 1 FROM likes WHERE user_id=? AND lesson_id=?").get(u.id, lessonId);
  if (has) await db().prepare("DELETE FROM likes WHERE user_id=? AND lesson_id=?").run(u.id, lessonId);
  else await db().prepare("INSERT INTO likes VALUES (?,?)").run(u.id, lessonId);
  revalidatePath(`/student/lesson/${lessonId}`);
}
export async function rateLesson(lessonId: number, stars: number) {
  const u = await requireRole("student");
  if (!(await visibleLesson(lessonId)) || !Number.isInteger(stars) || stars < 1 || stars > 5) return;
  await db().prepare("INSERT INTO ratings VALUES (?,?,?) ON CONFLICT(user_id,lesson_id) DO UPDATE SET stars=excluded.stars").run(u.id, lessonId, stars);
  revalidatePath(`/student/lesson/${lessonId}`);
}
export async function addComment(lessonId: number, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireRole("student");
  const body = s(f, "body", 300);
  if (body.length < 2) return { error: "Write a comment." };
  if (hasMarkup(body)) { await logEvent("text_blocked", `comment by ${u.email}`); return MARKUP; }
  if (hasLink(body)) return { error: "In this demo, comments cannot contain links." };
  if (!(await visibleLesson(lessonId))) return { error: "Lesson unavailable." };
  if (await atLimit("comments", 150)) return FULL;
  await db().prepare("INSERT INTO comments (lesson_id,user_id,body) VALUES (?,?,?)").run(lessonId, u.id, body);
  revalidatePath(`/student/lesson/${lessonId}`);
  return { ok: "Comment posted." };
}
export async function deleteComment(id: number) {
  const u = await getUser();
  if (!u) return;
  const c = await db().prepare("SELECT user_id,lesson_id FROM comments WHERE id=?").get(id) as { user_id: number; lesson_id: number } | undefined;
  if (!c || (u.role !== "admin" && c.user_id !== u.id)) return;
  await db().prepare("DELETE FROM comments WHERE id=?").run(id);
  revalidatePath(`/student/lesson/${c.lesson_id}`);
  revalidatePath("/admin");
}

// ---------- teacher and admin ----------
export async function saveLesson(id: number | null, _: FormState, f: FormData): Promise<FormState> {
  const u = await requireRole("teacher", "admin");
  const title = s(f, "title", 120), description = s(f, "description", 400), video = s(f, "video", 400), course = Number(f.get("course"));
  const published = f.get("published") === "on" ? 1 : 0;
  const bad = (error: string): FormState => ({ error, values: { title, description, video, course: String(course || ""), published: String(published) } });
  if (title.length < 3) return bad("Give the lesson a title.");
  if (hasMarkup(title) || hasMarkup(description)) { await logEvent("text_blocked", `lesson by ${u.email}`); return bad(MARKUP.error); }
  if (hasLink(title) || hasLink(description)) return bad("Title and description cannot contain links.");
  if (!validVideo(video)) return bad("In this demo, use a YouTube link (https://youtube.com/...).");
  if (!(await db().prepare("SELECT 1 FROM courses WHERE id=?").get(course))) return bad("Choose the course.");
  if (id) {
    const l = await db().prepare("SELECT teacher_id FROM lessons WHERE id=?").get(id) as { teacher_id: number } | undefined;
    if (!l || (u.role !== "admin" && l.teacher_id !== u.id)) return { error: "You cannot edit this lesson." };
    await db().prepare("UPDATE lessons SET course_id=?,title=?,description=?,video_url=?,published=? WHERE id=?").run(course, title, description, video, published, id);
  } else {
    if (await atLimit("lessons", 25)) return FULL;
    await db().prepare("INSERT INTO lessons (course_id,teacher_id,title,description,video_url,published) VALUES (?,?,?,?,?,?)").run(course, u.id, title, description, video, published);
  }
  revalidatePath("/teacher"); revalidatePath("/student"); revalidatePath("/admin");
  redirect(u.role === "admin" ? "/admin?tab=lessons" : "/teacher");
}
export async function setPublished(id: number, value: boolean) {
  const u = await requireRole("teacher", "admin");
  const l = await db().prepare("SELECT teacher_id FROM lessons WHERE id=?").get(id) as { teacher_id: number } | undefined;
  if (!l || (u.role !== "admin" && l.teacher_id !== u.id)) return;
  await db().prepare("UPDATE lessons SET published=? WHERE id=?").run(value ? 1 : 0, id);
  revalidatePath("/teacher"); revalidatePath("/student"); revalidatePath("/admin");
}
async function removeLesson(id: number) {
  for (const t of ["likes", "ratings", "comments"]) await db().prepare(`DELETE FROM ${t} WHERE lesson_id=?`).run(id);
  await db().prepare("DELETE FROM lessons WHERE id=?").run(id);
}
export async function deleteLesson(id: number) {
  const u = await requireRole("teacher", "admin");
  const l = await db().prepare("SELECT teacher_id FROM lessons WHERE id=?").get(id) as { teacher_id: number } | undefined;
  if (!l || (u.role !== "admin" && l.teacher_id !== u.id)) return;
  await removeLesson(id);
  revalidatePath("/teacher"); revalidatePath("/student"); revalidatePath("/admin");
}

// ---------- admin ----------
export async function createUser(_: FormState, f: FormData): Promise<FormState> {
  await requireRole("admin");
  const name = s(f, "name", 100), email = s(f, "email", 120).toLowerCase(), pw = String(f.get("password") ?? ""), role = s(f, "role", 20) as Role;
  if (name.length < 3) return { error: "Enter the name." };
  if (hasMarkup(name)) return MARKUP;
  if (!EMAIL.test(email)) return { error: "Invalid e-mail." };
  if (pw.length < 10 || pw.length > 200) return { error: "The password must be 10 to 200 characters long." };
  if (!["student", "teacher", "admin"].includes(role)) return { error: "Choose the access type." };
  if (await db().prepare("SELECT 1 FROM users WHERE email=?").get(email)) return { error: "A user with this e-mail already exists." };
  if (await atLimit("users", 30)) return FULL;
  await db().prepare("INSERT INTO users (name,email,pass,role) VALUES (?,?,?,?)").run(name, email, hashPassword(pw), role);
  revalidatePath("/admin");
  return { ok: "User created." };
}
export async function deleteUser(id: number) {
  const u = await requireRole("admin");
  if (id === u.id || id <= 6) return; // the original demo accounts cannot be removed
  const own = await db().prepare("SELECT id FROM lessons WHERE teacher_id=?").all(id) as { id: number }[];
  for (const l of own) await removeLesson(l.id);
  for (const t of ["likes", "ratings", "comments", "sessions"]) await db().prepare(`DELETE FROM ${t} WHERE user_id=?`).run(id);
  await db().prepare("DELETE FROM users WHERE id=?").run(id);
  revalidatePath("/admin");
}
export async function createCourse(_: FormState, f: FormData): Promise<FormState> {
  await requireRole("admin");
  const title = s(f, "title", 80), summary = s(f, "summary", 240), tone = s(f, "tone", 10), hours = Number(f.get("hours")) || 40;
  if (title.length < 3 || summary.length < 5) return { error: "Fill in the title and description." };
  if (hasMarkup(title) || hasMarkup(summary)) return MARKUP;
  if (!["pink", "blue", "sand"].includes(tone)) return { error: "Choose a color." };
  const slug = title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || `course-${Date.now()}`;
  if (await db().prepare("SELECT 1 FROM courses WHERE slug=?").get(slug)) return { error: "A course with this name already exists." };
  if (await atLimit("courses", 12)) return FULL;
  await db().prepare("INSERT INTO courses (slug,title,summary,tone,hours) VALUES (?,?,?,?,?)").run(slug, title, summary, tone, Math.min(Math.max(hours, 4), 400));
  revalidatePath("/admin"); revalidatePath("/");
  return { ok: "Course created." };
}
export async function deleteCourse(id: number) {
  await requireRole("admin");
  const ls = await db().prepare("SELECT id FROM lessons WHERE course_id=?").all(id) as { id: number }[];
  for (const l of ls) await removeLesson(l.id);
  await db().prepare("DELETE FROM enrollments WHERE course_id=?").run(id);
  await db().prepare("DELETE FROM courses WHERE id=?").run(id);
  revalidatePath("/admin"); revalidatePath("/");
}
