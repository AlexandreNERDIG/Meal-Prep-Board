import { useState } from 'react';
import AccountPanel from '../auth/AccountPanel';
import AccountActions from '../auth/AccountActions';
import HouseholdPanel from './HouseholdPanel';
import ProfilePanel from '../auth/ProfilePanel';
import ActivityPanel from './ActivityPanel';
import BackupPanel from './BackupPanel';
import LanguagePanel from './LanguagePanel';
import PlanPanel from './PlanPanel';
import StarterPacksPanel from './StarterPacksPanel';
import WebhookPanel from './WebhookPanel';
import FeedbackPanel from './FeedbackPanel';
import { useT } from '../i18n/LanguageProvider';
import './Settings.css';

const TAB_KEY = "settingsTab";
const TABS = ["account", "plan", "preferences", "data", "help"] as const;
type Tab = typeof TABS[number];

const isTab = (value: unknown): value is Tab => typeof value === "string" && (TABS as readonly string[]).includes(value);

const loadTab = (): Tab => {
    try {
        const saved = localStorage.getItem(TAB_KEY);
        return isTab(saved) ? saved : "account";
    } catch { return "account"; }
};

const Settings = () => {
    const { t } = useT();
    const [tab, setTab] = useState<Tab>(loadTab);

    const selectTab = (next: Tab) => {
        setTab(next);
        try { localStorage.setItem(TAB_KEY, next); } catch { return; }
    };

    return (
        <div className="globalSettingsSection">
            <div className="sectionHeader"><p>{t("page.settings")}</p></div>

            <div className="settingsTabs" role="tablist">
                {TABS.map(value => (
                    <button
                        key={value}
                        type="button"
                        role="tab"
                        aria-selected={tab === value}
                        className={tab === value ? "settingsTab active" : "settingsTab"}
                        onClick={() => selectTab(value)}
                    >
                        {t(`settings.tab.${value}`)}
                    </button>
                ))}
            </div>

            {tab === "account" && (
                <>
                    <AccountPanel />
                    <ProfilePanel />
                </>
            )}

            {tab === "plan" && <PlanPanel />}

            {tab === "preferences" && (
                <>
                    <LanguagePanel />
                    <HouseholdPanel />
                    <StarterPacksPanel />
                    <WebhookPanel />
                </>
            )}

            {tab === "data" && (
                <>
                    <BackupPanel />
                    <ActivityPanel />
                </>
            )}

            {tab === "help" && <FeedbackPanel />}

            <AccountActions />
        </div>
    );
};

export default Settings;
