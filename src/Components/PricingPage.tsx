import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BarChart2, BookOpen, Camera, Check, Clock, Star, Target } from 'react-feather';
import { useT } from '../i18n/LanguageProvider';
import { goToBilling, openPortal, startCheckout } from '../lib/billing';
import type { BillingResult, CheckoutInterval } from '../lib/billing';
import { usePlan } from '../lib/PlanContext';
import { isCloudConfigured } from '../lib/supabase';
import { FREE_LIMITS, PRICING, yearlySavingPercent } from '../lib/plans';
import './Pricing.css';

const FREE_FEATURES = ["f1", "f2", "f4", "f3", "f6", "f5"] as const;

const PRO_FEATURES = [
    { key: "p2", Icon: BookOpen },
    { key: "p6", Icon: Camera },
    { key: "p7", Icon: Clock },
    { key: "p3", Icon: Target },
    { key: "p4", Icon: Star },
    { key: "p5", Icon: BarChart2 },
] as const;

const TRIAL_MIN_MS = 3 * 24 * 60 * 60 * 1000;

const PricingPage = () => {
    const { t, language } = useT();
    const { plan, proUntil, billing, refresh, redeem } = usePlan();
    const [params, setParams] = useSearchParams();
    const [period, setPeriod] = useState<CheckoutInterval>("yearly");
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const [redirecting, setRedirecting] = useState(false);
    const [waiting, setWaiting] = useState(false);
    const checkout = params.get("checkout");

    useEffect(() => {
        if (checkout === null) return;
        setParams({}, { replace: true });
        if (checkout === "cancel") {
            toast(t("pricing.checkout.cancel"));
        } else if (checkout === "success") {
            toast.success(t("pricing.checkout.success"));
            setWaiting(true);
            refresh();
        }
    }, [checkout, refresh, setParams, t]);

    useEffect(() => {
        if (!waiting) return;
        if (plan === "pro") {
            setWaiting(false);
            return;
        }
        let tries = 0;
        const timer = window.setInterval(() => {
            tries += 1;
            refresh();
            if (tries >= 8) setWaiting(false);
        }, 3000);
        return () => window.clearInterval(timer);
    }, [waiting, plan, refresh]);

    const go = async (action: () => Promise<BillingResult>) => {
        if (redirecting) return;
        setRedirecting(true);
        const failure = await goToBilling(action);
        if (failure) {
            setRedirecting(false);
            toast.error(t(`pricing.billing.error.${failure}`));
        }
    };

    const money = (value: number) => new Intl.NumberFormat(language, { style: "currency", currency: "EUR" }).format(value);
    const formatDate = (iso: string) => new Date(iso).toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" });

    const submit = async (event: FormEvent) => {
        event.preventDefault();
        if (busy || code.trim() === "") return;
        setBusy(true);
        const result = await redeem(code);
        setBusy(false);
        if (result.ok) {
            setCode("");
            toast.success(t("pricing.code.success", { date: formatDate(result.proUntil) }));
        } else {
            toast.error(t(`pricing.code.error.${result.reason}`));
        }
    };

    const canSubscribe = isCloudConfigured && (plan === "free" || !billing);
    const canManage = isCloudConfigured && billing;
    const giftedUntil = plan === "pro" && !billing && proUntil && new Date(proUntil).getTime() - Date.now() > TRIAL_MIN_MS ? proUntil : null;
    const isYearly = period === "yearly";

    return (
        <div className="globalPricingSection">
            <div className="sectionHeader"><p>{t("pricing.title")}</p></div>

            <div className="pricingHero">
                <h2>{t("pricing.hero.title")}</h2>
                <p>{t("pricing.hero.subtitle")}</p>
                <div className="pricingToggle" role="radiogroup" aria-label={t("pricing.title")}>
                    <button type="button" role="radio" aria-checked={!isYearly} className={!isYearly ? "active" : ""} onClick={() => setPeriod("monthly")}>
                        {t("pricing.interval.monthly")}
                    </button>
                    <button type="button" role="radio" aria-checked={isYearly} className={isYearly ? "active" : ""} onClick={() => setPeriod("yearly")}>
                        {t("pricing.interval.yearly")}
                        <span className="pricingSave">−{yearlySavingPercent()} %</span>
                    </button>
                </div>
            </div>

            <div className="pricingGrid">
                <div className={`pricingCard ${plan === "free" ? "current" : ""}`}>
                    {plan === "free" && <span className="pricingBadge muted">{t("pricing.badge.current")}</span>}
                    <h3>{t("pricing.free.name")}</h3>
                    <p className="pricingPrice"><strong>{money(0)}</strong></p>
                    <p className="pricingAlt">{t("pricing.free.tagline")}</p>
                    <ul>
                        {FREE_FEATURES.map(feature => (
                            <li key={feature}>
                                <Check size={16} className="pricingIcon muted" />
                                <span>{t(`pricing.free.${feature}`, { limit: FREE_LIMITS.customRecipes, scans: FREE_LIMITS.barcodeScansPerMonth, weeks: FREE_LIMITS.historyWeeks })}</span>
                            </li>
                        ))}
                    </ul>
                </div>

                <div className="pricingCard pro">
                    <span className="pricingBadge">{plan === "pro" ? t("pricing.badge.current") : t("pricing.badge.popular")}</span>
                    <h3>{t("pricing.pro.name")}</h3>
                    <p className="pricingPrice">
                        <strong>{money(isYearly ? PRICING.yearly : PRICING.monthly)}</strong>
                        <span>{isYearly ? t("pricing.unit.year") : t("pricing.unit.month")}</span>
                    </p>
                    <p className="pricingAlt">
                        {isYearly ? t("pricing.yearlyEquiv", { price: money(PRICING.yearly / 12) }) : t("pricing.pro.tagline")}
                    </p>
                    <ul>
                        {PRO_FEATURES.map(({ key, Icon }) => (
                            <li key={key}>
                                <Icon size={16} className="pricingIcon" />
                                <span>{t(`pricing.pro.${key}`)}</span>
                            </li>
                        ))}
                    </ul>

                    {plan === "pro" && proUntil && <p className="pricingStatus">{t("pricing.currentPro", { date: formatDate(proUntil) })}</p>}
                    {giftedUntil && <p className="pricingHint">{t("pricing.trial.hint", { date: formatDate(giftedUntil) })}</p>}

                    {canSubscribe && (
                        <button type="button" className="pricingCta" disabled={redirecting} onClick={() => void go(() => startCheckout(period, language))}>
                            {t("pricing.cta")}
                        </button>
                    )}
                    {canManage && (
                        <button type="button" className={canSubscribe ? "pricingCta secondary" : "pricingCta"} disabled={redirecting} onClick={() => void go(openPortal)}>
                            {t("plan.manage")}
                        </button>
                    )}
                    {waiting && <p className="pricingHint">{t("pricing.checkout.waiting")}</p>}
                    {canSubscribe && <p className="pricingHint">{t("pricing.billing.hint")}</p>}
                </div>
            </div>

            <details className="pricingCode">
                <summary>{t("pricing.code.title")}</summary>
                <form onSubmit={submit}>
                    <div className="pricingCodeRow">
                        <input
                            type="text"
                            value={code}
                            maxLength={40}
                            autoCapitalize="characters"
                            autoComplete="off"
                            placeholder={t("pricing.code.placeholder")}
                            onChange={event => setCode(event.target.value)}
                        />
                        <button type="submit" className="fileBtn" disabled={busy || code.trim() === ""}>{t("pricing.code.button")}</button>
                    </div>
                </form>
            </details>
        </div>
    );
};

export default PricingPage;
