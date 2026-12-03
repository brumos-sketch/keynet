import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Mail, MapPin, Phone, UserRound } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Pill } from "@/components/pasallave/ui-bits";
import { Button } from "@/components/ui/button";
import { formatAddress, formatDateTime } from "@/lib/pasallave";
import { formatDistance } from "@/lib/geo";

export const Route = createFileRoute("/_authenticated/admin/leads")({
  component: AdminLeadsPage,
  head: () => ({
    meta: [
      { title: "Solicitudes de ventas · Pasallave" },
      { name: "description", content: "Solicitudes de contacto del plan Pro." },
    ],
  }),
});

type Lead = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  message: string | null;
  plan: string;
  status: string;
  created_at: string;
};

function AdminLeadsPage() {
  const qc = useQueryClient();

  const { data: leads, isLoading } = useQuery({
    queryKey: ["admin", "sales-leads"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sales_leads")
        .select("id, name, email, phone, message, plan, status, created_at")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Lead[];
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("sales_leads").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "sales-leads"] }),
    onError: (e: Error) => toast.error(e.message),
  });

  const pending = (leads ?? []).filter((l) => l.status === "new").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-foreground">Solicitudes de ventas</h1>
          <p className="text-sm text-gray-500">
            Personas interesadas en el plan Pro que piden ser contactadas.
          </p>
        </div>
        {pending > 0 && <Pill tone="info">{pending} pendientes</Pill>}
      </div>

      <PointRequests />

      <h2 className="pt-2 text-lg font-semibold text-foreground">Contactos del plan Pro</h2>
      {isLoading && <p className="text-sm text-gray-500">Cargando…</p>}

      {!isLoading && (leads ?? []).length === 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white p-8 text-center text-sm text-gray-500">
          Todavía no hay solicitudes de ventas.
        </div>
      )}

      <div className="space-y-3">
        {(leads ?? []).map((lead) => (
          <div
            key={lead.id}
            className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2">
                  <UserRound className="h-4 w-4 shrink-0 text-gray-400" />
                  <span className="font-semibold text-foreground">{lead.name}</span>
                  <Pill tone={lead.status === "new" ? "info" : "neutral"}>
                    {lead.status === "new" ? "Pendiente" : "Contactado"}
                  </Pill>
                </div>
                <p className="flex items-center gap-2 text-sm text-gray-600">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                  <a href={`mailto:${lead.email}`} className="hover:underline">
                    {lead.email}
                  </a>
                </p>
                {lead.phone && (
                  <p className="flex items-center gap-2 text-sm text-gray-600">
                    <Phone className="h-3.5 w-3.5 shrink-0 text-gray-400" />
                    <a href={`tel:${lead.phone}`} className="hover:underline">
                      {lead.phone}
                    </a>
                  </p>
                )}
                {lead.message && (
                  <p className="pt-1 text-sm text-gray-500">“{lead.message}”</p>
                )}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-2">
                <span className="text-xs text-gray-500">{formatDateTime(lead.created_at)}</span>
                <Button
                  variant={lead.status === "new" ? "default" : "outline"}
                  size="sm"
                  className="rounded-xl"
                  disabled={setStatus.isPending}
                  onClick={() =>
                    setStatus.mutate({
                      id: lead.id,
                      status: lead.status === "new" ? "contacted" : "new",
                    })
                  }
                >
                  {lead.status === "new" ? "Marcar contactado" : "Volver a pendiente"}
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function PointRequests() {
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["admin", "point-requests"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("point_requests")
        .select("id, address, nearest_km, status, created_at, hosts(name, email, phone), kiosks(name)")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: string }) => {
      const { error } = await supabase.from("point_requests").update({ status }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["admin", "point-requests"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold text-foreground">Puntos solicitados</h2>
      <p className="text-sm text-gray-500">
        Anfitriones sin un punto a menos de 500 m de su propiedad. Avisales cuando sumes uno cerca.
      </p>
      {isLoading && <p className="text-sm text-gray-500">Cargando…</p>}
      {!isLoading && (data ?? []).length === 0 && (
        <div className="rounded-2xl border border-gray-100 bg-white p-6 text-center text-sm text-gray-500">
          Todavía no hay puntos solicitados.
        </div>
      )}
      {(data ?? []).map((r) => (
        <div key={r.id} className="rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="flex items-center gap-2 font-semibold text-foreground">
                <MapPin className="h-4 w-4 shrink-0 text-gray-400" />
                <span className="min-w-0">{formatAddress(r.address) || r.address}</span>
                <Pill tone={r.status === "new" ? "info" : "neutral"}>
                  {r.status === "new" ? "Pendiente" : "Avisado"}
                </Pill>
              </p>
              <p className="text-sm text-gray-600">
                {r.hosts?.name ?? "Anfitrión"} · {r.hosts?.email ?? "—"}
                {r.hosts?.phone ? ` · ${r.hosts.phone}` : ""}
              </p>
              {r.kiosks?.name && r.nearest_km != null && (
                <p className="text-xs text-gray-500">
                  Punto más cercano: {r.kiosks.name} ({formatDistance(r.nearest_km)})
                </p>
              )}
            </div>
            <div className="flex shrink-0 flex-col items-end gap-2">
              <span className="text-xs text-gray-500">{formatDateTime(r.created_at)}</span>
              <Button
                variant={r.status === "new" ? "default" : "outline"}
                size="sm"
                className="rounded-xl"
                disabled={setStatus.isPending}
                onClick={() =>
                  setStatus.mutate({ id: r.id, status: r.status === "new" ? "notified" : "new" })
                }
              >
                {r.status === "new" ? "Marcar avisado" : "Volver a pendiente"}
              </Button>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
