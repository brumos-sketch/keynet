import { RULES } from "@/lib/throttle";
import { assertNotLocked, assertRowsNotLocked, clearFailures, readMany, recordFailure } from "@/lib/throttle.server";

/** Resolves a point by access code, blocking an IP after repeated wrong codes. */
export async function guardedResolveKiosk(accessCode: string, ip: string) {
  const key = `login:${ip}`;
  const rows = await assertNotLocked([key]);
  const { resolveKioskByAccessCode } = await import("@/lib/point.server");
  try {
    const kiosk = await resolveKioskByAccessCode(accessCode);
    if (rows.has(key)) await clearFailures([key]);
    return kiosk;
  } catch (err) {
    await recordFailure([[key, RULES.pointLogin]]);
    throw err;
  }
}

/**
 * Validates a key code at a point, blocking after repeated unknown codes.
 * Clearing stale failure rows is returned as `cleanup` so callers can run it alongside other writes.
 */
export async function guardedValidateCode(kioskId: string, code: string, ip: string, adminCode?: string | null) {
  const deviceKey = `code:${kioskId}:${ip}`;
  const pointKey = `code:${kioskId}`;
  const rows = await assertNotLocked([deviceKey, pointKey]);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { runCodeValidation } = await import("@/lib/exchange.server");
  try {
    const result = await runCodeValidation(supabaseAdmin, kioskId, code, adminCode);
    if (rows.has(deviceKey)) await clearFailures([deviceKey]);
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("no encontrado")) {
      await recordFailure([[deviceKey, RULES.codeDevice], [pointKey, RULES.codePoint]]);
    }
    throw err;
  }
}

/** Resolves a locker by its Bearer API key, blocking an IP after repeated bad keys. */
export async function guardedResolveLocker(headers: Headers, ip: string, type: "locker" | "point" = "locker") {
  const key = `apikey:${ip}`;
  const { resolveDeviceByBearer } = await import("@/lib/point.server");
  // The lock read and the key lookup are independent reads; run them together.
  const [rows, lookup] = await Promise.all([
    readMany([key]),
    resolveDeviceByBearer(headers, type).then(
      (kiosk) => ({ ok: true as const, kiosk }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
  ]);
  // A locked IP gets 429 whatever the key, exactly as before.
  assertRowsNotLocked(rows, [key]);
  if (!lookup.ok) {
    await recordFailure([[key, RULES.pointLogin]]);
    throw lookup.error;
  }
  if (rows.has(key)) await clearFailures([key]);
  return lookup.kiosk;
}
