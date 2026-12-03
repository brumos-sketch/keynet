CREATE OR REPLACE FUNCTION public.boarding_pass(_ref text)
RETURNS TABLE(booking_ref text, status text, locker_position integer, deposit_code text, pickup_code text, pickup_time text, check_in date, check_out date, key_name text, property_name text, kiosk_name text, kiosk_address text, kiosk_is_24h boolean, kiosk_schedule jsonb, kiosk_lat double precision, kiosk_lng double precision)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT e.booking_ref, e.status, e.locker_position, NULL::text, e.pickup_code,
        e.pickup_time, e.check_in, e.check_out, k.name, k.property_name,
        ki.name, ki.address, ki.is_24h, ki.schedule, ki.lat, ki.lng
 FROM public.key_exchanges e
 LEFT JOIN public.keys k ON k.id=e.key_id
 LEFT JOIN public.kiosks ki ON ki.id=e.kiosk_id
 WHERE upper(replace(e.booking_ref,'-',''))=upper(replace(trim(_ref),'-',''))
 UNION ALL
 SELECT ac.id::text, CASE WHEN ac.status='active' THEN 'deposited' ELSE 'completed' END,
        NULL::integer, NULL::text, ac.code, ac.time_from::text, ac.valid_from, ac.valid_to,
        k.name, k.property_name, ki.name, ki.address, ki.is_24h, ki.schedule, ki.lat, ki.lng
 FROM public.access_codes ac
 LEFT JOIN public.keys k ON k.id=ac.key_id
 LEFT JOIN public.kiosks ki ON ki.id=k.kiosk_id
 WHERE ac.id::text=trim(_ref)
 LIMIT 1;
$$;
COMMENT ON FUNCTION public.boarding_pass(text) IS 'Public guest data only; legacy deposit_code output always NULL to preserve response compatibility without exposing host credentials.';
REVOKE EXECUTE ON FUNCTION public.expire_one_use_exchanges(), public.handle_new_user(), public.invalidate_changed_point_type(), public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.expire_one_use_exchanges(), public.handle_new_user(), public.invalidate_changed_point_type(), public.update_updated_at_column() TO service_role;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid,public.app_role), public.is_admin(), public.my_associate_id(), public.my_host_id(), public.my_kiosk_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid,public.app_role), public.is_admin(), public.my_associate_id(), public.my_host_id(), public.my_kiosk_id() TO authenticated, service_role;
DROP POLICY IF EXISTS waitlist_insert_any ON public.waitlist;
REVOKE INSERT ON TABLE public.waitlist FROM PUBLIC, anon;
GRANT ALL ON TABLE public.waitlist TO service_role;