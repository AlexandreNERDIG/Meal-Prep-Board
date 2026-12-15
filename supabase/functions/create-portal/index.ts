import { adminClient, currentUser, stripe } from "../_shared/clients.ts";
import { corsHeaders, json, siteUrl } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
    if (request.method !== "POST") return json(request, { error: "method_not_allowed" }, 405);

    const user = await currentUser(request);
    if (!user) return json(request, { error: "unauthorized" }, 401);

    const found = await adminClient().from("stripe_customers").select("customer_id").eq("user_id", user.id).maybeSingle();
    if (found.error) return json(request, { error: "server_error" }, 500);
    if (!found.data) return json(request, { error: "no_customer" }, 404);

    try {
        const session = await stripe.billingPortal.sessions.create({
            customer: found.data.customer_id,
            return_url: `${siteUrl()}/Pricing`,
        });
        return json(request, { url: session.url });
    } catch (error) {
        console.error("create-portal failed", error instanceof Error ? error.message : error);
        return json(request, { error: "stripe_error" }, 502);
    }
});
