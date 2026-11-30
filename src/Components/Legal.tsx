import { Link } from 'react-router-dom';
import { useT } from '../i18n/LanguageProvider';
import { LEGAL } from '../lib/legal';
import './Privacy.css';

const SECTIONS = ["publisher", "contact", "host", "ip", "credits"] as const;

const filled = (value: string) => value.trim() === "" ? "[…]" : value;

const Legal = () => {
    const { t } = useT();

    const params = {
        name: filled(LEGAL.publisherName),
        status: filled(LEGAL.publisherStatus),
        address: filled(LEGAL.address),
        siret: filled(LEGAL.siret),
        email: LEGAL.email,
        host: LEGAL.host,
        hostAddress: LEGAL.hostAddress,
    };

    return (
        <div className="globalPrivacySection">
            <div className="sectionHeader"><p>{t("legal.title")}</p></div>

            {SECTIONS.map((section) => (
                <div className="privacyCard" key={section}>
                    <h3>{t(`legal.${section}.title`)}</h3>
                    <p>{t(`legal.${section}.text`, params)}</p>
                </div>
            ))}

            <p className="privacyUpdated">{t("legal.updated")}</p>

            <Link className="privacyBack" to="/Privacy">{t("legal.privacyLink")}</Link>
        </div>
    );
};

export default Legal;
