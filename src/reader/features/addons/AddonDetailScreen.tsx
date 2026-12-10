import { useRoute, type RouteProp } from '@react-navigation/native';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { addonEntries, uninstallAddon, useAddonRevision } from '../../addons/registry';
import { SDK_VERSION } from '../../addons/sdk';
import { installFromRepo, pendingUpdates, useAddonRepo } from '../../addons/updater';
import { useAppNavigation, type RootStackParamList } from '../../app/routes';
import { Favicon } from '../../components/Favicon';
import { Plus, Puzzle, RefreshCw, RotateCcw, Trash2 } from '../../components/icons';
import {
  Button,
  confirm,
  Divider,
  EmptyState,
  Header,
  ListItem,
  Screen,
  Section,
  toast,
} from '../../components/ui';
import { t } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { getHost } from '../../lib/url';
import { languageName } from '../../sources';
import { catalogSources } from '../../sources/catalog';
import type { SourceConfig } from '../../sources/types';
import { useSettings } from '../../store/useSettings';
import { useSources } from '../../store/useSources';
import { font, radius, space, useTheme } from '../../theme';
import { AddonIcon, addonHomeUrl, contentLabel } from './AddonsTab';

/** Sites shown on the detail screen before "See all". */
const SITE_PREVIEW = 5;

export function AddonDetailScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'AddonDetail'>>();
  const { uid } = route.params;
  const navigation = useAppNavigation();
  const { c } = useTheme();
  useAddonRevision(state => state.revision);
  const stored = useSources(s => s.sources);
  const repoUrl = useSettings(s => s.addonRepoUrl);
  const snapshot = useAddonRepo(s => s.snapshot);
  const busy = useAddonRepo(s => s.busy.includes(uid));
  const entry = addonEntries().find(e => e.info.uid === uid);

  const sites = useMemo(() => {
    const byId = new Map<string, SourceConfig>(catalogSources().filter(s => s.engine === uid).map(s => [s.id, s]));
    for (const s of stored) {
      if (s.engine === uid && !s.nsfw) {
        byId.set(s.id, s);
      }
    }
    return [...byId.values()].sort((a, b) => Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name));
    // The addon revision changes the catalog too.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, stored, entry?.info.version]);

  if (!entry) {
    return (
      <Screen>
        <Header title="Addon" />
        <EmptyState icon={Puzzle} title={t('Addon not found')} message={t('This addon is no longer in the app.')} />
      </Screen>
    );
  }

  const { info } = entry;
  const manifest = repoUrl && snapshot?.url === repoUrl ? snapshot.manifest : undefined;
  const update = pendingUpdates(manifest).find(e => e.uid === uid);
  const fromRepoOnly = entry.origin === 'update' && entry.builtinVersion === undefined;
  const updatedBuiltin = entry.origin === 'update' && entry.builtinVersion !== undefined;
  const source = fromRepoOnly
    ? t('Installed from repo')
    : updatedBuiltin
      ? t('Updated from repo')
      : t('Built into the app');

  const runUpdate = async () => {
    if (!update || !repoUrl) {
      return;
    }
    try {
      const pkg = await installFromRepo(update, repoUrl);
      toast(t('Updated {name} to v{version}', { name: pkg.info.label, version: pkg.info.version }));
    } catch (error) {
      toast(t('Could not update: {error}', { error: errorMessage(error) }));
    }
  };

  const restore = async () => {
    const ok = await confirm(
      t('Remove the update of {name}?', { name: info.label }),
      t('The addon goes back to the version built into the app (v{version}).', { version: String(entry.builtinVersion) }),
      { confirmText: t('Remove update') },
    );
    if (ok) {
      uninstallAddon(uid);
      toast(t('{name}: back to the built-in version', { name: info.label }));
    }
  };

  const remove = async () => {
    const ok = await confirm(
      t('Remove {name}?', { name: info.label }),
      t("Sites that use this addon won't open in the app's own view until you install it again."),
      { confirmText: t('Remove addon'), destructive: true },
    );
    if (ok) {
      uninstallAddon(uid);
      toast(t('Removed {name}', { name: info.label }));
      navigation.goBack();
    }
  };

  return (
    <Screen>
      <Header title="Addon" />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.hero, { backgroundColor: c.surface }]}>
          <View style={styles.heroTop}>
            <AddonIcon size={64} url={addonHomeUrl(info)} />
            <View style={styles.flex}>
              <Text numberOfLines={2} style={[font.title, { color: c.text }]}>
                {info.label}
              </Text>
              <Text style={[font.label, { color: c.textSecondary }]}>
                {t('Version {version}', { version: info.version })} · {source}
              </Text>
              <Text style={[font.caption, { color: c.muted }]}>
                {[contentLabel(info.content), info.allowCustomSites ? t('other sites can be added') : '']
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
          </View>
          {(update || updatedBuiltin || fromRepoOnly) && (
            <View style={styles.actions}>
              {update && (
                <Button
                  title={
                    update.sdk > SDK_VERSION
                      ? t('v{version} needs a newer app', { version: update.version })
                      : t('Update to v{version}', { version: update.version })
                  }
                  icon={RefreshCw}
                  disabled={update.sdk > SDK_VERSION}
                  loading={busy}
                  onPress={runUpdate}
                  style={styles.flex}
                />
              )}
              {updatedBuiltin && (
                <Button
                  title={t('Back to built-in (v{version})', { version: String(entry.builtinVersion) })}
                  icon={RotateCcw}
                  variant="secondary"
                  onPress={restore}
                  style={styles.flex}
                />
              )}
              {fromRepoOnly && (
                <Button title={t('Remove addon')} icon={Trash2} variant="danger" onPress={remove} style={styles.flex} />
              )}
            </View>
          )}
        </View>

        {!!info.desc && (
          <Section title={t('About|addon')}>
            <Text style={[font.body, styles.desc, { color: c.textSecondary }]}>{t(info.desc)}</Text>
          </Section>
        )}

        <Section title={t('Sites · {count}', { count: sites.length })}>
          {sites.slice(0, SITE_PREVIEW).map((site, index) => (
            <View key={site.id}>
              {index > 0 && <Divider inset={68} />}
              <ListItem
                title={site.name}
                subtitle={`${getHost(site.baseUrl)} · ${languageName(site.lang)}`}
                left={<Favicon url={site.baseUrl} label={site.name} size={36} tile />}
                chevron
                onPress={() => navigation.navigate('Catalog', { sourceId: site.id })}
                onLongPress={() => navigation.navigate('SourceSettings', { sourceId: site.id })}
              />
            </View>
          ))}
          {sites.length > SITE_PREVIEW && (
            <>
              <Divider />
              <ListItem
                title={t('See all {count} sites', { count: sites.length })}
                chevron
                onPress={() => navigation.navigate('Addons', { engine: uid, tab: 'sites' })}
              />
            </>
          )}
          {info.allowCustomSites && (
            <>
              {sites.length > 0 && <Divider />}
              <ListItem
                title={t('Add a site that uses this addon')}
                icon={Plus}
                iconColor={c.accent}
                onPress={() => navigation.navigate('AddSite', { engine: uid })}
              />
            </>
          )}
          {!sites.length && !info.allowCustomSites && (
            <Text style={[font.body, styles.desc, { color: c.muted }]}>{t('This addon has no sites yet.')}</Text>
          )}
        </Section>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: space.sm, paddingBottom: space.xl, gap: space.xl },
  hero: { marginHorizontal: space.lg, padding: space.lg, gap: space.lg, borderRadius: radius.lg },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  desc: { padding: space.lg },
});
