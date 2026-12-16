import { adminClient, currentUser, stripe } from "../_shared/clients.ts";
import { corsHeaders, json, siteUrl } from "../_shared/http.ts";

type Interval = "monthly" | "yearly";
type Lang = "fr" | "en" | "es";

const TERMS: Record<Lang, string> = {
    fr: "En validant, j'accepte les [conditions générales](LINK) et je demande l'accès immédiat au service Pro. Je peux résilier à tout moment depuis mon compte.",
    en: "By confirming, I accept the [terms](LINK) and ask for immediate access to the Pro service. I can cancel at any time from my account.",
    es: "Al confirmar, acepto las [condiciones](LINK) y solicito el acceso inmediato al servicio Pro. Puedo cancelar en cualquier momento desde mi cuenta.",
};

const TRIAL_MIN_MS = 49 * 3600 * 1000;

const LOCALES: Record<Lang, "fr" | "en" | "es"> = { fr: "fr", en: "en", es: "es" };

Deno.serve(async (request: Request) => {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders(request) });
    if (request.method !== "POST") return json(request, { error: "method_not_allowed" }, 405);

    const user = await currentUser(request);
    if (!user) return json(request, { error: "unauthorized" }, 401);

    let body: { interval?: string; lang?: string } = {};
    try {
        body = await request.json();
    } catch {
        return json(request, { error: "bad_request" }, 400);
    }

    const interval: Interval | null = body.interval === "monthly" || body.interval === "yearly" ? body.interval : null;
    if (!interval) return json(request, { error: "bad_interval" }, 400);
    const lang: Lang = body.lang === "en" || body.lang === "es" ? body.lang : "fr";

    const price = Deno.env.get(interval === "monthly" ? "STRIPE_PRICE_MONTHLY" : "STRIPE_PRICE_YEARLY");
    if (!price) return json(request, { error: "not_configured" }, 500);

    const admin = adminClient();
    const existing = await admin.from("stripe_customers").select("customer_id").eq("user_id", user.id).maybeSingle();
    if (existing.error) return json(request, { error: "server_error" }, 500);

    let customerId = existing.data?.customer_id ?? null;

    try {
        if (customerId) {
            const active = await stripe.subscriptions.list({ customer: customerId, status: "active", limit: 1 });
            const trialing = await stripe.subscriptions.list({ customer: customerId, status: "trialing", limit: 1 });
            if (active.data.length > 0 || trialing.data.length > 0) return json(request, { error: "already_subscribed" }, 409);
        } else {
            const customer = await stripe.customers.create({
                email: user.email ?? undefined,
                metadata: { user_id: user.id },
            });
            customerId = customer.id;
            const saved = await admin.from("stripe_customers").insert({ user_id: user.id, customer_id: customerId });
            if (saved.error) return json(request, { error: "server_error" }, 500);
        }

        const site = siteUrl();
        const entitlement = await admin.from("entitlements").select("pro_until").eq("user_id", user.id).maybeSingle();
        const proUntilMs = entitlement.data?.pro_until ? new Date(entitlement.data.pro_until).getTime() : 0;
        const trialEnd = proUntilMs - Date.now() > TRIAL_MIN_MS ? Math.floor(proUntilMs / 1000) : null;
        const termsRequired = Deno.env.get("STRIPE_REQUIRE_TERMS") === "true";

        const session = await stripe.checkout.sessions.create({
            mode: "subscription",
            customer: customerId,
            client_reference_id: user.id,
            line_items: [{ price, quantity: 1 }],
            allow_promotion_codes: true,
            locale: LOCALES[lang],
            success_url: `${site}/Pricing?checkout=success`,
            cancel_url: `${site}/Pricing?checkout=cancel`,
            subscription_data: { metadata: { user_id: user.id }, ...(trialEnd ? { trial_end: trialEnd } : {}) },
            ...(termsRequired
                ? {
                    consent_collection: { terms_of_service: "required" as const },
                    custom_text: { terms_of_service_acceptance: { message: TERMS[lang].replace("LINK", `${site}/Legal`) } },
                }
                : {}),
        });

        return json(request, { url: session.url });
    } catch (error) {
        console.error("create-checkout failed", error instanceof Error ? error.message : error);
        return json(request, { error: "stripe_error" }, 502);
    }
});
