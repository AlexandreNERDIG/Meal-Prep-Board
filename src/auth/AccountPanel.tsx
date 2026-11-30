import { useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { useT } from '../i18n/LanguageProvider';
import { getSyncStatus, onSyncStatus } from '../lib/cloudSync';
import type { SyncStatus } from '../lib/cloudSync';

const AccountPanel = () => {
    const { t, tb } = useT();
    const { status, user } = useAuth();

    const [syncStatus, setSyncStatus] = useState<SyncStatus>(getSyncStatus());

    useEffect(() => onSyncStatus(setSyncStatus), []);

    if (status !== "signedIn" || !user) return null;

    return (
        <div className="backupPanel accountPanel">
            <h3>{t("account.title")}</h3>
            <p>{tb("account.signedInAs", { email: user.email })}</p>
            <p className={`accountStatus${syncStatus === "error" ? " error" : ""}`} role="status">
                {t(syncStatus === "syncing" ? "account.status.syncing" : syncStatus === "error" ? "account.status.error" : "account.status.idle")}
            </p>
        </div>
    );
};

export default AccountPanel;
