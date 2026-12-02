import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {} }));
import { assertRowsNotLocked, ThrottledError } from "./throttle.server";

const now = new Date("2026-11-25T12:00:00Z");
const locked = (min: number) => ({ failures: 5, locked_until: new Date(now.getTime() + min * 60_000).toISOString(), updated_at: now.toISOString() });

describe("batched lock check", () => {
  it("passes when no row exists", () => {
    expect(() => assertRowsNotLocked(new Map(), ["code:k:ip", "code:k"], now)).not.toThrow();
  });
  it("rejects with the remaining seconds of a locked device", () => {
    const rows = new Map([["code:k:ip", locked(5)]]);
    try { assertRowsNotLocked(rows, ["code:k:ip", "code:k"], now); throw new Error("no lock"); }
    catch (e) { expect(e).toBeInstanceOf(ThrottledError); expect((e as ThrottledError).retryAfter).toBe(300); }
  });
  it("also rejects when only the whole point is locked", () => {
    const rows = new Map([["code:k", locked(15)]]);
    expect(() => assertRowsNotLocked(rows, ["code:k:ip", "code:k"], now)).toThrow(/15 min/);
  });
  it("ignores expired locks", () => {
    const rows = new Map([["apikey:ip", locked(-1)]]);
    expect(() => assertRowsNotLocked(rows, ["apikey:ip"], now)).not.toThrow();
  });
});
