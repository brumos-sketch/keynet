import { lockedSeconds, nextFailure, type ThrottleRule, type ThrottleState } from "@/lib/throttle";

export class ThrottledError extends Error {
  constructor(public retryAfter: number) {
    const min = Math.ceil(retryAfter / 60);
    super(`Demasiados intentos fallidos. Probá de nuevo en ${min} min`);
    this.name = "ThrottledError";
  }
}

async function admin() {
  return (await import("@/integrations/supabase/client.server")).supabaseAdmin;
}

async function read(key: string): Promise<ThrottleState | null> {
  const db = await admin();
  const { data } = await db.from("security_throttle").select("failures, locked_until, updated_at").eq("key", key).maybeSingle();
  return data ?? null;
}

/** Reads several throttle rows in one query. */
export async function readMany(keys: string[]): Promise<Map<string, ThrottleState>> {
  const db = await admin();
  const { data } = await db.from("security_throttle").select("key, failures, locked_until, updated_at").in("key", keys);
  const map = new Map<string, ThrottleState>();
  for (const row of data ?? []) map.set(row.key, row);
  return map;
}

/** Throws ThrottledError when any key in the already-read rows is locked (checked in key order). */
export function assertRowsNotLocked(rows: Map<string, ThrottleState>, keys: string[], now = new Date()) {
  for (const key of keys) {
    const s = lockedSeconds(rows.get(key) ?? null, now);
    if (s > 0) throw new ThrottledError(s);
  }
}

/** Throws ThrottledError when any key is currently locked. Returns the rows read. */
export async function assertNotLocked(keys: string[]) {
  const rows = await readMany(keys);
  assertRowsNotLocked(rows, keys);
  return rows;
}

export async function recordFailure(entries: Array<[string, ThrottleRule]>) {
  const db = await admin();
  const now = new Date();
  for (const [key, rule] of entries) {
    const next = nextFailure(await read(key), rule, now);
    await db.from("security_throttle").upsert({ key, ...next });
  }
}

export async function clearFailures(keys: string[]) {
  if (keys.length === 0) return;
  const db = await admin();
  await db.from("security_throttle").delete().in("key", keys);
}

export function clientIp(headers: Headers): string {
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headers.get("x-real-ip") ??
    "unknown"
  );
}
