import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { errorJson, json, preflight } from "@/lib/locker-api.server";
import { createTimer, withTiming } from "@/lib/server-timing";

const bodySchema = z.object({
  code: z.string().trim().min(3).max(12),
});

export const Route = createFileRoute("/api/public/locker/validate")({
  server: {
    handlers: {
      OPTIONS: async () => preflight(),
      POST: async ({ request }) => {
        const t = createTimer();
        try {
          const data = bodySchema.parse(await request.json());
          const [{ guardedResolveLocker, guardedValidateCode }, { clientIp }, { supabaseAdmin }] = await Promise.all([
            import("@/lib/guard.server"),
            import("@/lib/throttle.server"),
            import("@/integrations/supabase/client.server"),
          ]);
          t.mark("init");
          const ip = clientIp(request.headers);
          const kiosk = await guardedResolveLocker(request.headers, ip);
          t.mark("auth");
          const seen = supabaseAdmin.from("kiosks").update({ last_seen_at: new Date().toISOString() }).eq("id", kiosk.id).then(() => undefined, () => undefined);
          const result = await guardedValidateCode(kiosk.id, data.code, ip, kiosk.admin_code ?? null);
          t.mark("validate");
          await seen;
          t.mark("seen");
          const action = result.action.includes("pick") ? "pickup" : result.action.includes("depos") ? "deposit" : result.action;
          const message =
            action === "deposit"
              ? `Casillero ${result.position} abierto. Depositá la llave y cerrá la puerta`
              : action === "pickup"
                ? `Casillero ${result.position} abierto. Retirá la llave y cerrá la puerta`
                : "Operación confirmada";
          return withTiming(json({ ok: true, action, rawAction: result.action, position: result.position, bookingRef: result.bookingRef, message }), t.header());
        } catch (err) {
          return withTiming(errorJson(err), t.header());
        }
      },
    },
  },
});
