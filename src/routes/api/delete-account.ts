// Deletes the signed-in caller's account and saved data. The caller proves who they are with their session token.
import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { deleteAccount, type AccountAdmin } from "@/lib/account-deletion.server";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

export const Route = createFileRoute("/api/delete-account")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const header = request.headers.get("authorization") ?? "";
        const token = header.startsWith("Bearer ") ? header.slice(7) : "";
        if (token.split(".").length !== 3) return json({ error: "سجّل الدخول أولاً." }, 401);

        const url = process.env["SUPABASE_URL"];
        const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
        if (!url || !key) return json({ error: "تعذّر حذف الحساب الآن." }, 500);

        const verifier = createClient(url, key, {
          auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
          global: {
            fetch: (input, init) => {
              const h = new Headers(init?.headers);
              if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
              h.set("apikey", key);
              return fetch(input, { ...init, headers: h });
            },
          },
        });
        // Asks the auth server, so a token for an account that no longer exists is refused.
        const { data, error } = await verifier.auth.getUser(token);
        if (error || !data.user) return json({ error: "سجّل الدخول أولاً." }, 401);

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const result = await deleteAccount(supabaseAdmin as unknown as AccountAdmin, data.user.id);
        if (!result.ok) return json({ error: "تعذّر حذف الحساب الآن. حاول مرة أخرى." }, 500);
        return json({ ok: true });
      },
    },
  },
});
