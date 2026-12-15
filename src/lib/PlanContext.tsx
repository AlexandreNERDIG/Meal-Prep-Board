import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '../auth/AuthContext';
import { isCloudConfigured, supabase } from './supabase';
import { limitsFor } from './plans';
import type { Plan, PlanLimits } from './plans';

const CACHE_KEY = "planCache";

export type RedeemFailure = "invalid" | "expired" | "used_up" | "already_used" | "too_many_attempts" | "network";
export type RedeemResult = { ok: true; proUntil: string } | { ok: false; reason: RedeemFailure };

type PlanContextValue = {
    plan: Plan;
    proUntil: string | null;
    limits: PlanLimits;
    loading: boolean;
    billing: boolean;
    refresh: () => void;
    redeem: (code: string) => Promise<RedeemResult>;
};

const FAILURES: RedeemFailure[] = ["invalid", "expired", "used_up", "already_used", "too_many_attempts"];

const isActive = (proUntil: string | null): boolean => {
    if (!proUntil) return false;
    const time = new Date(proUntil).getTime();
    return Number.isFinite(time) && time > Date.now();
};

const readCache = (userId: string): string | null => {
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
        if (typeof saved !== "object" || saved === null) return null;
        const entry = saved as { userId?: unknown; proUntil?: unknown };
        return entry.userId === userId && typeof entry.proUntil === "string" ? entry.proUntil : null;
    } catch { return null; }
};

const writeCache = (userId: string, proUntil: string | null) => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify({ userId, proUntil })); } catch { return; }
};

const clearCache = () => {
    try { localStorage.removeItem(CACHE_KEY); } catch { return; }
};

const PlanContext = createContext<PlanContextValue | null>(null);

export const PlanProvider = ({ children }: { children: ReactNode }) => {
    const { status, user } = useAuth();
    const userId = user?.id ?? null;
    const [proUntil, setProUntil] = useState<string | null>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [billing, setBilling] = useState<boolean>(false);
    const [reloadKey, setReloadKey] = useState<number>(0);

    useEffect(() => {
        if (!isCloudConfigured || !supabase || status !== "signedIn" || !userId) {
            if (status === "signedOut") clearCache();
            setProUntil(null);
            setBilling(false);
            setLoading(false);
            return;
        }

        const client = supabase;
        let cancelled = false;
        setProUntil(readCache(userId));
        setLoading(true);

        const load = async () => {
            try {
                const { data, error } = await client.rpc("get_my_plan");
                if (cancelled || error || typeof data !== "object" || data === null) return;
                const value = (data as { pro_until?: unknown }).pro_until;
                const next = typeof value === "string" ? value : null;
                setProUntil(next);
                setBilling((data as { billing?: unknown }).billing === true);
                writeCache(userId, next);
            } catch {
                return;
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        void load();

        return () => { cancelled = true; };
    }, [status, userId, reloadKey]);

    const refresh = useCallback(() => setReloadKey(key => key + 1), []);

    const redeem = useCallback(async (code: string): Promise<RedeemResult> => {
        if (!supabase || !userId) return { ok: false, reason: "network" };
        try {
            const { data, error } = await supabase.rpc("redeem_code", { p_code: code });
            if (error || typeof data !== "object" || data === null) return { ok: false, reason: "network" };
            const result = data as { ok?: unknown; reason?: unknown; pro_until?: unknown };
            if (result.ok === true && typeof result.pro_until === "string") {
                setProUntil(result.pro_until);
                writeCache(userId, result.pro_until);
                return { ok: true, proUntil: result.pro_until };
            }
            const reason = FAILURES.find(item => item === result.reason);
            return { ok: false, reason: reason ?? "invalid" };
        } catch {
            return { ok: false, reason: "network" };
        }
    }, [userId]);

    const value = useMemo<PlanContextValue>(() => {
        const plan: Plan = !isCloudConfigured || isActive(proUntil) ? "pro" : "free";
        return { plan, proUntil, limits: limitsFor(plan), loading, billing, refresh, redeem };
    }, [proUntil, loading, billing, refresh, redeem]);

    return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>;
};

export const usePlan = (): PlanContextValue => {
    const context = useContext(PlanContext);
    if (!context) throw new Error("usePlan must be used inside PlanProvider");
    return context;
};
