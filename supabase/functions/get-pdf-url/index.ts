const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const { path = "" } = await request.json();
    if (!/^[GB]\d+-[a-z0-9-]+\.pdf$/i.test(String(path))) {
      return json({ error: "Invalid PDF path" }, 400);
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceKey = Deno.env.get("STORAGE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceKey) return json({ error: "Storage signing is not configured" }, 500);

    const response = await fetch(
      `${supabaseUrl}/storage/v1/object/sign/profile-pdfs/${encodeURIComponent(path)}`,
      {
        method: "POST",
        headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ expiresIn: 300 }),
      },
    );
    if (!response.ok) return json({ error: "Could not create signed PDF URL" }, 502);
    const result = await response.json();
    return json({ url: `${supabaseUrl}${result.signedURL}` });
  } catch (error) {
    return json({ error: error?.message || "Unexpected error" }, 500);
  }
});

function json(value, status = 200) {
  return new Response(JSON.stringify(value), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
}
