import Stripe from "npm:stripe@17.7.0";
import { adminClient, stripe } from "../_shared/clients.ts";
import { decisionFor, periodEndOf } from "../_shared/subscription.ts";
import type { SubscriptionLike } from "../_shared/subscription.ts";

const cryptoProvider = Stripe.createSubtleCryptoProvider();

const customerIdOf = (customer: string | { id: string } | null): string | null =>
    typeof customer === "string" ? customer : customer?.id ?? null;

const resolveUser = async (subscription: SubscriptionLike, customerId: string | null, fallback: string | null): Promise<string | null> => {
    const fromMetadata = subscription.metadata?.user_id ?? fallback;
    if (fromMetadata) return fromMetadata;
    if (!customerId) return null;
    const found = await adminClient().from("stripe_customers").select("user_id").eq("customer_id", customerId).maybeSingle();
    return found.data?.user_id ?? null;
};

const applySubscription = async (
    eventId: string,
    subscription: SubscriptionLike,
    customer: string | { id: string } | null,
    fallbackUser: string | null,
): Promise<void> => {
    const decision = decisionFor(subscription.status);
    if (decision === "ignore") return;

    const customerId = customerIdOf(customer);
    const userId = await resolveUser(subscription, customerId, fallbackUser);
    const until = periodEndOf(subscription);
    if (decision === "grant" && !until) throw new Error("subscription without period end");

    const { error } = await adminClient().rpc("apply_stripe_subscription", {
        p_event_id: eventId,
        p_user: userId,
        p_customer: customerId,
        p_active: decision === "grant",
        p_until: decision === "grant" && until ? until.toISOString() : null,
    });
    if (error) throw new Error(error.message);
};

Deno.serve(async (request: Request) => {
    if (request.method !== "POST") return new Response("method not allowed", { status: 405 });

    const signature = request.headers.get("Stripe-Signature");
    const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET");
    if (!signature || !secret) return new Response("missing signature", { status: 400 });

    let event: Stripe.Event;
    try {
        event = await stripe.webhooks.constructEventAsync(await request.text(), signature, secret, undefined, cryptoProvider);
    } catch {
        return new Response("invalid signature", { status: 400 });
    }

    try {
        if (event.type === "checkout.session.completed") {
            const session = event.data.object as Stripe.Checkout.Session;
            if (session.mode === "subscription" && session.subscription) {
                const id = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
                const subscription = await stripe.subscriptions.retrieve(id);
                await applySubscription(event.id, subscription as unknown as SubscriptionLike, session.customer, session.client_reference_id);
            }
        } else if (
            event.type === "customer.subscription.created" ||
            event.type === "customer.subscription.updated" ||
            event.type === "customer.subscription.deleted"
        ) {
            const subscription = event.data.object as Stripe.Subscription;
            await applySubscription(event.id, subscription as unknown as SubscriptionLike, subscription.customer, null);
        }
    } catch (error) {
        console.error("webhook failed", event.type, error instanceof Error ? error.message : error);
        return new Response("processing error", { status: 500 });
    }

    return new Response("ok", { status: 200 });
});
