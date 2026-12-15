const allowedOrigins = (): string[] => {
    const site = Deno.env.get("SITE_URL") ?? "https://myprepboard.com";
    return [site, "http://localhost:5173"];
};

export const corsHeaders = (request: Request): Record<string, string> => {
    const origin = request.headers.get("Origin") ?? "";
    const allowed = allowedOrigins();
    return {
        "Access-Control-Allow-Origin": allowed.includes(origin) ? origin : allowed[0],
        "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Vary": "Origin",
    };
};

export const json = (request: Request, body: unknown, status = 200): Response =>
    new Response(JSON.stringify(body), {
        status,
        headers: { ...corsHeaders(request), "Content-Type": "application/json" },
    });

export const siteUrl = (): string => (Deno.env.get("SITE_URL") ?? "https://myprepboard.com").replace(/\/+$/, "");
