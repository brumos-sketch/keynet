CREATE TABLE public.point_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  host_id uuid REFERENCES public.hosts(id) ON DELETE SET NULL,
  address text NOT NULL,
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  nearest_kiosk_id uuid REFERENCES public.kiosks(id) ON DELETE SET NULL,
  nearest_km double precision,
  status text NOT NULL DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.point_requests TO authenticated;
GRANT ALL ON public.point_requests TO service_role;
ALTER TABLE public.point_requests ENABLE ROW LEVEL SECURITY;
CREATE INDEX point_requests_user_created_idx ON public.point_requests (user_id, created_at DESC);
CREATE INDEX point_requests_host_idx ON public.point_requests (host_id);
CREATE INDEX point_requests_kiosk_idx ON public.point_requests (nearest_kiosk_id);
CREATE POLICY "Own or admin select" ON public.point_requests FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.is_admin()));
CREATE POLICY "Own insert" ON public.point_requests FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()) AND status = 'new'
    AND (host_id IS NULL OR host_id = (select public.my_host_id())));
CREATE POLICY "Admin update" ON public.point_requests FOR UPDATE TO authenticated
  USING ((select public.is_admin())) WITH CHECK ((select public.is_admin()));