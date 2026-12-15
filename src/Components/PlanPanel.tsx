import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useAuth } from '../auth/AuthContext';
import { useT } from '../i18n/LanguageProvider';
import { goToBilling, openPortal } from '../lib/billing';
import { usePlan } from '../lib/PlanContext';
import { isCloudConfigured } from '../lib/supabase';

const PlanPanel = () => {
    const { t, language } = useT();
    const { status, user } = useAuth();
    const { plan, proUntil, billing } = usePlan();
    const [opening, setOpening] = useState(false);

    if (!isCloudConfigured || status !== "signedIn" || !user) return null;

    const manage = async () => {
        if (opening) return;
        setOpening(true);
        const failure = await goToBilling(openPortal);
        if (failure) {
            setOpening(false);
            toast.error(t(`pricing.billing.error.${failure}`));
        }
    };

    const date = proUntil ? new Date(proUntil).toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" }) : "";

    return (
        <div className="backupPanel">
            <h3>{t("plan.title")}</h3>
            <p>{plan === "pro" ? t("plan.proUntil", { date }) : t("plan.free")}</p>
            <Link className="fileBtn" to="/Pricing">{t("plan.see")}</Link>
            {billing && <button type="button" className="fileBtn" disabled={opening} onClick={() => void manage()}>{t("plan.manage")}</button>}
        </div>
    );
};

export default PlanPanel;
