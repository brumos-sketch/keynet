/** Explicit projection: never serialize host-only secrets or future RPC fields. */
export function publicBoardingPass<T extends {
  booking_ref: string;
  status: string;
  locker_position: number;
  pickup_code: string | null;
  pickup_time: string | null;
  check_in: string | null;
  check_out: string | null;
  key_name: string | null;
  property_name: string | null;
  kiosk_name: string | null;
  kiosk_address: string | null;
  kiosk_is_24h: boolean | null;
  kiosk_schedule: Record<string, { open: string; close: string } | null> | null;
  kiosk_lat: number | null;
  kiosk_lng: number | null;
}>(row: T) {
  return {
    booking_ref: row.booking_ref,
    status: row.status,
    locker_position: row.locker_position,
    pickup_code: row.pickup_code,
    pickup_time: row.pickup_time,
    check_in: row.check_in,
    check_out: row.check_out,
    key_name: row.key_name,
    property_name: row.property_name,
    kiosk_name: row.kiosk_name,
    kiosk_address: row.kiosk_address,
    kiosk_is_24h: row.kiosk_is_24h,
    kiosk_schedule: row.kiosk_schedule,
    kiosk_lat: row.kiosk_lat,
    kiosk_lng: row.kiosk_lng,
  };
}