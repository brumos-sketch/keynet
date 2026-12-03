import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { publicBoardingPass } from "./boarding-pass-public";

let db: PGlite;
beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
    CREATE TYPE public.app_role AS ENUM ('admin','host');
    CREATE TABLE kiosks(id uuid, name text, address text, is_24h boolean, schedule jsonb, lat double precision, lng double precision);
    CREATE TABLE keys(id uuid, kiosk_id uuid, name text, property_name text, deposit_code text);
    CREATE TABLE key_exchanges(key_id uuid, kiosk_id uuid, booking_ref text, status text, locker_position integer, deposit_code text, pickup_code text, pickup_time text, check_in date, check_out date);
    CREATE TABLE access_codes(id uuid, key_id uuid, status text, code text, time_from time, valid_from date, valid_to date);
    CREATE TABLE waitlist(address text);
    GRANT ALL ON waitlist TO anon,authenticated,service_role;
    ALTER TABLE waitlist ENABLE ROW LEVEL SECURITY;
    CREATE POLICY waitlist_insert_any ON waitlist FOR INSERT TO anon,authenticated WITH CHECK(true);
    CREATE FUNCTION is_admin() RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE POLICY waitlist_admin_all ON waitlist FOR ALL TO authenticated USING(is_admin()) WITH CHECK(is_admin());
    CREATE FUNCTION has_role(uuid,app_role) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
    CREATE FUNCTION my_host_id() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION my_associate_id() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION my_kiosk_id() RETURNS uuid LANGUAGE sql AS $$ SELECT NULL::uuid $$;
    CREATE FUNCTION expire_one_use_exchanges() RETURNS void LANGUAGE sql AS $$ SELECT $$;
    CREATE FUNCTION handle_new_user() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    CREATE FUNCTION invalidate_changed_point_type() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    CREATE FUNCTION update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RETURN NEW; END $$;
    INSERT INTO keys VALUES('00000000-0000-4000-8000-000000000001',NULL,'Test',NULL,'123456');
    INSERT INTO key_exchanges VALUES('00000000-0000-4000-8000-000000000001',NULL,'ABC-123','deposited',1,'123456','654321',NULL,NULL,NULL);
    INSERT INTO access_codes VALUES('00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000001','active','987654',NULL,NULL,NULL);
  `);
  await db.exec(readFileSync(new URL("../../drizzle/migrations/0015_harden_public_security.sql", import.meta.url), "utf8"));
}, 30000);
afterAll(async () => { await db?.close(); });

describe("public security boundaries", () => {
  it.each([['ABC-123', '654321'], ['00000000-0000-4000-8000-000000000002', '987654']])("public pass %s never exposes the host deposit code", async (ref, pickup) => {
    const result = await db.query<{ deposit_code: string | null; pickup_code: string }>("SELECT deposit_code,pickup_code FROM boarding_pass($1)", [ref]);
    expect(result.rows[0]?.deposit_code).toBeNull();
    expect(result.rows[0]?.pickup_code).toBe(pickup);
  });
  it.each(['expire_one_use_exchanges()', 'handle_new_user()', 'invalidate_changed_point_type()', 'update_updated_at_column()'])("%s denies public and signed-in execution", async (signature) => {
    const result = await db.query<{ anon: boolean; user: boolean; service: boolean }>("SELECT has_function_privilege('anon',$1,'EXECUTE') AS anon, has_function_privilege('authenticated',$1,'EXECUTE') AS user, has_function_privilege('service_role',$1,'EXECUTE') AS service", [signature]);
    expect(result.rows[0]).toEqual({ anon: false, user: false, service: true });
  });
  it("role checks remain accessible to signed-in users, not anonymous callers", async () => {
    const result = await db.query<{ anon: boolean; user: boolean }>("SELECT has_function_privilege('anon','is_admin()','EXECUTE') AS anon,has_function_privilege('authenticated','is_admin()','EXECUTE') AS user");
    expect(result.rows[0]).toEqual({ anon: false, user: true });
  });
  it("waitlist denies direct anonymous writes and preserves service submissions", async () => {
    await db.exec("SET ROLE anon");
    await expect(db.exec("INSERT INTO waitlist VALUES('Test')")).rejects.toThrow();
    await db.exec("RESET ROLE; SET ROLE authenticated");
    await expect(db.exec("INSERT INTO waitlist VALUES('Test')")).rejects.toThrow();
    await db.exec("RESET ROLE; SET ROLE service_role");
    // The real service role bypasses RLS; check its required INSERT grant here.
    const result = await db.query<{ allowed: boolean }>("SELECT has_table_privilege('service_role','waitlist','INSERT') AS allowed");
    expect(result.rows[0]?.allowed).toBe(true);
    await db.exec("RESET ROLE");
  });
  it("server projection excludes deposit_code and unrecognized secret fields", () => {
    const pass = publicBoardingPass({ booking_ref: 'ABC-123', status: 'deposited', locker_position: 1,
      pickup_code: '654321', pickup_time: null, check_in: null, check_out: null,
      key_name: 'Test', property_name: null, kiosk_name: null, kiosk_address: null,
      kiosk_is_24h: null, kiosk_schedule: null, kiosk_lat: null, kiosk_lng: null,
      deposit_code: '123456', api_key_hash: 'secret' });
    expect(pass).not.toHaveProperty('deposit_code');
    expect(pass).not.toHaveProperty('api_key_hash');
    expect(pass.pickup_code).toBe('654321');
  });
});