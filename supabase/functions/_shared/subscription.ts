export type SubscriptionLike = {
    status: string;
    current_period_end?: number | null;
    items?: { data: { current_period_end?: number | null }[] } | null;
    metadata?: Record<string, string> | null;
};

export type Decision = "grant" | "revoke" | "ignore";

const GRANT = new Set(["active", "trialing", "past_due"]);
const REVOKE = new Set(["canceled", "unpaid", "incomplete_expired"]);

export const decisionFor = (status: string): Decision => {
    if (GRANT.has(status)) return "grant";
    if (REVOKE.has(status)) return "revoke";
    return "ignore";
};

export const periodEndOf = (subscription: SubscriptionLike): Date | null => {
    const seconds = subscription.current_period_end ?? subscription.items?.data?.[0]?.current_period_end ?? null;
    return typeof seconds === "number" && Number.isFinite(seconds) ? new Date(seconds * 1000) : null;
};
