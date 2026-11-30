import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useT } from '../i18n/LanguageProvider';
import { usePlan } from '../lib/PlanContext';
import { isCloudConfigured } from '../lib/supabase';

const PlanPanel = () => {
    const { t, language } = useT();
    const { status, user } = useAuth();
    const { plan, proUntil } = usePlan();

    if (!isCloudConfigured || status !== "signedIn" || !user) return null;

    const date = proUntil ? new Date(proUntil).toLocaleDateString(language, { day: "numeric", month: "long", year: "numeric" }) : "";

    return (
        <div className="backupPanel">
            <h3>{t("plan.title")}</h3>
            <p>{plan === "pro" ? t("plan.proUntil", { date }) : t("plan.free")}</p>
            <Link className="fileBtn" to="/Pricing">{t("plan.see")}</Link>
        </div>
    );
};

export default PlanPanel;
