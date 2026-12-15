import { supabase } from './supabase';

export type CheckoutInterval = "monthly" | "yearly";
export type BillingFailure = "already_subscribed" | "no_customer" | "network";
export type BillingResult = { ok: true; url: string } | { ok: false; reason: BillingFailure };

const ALLOWED_HOSTS = ["checkout.stripe.com", "billing.stripe.com"];

const safeUrl = (value: unknown): string | null => {
    if (typeof value !== "string") return null;
    try {
        const url = new URL(value);
        return url.protocol === "https:" && ALLOWED_HOSTS.includes(url.hostname) ? url.toString() : null;
    } catch {
        return null;
    }
};

const call = async (name: string, body: Record<string, unknown>): Promise<BillingResult> => {
    const client = supabase;
    if (!client) return { ok: false, reason: "network" };
    try {
        const { data, error } = await client.functions.invoke(name, { body });
        if (error) {
            const context = (error as { context?: unknown }).context;
            if (context instanceof Response) {
                const payload = await context.json().catch(() => null) as { error?: unknown } | null;
                if (payload?.error === "already_subscribed") return { ok: false, reason: "already_subscribed" };
                if (payload?.error === "no_customer") return { ok: false, reason: "no_customer" };
            }
            return { ok: false, reason: "network" };
        }
        const url = safeUrl((data as { url?: unknown } | null)?.url);
        return url ? { ok: true, url } : { ok: false, reason: "network" };
    } catch {
        return { ok: false, reason: "network" };
    }
};

export const startCheckout = (interval: CheckoutInterval, lang: string): Promise<BillingResult> =>
    call("create-checkout", { interval, lang });

export const openPortal = (): Promise<BillingResult> => call("create-portal", {});

export const goToBilling = async (action: () => Promise<BillingResult>): Promise<BillingFailure | null> => {
    const result = await action();
    if (!result.ok) return result.reason;
    window.location.assign(result.url);
    return null;
};
