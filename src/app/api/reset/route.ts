import { timingSafeEqual } from "node:crypto";
import { resetDemo } from "@/lib/db";

export const dynamic = "force-dynamic";

function authorized(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const a = Buffer.from(req.headers.get("authorization") ?? "");
  const b = Buffer.from(`Bearer ${secret}`);
  return a.length === b.length && timingSafeEqual(a, b);
}

// Called every day by Vercel (cron). Deletes what visitors created and recreates the demo data.
export async function GET(req: Request) {
  if (!authorized(req)) return new Response("Unauthorized", { status: 401 });
  await resetDemo();
  return Response.json({ ok: true });
}
