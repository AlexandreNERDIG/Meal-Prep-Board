import { useState } from 'react';
import type { FormEvent } from 'react';
import toast from 'react-hot-toast';
import { useT } from '../i18n/LanguageProvider';
import { usePlan } from '../lib/PlanContext';
import { FREE_LIMITS, PRICING, yearlySavingPercent } from '../lib/plans';
import './Pricing.css';

const FREE_FEATURES = ["f1", "f2", "f3", "f6", "f4", "f5"] as const;
const PRO_FEATURES = ["p1", "p2", "p6", "p3", "p4", "p5", "p7"] as const;

const PricingPage = () => {
    const { t, language } = useT();
    const { plan, proUntil, redeem } = usePlan();
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);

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

    return (
        <div className="globalPricingSection">
            <div className="sectionHeader"><p>{t("pricing.title")}</p></div>

            <p className="pricingCurrent">
                {plan === "pro" && proUntil ? t("pricing.currentPro", { date: formatDate(proUntil) }) : t("pricing.currentFree")}
            </p>

            <div className="pricingGrid">
                <div className={`pricingCard ${plan === "free" ? "current" : ""}`}>
                    <h3>{t("pricing.free.name")}</h3>
                    <p className="pricingPrice">{money(0)}</p>
                    <ul>
                        {FREE_FEATURES.map(feature => (
                            <li key={feature}>{t(`pricing.free.${feature}`, { limit: FREE_LIMITS.customRecipes, scans: FREE_LIMITS.barcodeScansPerMonth, weeks: FREE_LIMITS.historyWeeks })}</li>
                        ))}
                    </ul>
                </div>

                <div className={`pricingCard pro ${plan === "pro" ? "current" : ""}`}>
                    <h3>{t("pricing.pro.name")}</h3>
                    <p className="pricingPrice">{t("pricing.pro.month", { price: money(PRICING.monthly) })}</p>
                    <p className="pricingAlt">{t("pricing.pro.year", { price: money(PRICING.yearly), percent: yearlySavingPercent() })}</p>
                    <ul>
                        {PRO_FEATURES.map(feature => (
                            <li key={feature}>{t(`pricing.pro.${feature}`)}</li>
                        ))}
                    </ul>
                    <button type="button" className="fileBtn" disabled>{t("pricing.soon")}</button>
                    <p className="pricingHint">{t("pricing.soonHint")}</p>
                </div>
            </div>

            <form className="pricingCode" onSubmit={submit}>
                <h3>{t("pricing.code.title")}</h3>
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
        </div>
    );
};

export default PricingPage;
