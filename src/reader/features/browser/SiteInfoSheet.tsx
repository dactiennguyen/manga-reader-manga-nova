import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { Favicon } from '../../components/Favicon';
import { Sheet } from '../../components/Sheet';
import { CodeXml, Cookie, Lock, Puzzle, Unlock } from '../../components/icons';
import { Divider, ListItem } from '../../components/ui';
import { t } from '../../i18n';
import { getHost } from '../../lib/url';
import { font, space, useTheme } from '../../theme';
import { AdblockPanel, type AdblockPanelProps } from './AdblockSheet';
import type { AddonState } from './AddressBar';

export type Connection = 'secure' | 'insecure' | null;

export function connectionOf(url: string): Connection {
  return /^https:/i.test(url) ? 'secure' : /^http:/i.test(url) ? 'insecure' : null;
}

export function SiteInfoSheet({
  visible,
  onClose,
  url,
  title,
  addon,
  addonBusy,
  sourceName,
  onRunAddon,
  onShowSites,
  onViewSource,
  onClearSiteData,
  adblock,
}: {
  visible: boolean;
  onClose: () => void;
  url: string;
  title: string;
  addon: AddonState;
  addonBusy: boolean;
  sourceName?: string;
  onRunAddon: () => void;
  onShowSites: () => void;
  onViewSource: () => void;
  onClearSiteData: () => void;
  adblock: AdblockPanelProps;
}) {
  const { c } = useTheme();
  const host = getHost(url);
  const connection = connectionOf(url);

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.header}>
        <Favicon url={url} label={title || host} size={32} />
        <View style={styles.flex}>
          <Text numberOfLines={2} style={[font.heading, { color: c.text }]}>
            {title || host || url}
          </Text>
          <Text numberOfLines={2} style={[font.caption, { color: c.muted }]}>
            {url}
          </Text>
        </View>
      </View>
      <Divider />
      {addon === 'source' && (
        <ListItem
          icon={Puzzle}
          iconColor={c.addon}
          title={t('Run addon')}
          subtitle={
            sourceName
              ? t("Read the page in the app's reader · {source}", { source: sourceName })
              : t("Read the page in the app's reader")
          }
          disabled={addonBusy}
          right={addonBusy ? <ActivityIndicator size="small" color={c.addon} /> : undefined}
          onPress={onRunAddon}
        />
      )}
      {addon === 'detected' && (
        <ListItem
          icon={Puzzle}
          iconColor={c.addon}
          title={t('Add supported site')}
          subtitle={t('An addon can read this site. Add the site to read its stories in the app.')}
          onPress={onRunAddon}
        />
      )}
      {!addon && (
        <ListItem
          icon={Puzzle}
          title={t('No addon for this site')}
          subtitle={t('See supported sites')}
          chevron
          onPress={onShowSites}
        />
      )}
      {connection === 'secure' && (
        <ListItem
          icon={Lock}
          iconColor={c.success}
          title={t('Connection is secure')}
          subtitle={t('Data sent to this site is encrypted.')}
        />
      )}
      {connection === 'insecure' && (
        <ListItem
          icon={Unlock}
          iconColor={c.warning}
          title={t('Connection is not secure')}
          subtitle={t('Do not enter passwords or payment details on this site.')}
        />
      )}
      <ListItem icon={CodeXml} title={t('View page source')} onPress={onViewSource} />
      <Divider />
      <AdblockPanel {...adblock} compact />
      <Divider />
      <ListItem
        icon={Cookie}
        title={t('Clear cookies and site data')}
        subtitle={host ? t('Cookies and site data for {host}', { host }) : undefined}
        onPress={onClearSiteData}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md + 2,
    paddingHorizontal: space.lg,
    paddingTop: space.xs,
    paddingBottom: space.md,
  },
});
