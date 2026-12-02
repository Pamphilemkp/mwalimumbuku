import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { runAdminCreateUser, type CreatableRole } from "./logic.ts";

// An administrator creates a student, parent or teacher account with every value set by hand.
// The service role key exists only here (Supabase provides it to Edge Functions); the web app never
// holds it. The caller is identified from their session token and must have the admin role in
// public.user_roles, which is read with the service key, never taken from the request body.
//
// Deploy:  supabase functions deploy admin-create-user

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ status: "failed", code: "invalid", message: "POST only" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) return json({ status: "failed", code: "forbidden", message: "Authentication required" }, 401);

  const url = Deno.env.get("SUPABASE_URL");
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!url || !anon || !serviceKey) return json({ status: "failed", code: "not_configured", message: "Account creation is not set up on this server." });

  const caller = createClient(url, anon, { global: { headers: { Authorization: authHeader } } });
  const { data: claims, error: claimsError } = await caller.auth.getClaims(authHeader.replace("Bearer ", ""));
  const actorId = typeof claims?.claims?.sub === "string" ? claims.claims.sub : null;
  if (claimsError || !actorId) return json({ status: "failed", code: "forbidden", message: "Invalid session" }, 401);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: roleRows } = await admin.from("user_roles").select("role").eq("user_id", actorId);
  const actorIsAdmin = Array.isArray(roleRows) && roleRows.length === 1 && roleRows[0].role === "admin";

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    // an empty or malformed body is reported as invalid input below
  }

  const result = await runAdminCreateUser(
    {
      configured: true,
      // Limit per administrator, counted from the audit log so it holds across function instances.
      consume: async (_key, limit, windowMs) => {
        const since = new Date(Date.now() - windowMs).toISOString();
        const { count } = await admin
          .from("admin_audit_log")
          .select("id", { count: "exact", head: true })
          .eq("actor_id", actorId)
          .eq("action", "create_user")
          .gte("created_at", since);
        return { allowed: (count ?? 0) < limit };
      },
      createAuthUser: async ({ email, password, fullName, signupRole }) => {
        const { data, error } = await admin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          // The signup trigger turns this into the profile and the student/parent role.
          user_metadata: { full_name: fullName, role: signupRole },
        });
        if (error) console.error("admin create user failed", { status: error.status, code: error.code });
        return { id: data?.user?.id ?? null, error: error ? { status: error.status, code: error.code, message: error.message } : null };
      },
      assignRole: async (userId: string, role: CreatableRole) => {
        const removed = await admin.from("user_roles").delete().eq("user_id", userId);
        if (removed.error) return { error: { message: removed.error.message } };
        const inserted = await admin.from("user_roles").insert({ user_id: userId, role });
        if (inserted.error) return { error: { message: inserted.error.message } };
        await admin.from("student_profiles").delete().eq("user_id", userId);
        await admin.from("parent_profiles").delete().eq("user_id", userId);
        if (role === "teacher") await admin.from("teacher_profiles").upsert({ user_id: userId }, { onConflict: "user_id" });
        return { error: null };
      },
      deleteAuthUser: async (userId: string) => {
        await admin.auth.admin.deleteUser(userId);
      },
      audit: async ({ actorId: actor, entityId, summary }) => {
        await admin.from("admin_audit_log").insert({ actor_id: actor, action: "create_user", entity: "user", entity_id: entityId, summary });
      },
    },
    { actorId, actorIsAdmin, email: body.email, password: body.password, fullName: body.fullName, role: body.role },
  );
  return json(result);
});
