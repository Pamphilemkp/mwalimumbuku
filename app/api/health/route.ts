// Liveness probe for uptime monitors. It deliberately does not call Supabase, so it stays
// cheap and cannot be used to put load on the database.
export const dynamic = "force-dynamic";

export function GET() {
  return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
}
