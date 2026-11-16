import { Linking } from 'react-native';

import { t } from '../../core/i18n';
import { APP_NAME, PRIVACY_URL, SUPPORT_EMAIL, SUPPORT_URL, TERMS_URL } from '../../core/model/constants';
import { ListItem, toast } from '../../ui';
import { DocumentIcon, HelpIcon, MailIcon, PrivacyIcon } from '../../ui/icons';

function open(url: string) {
  Linking.openURL(url).catch(() => toast(t("This link can't be opened.")));
}

/** "manganova.pages.dev/privacy": the address without its scheme, as the row's subtitle. */
function shortUrl(url: string): string {
  return url.replace(/^https?:\/\//, '');
}

/**
 * The privacy policy, the terms, the support page and the developer's email (App Store guideline 5.1.1),
 * in About and in the More section of Profile. Each one opens outside the app.
 */
export function HelpLegalRows() {
  const email = SUPPORT_EMAIL.trim();
  return (
    <>
      <ListItem icon={PrivacyIcon} title={t('Privacy policy')} subtitle={shortUrl(PRIVACY_URL)} chevron onPress={() => open(PRIVACY_URL)} />
      <ListItem icon={DocumentIcon} title={t('Terms of use')} subtitle={shortUrl(TERMS_URL)} chevron onPress={() => open(TERMS_URL)} />
      <ListItem icon={HelpIcon} title={t('Help and support')} subtitle={shortUrl(SUPPORT_URL)} chevron onPress={() => open(SUPPORT_URL)} />
      {email !== '' && (
        <ListItem
          icon={MailIcon}
          title={t('Email the developer')}
          subtitle={email}
          chevron
          onPress={() => open(`mailto:${email}?subject=${encodeURIComponent(APP_NAME)}`)}
        />
      )}
    </>
  );
}
