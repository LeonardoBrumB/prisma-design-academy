import "server-only";
import { createClient, type Client, type InValue } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { scryptSync, randomBytes, timingSafeEqual } from "node:crypto";

// Dados FICTIONAL, for portfolio demonstration only.
// Local: file data/prisma.db. On Vercel: Turso database (TURSO_DATABASE_URL and TURSO_AUTH_TOKEN).
export type Role = "student" | "teacher" | "admin";

export function hashPassword(pw: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(pw, salt, 32).toString("hex")}`;
}
export function checkPassword(pw: string, stored: string) {
  const [salt, hash] = stored.split(":");
  const a = Buffer.from(hash, "hex");
  const b = scryptSync(pw, salt, 32);
  return a.length === b.length && timingSafeEqual(a, b);
}

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, pass TEXT NOT NULL, role TEXT NOT NULL CHECK (role IN ('student','teacher','admin')), created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS courses (id INTEGER PRIMARY KEY, slug TEXT NOT NULL UNIQUE, title TEXT NOT NULL, summary TEXT NOT NULL, tone TEXT NOT NULL DEFAULT 'pink', hours INTEGER NOT NULL DEFAULT 120)`,
  `CREATE TABLE IF NOT EXISTS lessons (id INTEGER PRIMARY KEY, course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE, teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, title TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', video_url TEXT NOT NULL DEFAULT '', published INTEGER NOT NULL DEFAULT 0, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS likes (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE, PRIMARY KEY (user_id, lesson_id))`,
  `CREATE TABLE IF NOT EXISTS ratings (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE, stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5), PRIMARY KEY (user_id, lesson_id))`,
  `CREATE TABLE IF NOT EXISTS comments (id INTEGER PRIMARY KEY, lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, body TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS enrollments (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL, phone TEXT NOT NULL DEFAULT '', course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
  `CREATE TABLE IF NOT EXISTS attempts (key TEXT PRIMARY KEY, n INTEGER NOT NULL, first INTEGER NOT NULL, until INTEGER NOT NULL DEFAULT 0)`,
  `CREATE TABLE IF NOT EXISTS security_log (id INTEGER PRIMARY KEY, at INTEGER NOT NULL, kind TEXT NOT NULL, detail TEXT NOT NULL DEFAULT '', ip TEXT NOT NULL DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS password_resets (email TEXT PRIMARY KEY, code_hash TEXT NOT NULL, expires INTEGER NOT NULL, tries INTEGER NOT NULL DEFAULT 0)`,
];
const TABLES = ["password_resets", "attempts", "sessions", "likes", "ratings", "comments", "enrollments", "lessons", "courses", "users"];

const g = globalThis as unknown as { __client?: Client; __ready?: Promise<Client> };

async function init(): Promise<Client> {
  // in production the site refuses to start without the database variables (it never falls back to a local file)
  if (process.env.VERCEL && (!process.env.TURSO_DATABASE_URL || !process.env.TURSO_AUTH_TOKEN || !process.env.CRON_SECRET)) {
    throw new Error("Missing environment variables: TURSO_DATABASE_URL, TURSO_AUTH_TOKEN and CRON_SECRET.");
  }
  if (!process.env.TURSO_DATABASE_URL) mkdirSync("data", { recursive: true });
  const client = createClient({
    url: process.env.TURSO_DATABASE_URL || "file:data/prisma.db",
    authToken: process.env.TURSO_AUTH_TOKEN,
  });
  g.__client = client;
  await client.execute("PRAGMA foreign_keys = ON");
  await client.batch(SCHEMA, "write");
  const n = Number((await client.execute("SELECT COUNT(*) c FROM users")).rows[0].c);
  if (n === 0) {
    try { await seed(client); } catch (e) {
      // another serverless instance seeded first (the batch is atomic): fine if data exists now
      const again = Number((await client.execute("SELECT COUNT(*) c FROM users")).rows[0].c);
      if (again === 0) throw e;
    }
  }
  // the old sample video host stopped serving files: move existing demo lessons to the new one
  await client.execute({ sql: "UPDATE lessons SET video_url=? WHERE video_url LIKE '%commondatastorage%'", args: [VIDEO] });
  return client;
}
const ready = () => (g.__ready ??= init());

// plain objects, so they can be passed to client components
function rowsOf(r: { columns: string[]; rows: Record<string, unknown>[] }) {
  return r.rows.map((row) => Object.fromEntries(r.columns.map((c) => [c, row[c]])));
}

type Params = InValue[];
const wrap = () => ({
  prepare(sql: string) {
    return {
      all: async (...a: Params) => rowsOf(await (await ready()).execute({ sql, args: a })) as unknown[],
      get: async (...a: Params) => rowsOf(await (await ready()).execute({ sql, args: a }))[0] as unknown,
      run: async (...a: Params) => { await (await ready()).execute({ sql, args: a }); },
    };
  },
});
const w = wrap();
export function db() { return w; }

/** Row limit per table, so the demo does not fill up with junk. */
export async function atLimit(table: "comments" | "lessons" | "users" | "courses" | "enrollments", max: number) {
  const r = await (await ready()).execute(`SELECT COUNT(*) c FROM ${table}`);
  return Number(r.rows[0].c) >= max;
}

/** Deletes everything and recreates the demo data. */
export async function resetDemo() {
  const c = await ready();
  await c.batch(TABLES.map((t) => `DELETE FROM ${t}`), "write");
  await seed(c);
}

const VIDEO = "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4";

async function seed(c: Client) {
  const pw = hashPassword("demo1234");
  const stmts: { sql: string; args: InValue[] }[] = [];
  const add = (sql: string, ...args: InValue[]) => stmts.push({ sql, args });
  const U = "INSERT INTO users (name,email,pass,role) VALUES (?,?,?,?)";
  add(U, "Marina Duarte", "admin@prisma.demo", pw, "admin");
  add(U, "Prof. Caio Menezes", "teacher@prisma.demo", pw, "teacher");
  add(U, "Prof. Lia Tavares", "lia@prisma.demo", pw, "teacher");
  add(U, "Demo Student", "student@prisma.demo", pw, "student");
  add(U, "Bia Rocha", "bia@prisma.demo", pw, "student");
  add(U, "Theo Campos", "theo@prisma.demo", pw, "student");

  const C = "INSERT INTO courses (slug,title,summary,tone,hours) VALUES (?,?,?,?,?)";
  add(C, "graphic-design", "Graphic Design", "Composition, typography and visual identity, from rough sketch to final piece.", "pink", 60);
  add(C, "ux-ui", "UX/UI Design", "User research, information architecture and interfaces that actually work.", "blue", 72);
  add(C, "motion", "Motion Design", "Animation principles, rhythm and storytelling in motion.", "sand", 48);
  add(C, "branding", "Branding & Strategy", "Positioning, naming and brand systems that hold up over time.", "pink", 54);
  add(C, "product-design", "Product Design", "From problem to prototype: form, use and materials.", "blue", 66);

  const L = "INSERT INTO lessons (course_id,teacher_id,title,description,video_url,published) VALUES (?,?,?,?,?,?)";
  add(L, 1, 2, "Grid and hierarchy: where the eye starts", "How to organize a page so it guides the reading without the reader noticing.", VIDEO, 1);
  add(L, 1, 2, "Typography in real use", "Type pairings, scale and vertical rhythm applied to a real case.", VIDEO, 1);
  add(L, 2, 3, "Quick research with users", "Three research methods that fit inside one week of a project.", VIDEO, 1);
  add(L, 2, 3, "From wireframe to clickable prototype", "A complete sign-up flow, tested with real people.", VIDEO, 1);
  add(L, 3, 3, "The 12 principles of animation in interfaces", "Anticipation, follow-through and easing explained with short examples.", VIDEO, 1);
  add(L, 4, 2, "Positioning in one sentence", "How to turn a strategy into a clear promise for the brand.", VIDEO, 1);
  add(L, 3, 3, "Draft: transitions between screens", "Lesson still under review, hidden from students.", VIDEO, 0);

  add("INSERT INTO likes VALUES (4,1),(5,1),(6,1),(4,3),(5,3),(5,5)");
  add("INSERT INTO ratings VALUES (4,1,5),(5,1,4),(6,1,5),(4,3,5),(5,3,4),(5,5,5)");
  const CM = "INSERT INTO comments (lesson_id,user_id,body) VALUES (?,?,?)";
  add(CM, 1, 5, "The part about hierarchy through size contrast changed my portfolio.");
  add(CM, 1, 6, "Could this lesson come with an exercise at the end?");
  add(CM, 3, 4, "Very direct. I'll apply the three methods to my capstone project.");
  await c.batch(stmts, "write");
}
