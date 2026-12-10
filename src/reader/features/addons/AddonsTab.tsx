import { useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';

import { addonEntries, addonInfo, useAddonRevision, type AddonEntry } from '../../addons/registry';
import { SDK_VERSION } from '../../addons/sdk';
import type { AddonInfo } from '../../addons/types';
import {
  checkAddonUpdates,
  entryLabel,
  forgetRepo,
  installFromRepo,
  notInstalled,
  pendingUpdates,
  refreshRepo,
  useAddonRepo,
  type ManifestEntry,
  type UpdateReport,
} from '../../addons/updater';
import { useAppNavigation } from '../../app/routes';
import { Favicon } from '../../components/Favicon';
import { Dialog } from '../../components/Sheet';
import { Link, Plus, Puzzle, RefreshCw } from '../../components/icons';
import { Button, Divider, IconButton, ListItem, Section, SwitchRow, TextField, toast } from '../../components/ui';
import { msg, t, tn } from '../../i18n';
import { errorMessage } from '../../lib/http';
import { getHost } from '../../lib/url';
import { formatRelative } from '../../lib/time';
import { catalogSources } from '../../sources/catalog';
import type { ContentType } from '../../sources/types';
import { useSettings } from '../../store/useSettings';
import { useSources } from '../../store/useSources';
import { font, radius, space, useTheme } from '../../theme';

const CONTENT_NAME: Record<ContentType, string> = { manga: msg('Manga'), novel: msg('Novel') };

export function contentLabel(content: ContentType[] | undefined): string {
  return (content ?? []).map(k => t(CONTENT_NAME[k])).join(', ');
}

export function describeReport(report: UpdateReport): string {
  const parts: string[] = [];
  if (report.installed.length) {
    parts.push(t('Updated {names}', { names: report.installed.map(a => `${a.label} v${a.version}`).join(', ') }));
  }
  if (report.needsAppUpdate.length) {
    parts.push(t('A newer app is needed for {names}', { names: report.needsAppUpdate.join(', ') }));
  }
  if (report.errors.length) {
    parts.push(t('Errors: {errors}', { errors: report.errors.join('; ') }));
  }
  return parts.join('. ') || t('All addons are up to date');
}

/** Sites an addon reads: the ones it ships with plus the ones the user added. */
export function useAddonSiteCount(): (uid: string) => number {
  const stored = useSources(s => s.sources);
  const catalog = catalogSources();
  return uid => {
    const ids = new Set(catalog.filter(s => s.engine === uid).map(s => s.id));
    for (const s of stored) {
      if (s.engine === uid) {
        ids.add(s.id);
      }
    }
    return ids.size;
  };
}

/** The site of an addon made for one site, whose favicon stands for the addon. */
export function addonHomeUrl(info: AddonInfo | undefined): string | undefined {
  const sites = Object.entries(info?.siteInfo ?? {});
  if (sites.length !== 1 || !sites[0][1].builtin) {
    return undefined;
  }
  const [host, site] = sites[0];
  return site.url ?? `https://${host}`;
}

/** A theme addon shows the puzzle; an addon for one site shows that site's favicon. */
export function AddonIcon({ size = 44, url }: { size?: number; url?: string }) {
  const { c } = useTheme();
  if (url) {
    return <Favicon url={url} size={size} tile />;
  }
  return (
    <View style={[styles.icon, { width: size, height: size, backgroundColor: c.accentSoft }]}>
      <Puzzle size={Math.round(size * 0.55)} color={c.accent} />
    </View>
  );
}

function AddonRow({
  title,
  meta,
  desc,
  onPress,
  action,
  iconUrl,
}: {
  title: string;
  meta: string;
  desc?: string;
  onPress?: () => void;
  action?: ReactNode;
  iconUrl?: string;
}) {
  const { c } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      android_ripple={{ color: c.border }}
      style={styles.row}
    >
      <AddonIcon url={iconUrl} />
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[font.heading, { color: c.text }]}>
          {title}
        </Text>
        <Text numberOfLines={1} style={[font.caption, { color: c.textSecondary }]}>
          {meta}
        </Text>
        {!!desc && (
          <Text numberOfLines={2} style={[font.caption, { color: c.muted }]}>
            {desc}
          </Text>
        )}
      </View>
      {action}
    </Pressable>
  );
}

/** "Addon" tab of the Sources screen: what is installed, what the repo offers, and the repo itself. */
export function AddonsTab() {
  const navigation = useAppNavigation();
  const { c } = useTheme();
  useAddonRevision(state => state.revision);
  const entries = addonEntries().sort((a, b) => a.info.label.localeCompare(b.info.label));
  const siteCount = useAddonSiteCount();
  const repoUrl = useSettings(s => s.addonRepoUrl);
  const autoUpdate = useSettings(s => s.autoUpdateAddons);
  const set = useSettings(s => s.set);
  const snapshot = useAddonRepo(s => s.snapshot);
  const loading = useAddonRepo(s => s.loading);
  const repoError = useAddonRepo(s => s.error);
  const busy = useAddonRepo(s => s.busy);
  const [repoOpen, setRepoOpen] = useState(false);
  const [updatingAll, setUpdatingAll] = useState(false);

  const manifest = repoUrl && snapshot?.url === repoUrl ? snapshot.manifest : undefined;
  const updates = pendingUpdates(manifest);
  const updateByUid = new Map(updates.map(entry => [entry.uid, entry]));
  const available = notInstalled(manifest);

  const refresh = async () => {
    if (repoUrl) {
      await refreshRepo(repoUrl);
    }
  };

  const install = async (entry: ManifestEntry, verb: 'installed' | 'updated') => {
    if (!repoUrl) {
      return;
    }
    try {
      const pkg = await installFromRepo(entry, repoUrl);
      const params = { name: pkg.info.label, version: pkg.info.version };
      toast(verb === 'installed' ? t('Installed {name} v{version}', params) : t('Updated {name} v{version}', params));
    } catch (error) {
      toast(`${entryLabel(entry)}: ${errorMessage(error)}`);
    }
  };

  const updateAll = async () => {
    if (!repoUrl) {
      return;
    }
    setUpdatingAll(true);
    try {
      toast(describeReport(await checkAddonUpdates(repoUrl)));
    } catch (error) {
      toast(t('Could not update: {error}', { error: errorMessage(error) }));
    } finally {
      setUpdatingAll(false);
    }
  };

  const tooNew = (entry: ManifestEntry) => (entry.sdk ?? 1) > SDK_VERSION;

  const installedMeta = (entry: AddonEntry) =>
    [
      `v${entry.info.version}`,
      tn(siteCount(entry.info.uid), '{count} site', '{count} sites'),
      contentLabel(entry.info.content),
      entry.origin === 'update' ? t('from repo') : '',
    ]
      .filter(Boolean)
      .join(' · ');

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      refreshControl={
        repoUrl ? (
          <RefreshControl refreshing={loading} onRefresh={refresh} colors={[c.accent]} progressBackgroundColor={c.surface} />
        ) : undefined
      }
    >
      {updates.length > 0 && (
        <Section
          title={t('Updates available · {count}', { count: updates.length })}
          action={
            updates.length > 1 ? (
              <Button title={t('Update all')} variant="ghost" small loading={updatingAll} onPress={updateAll} />
            ) : undefined
          }
        >
          {updates.map((entry, index) => (
            <View key={entry.uid}>
              {index > 0 && <Divider inset={72} />}
              <AddonRow
                title={entryLabel(entry)}
                iconUrl={addonHomeUrl(addonInfo(entry.uid))}
                meta={
                  tooNew(entry)
                    ? t('v{version} needs a newer app', { version: entry.version })
                    : t('v{version} is in the repo', { version: entry.version })
                }
                onPress={() => navigation.navigate('AddonDetail', { uid: entry.uid })}
                action={
                  <Button
                    title={t('Update')}
                    small
                    disabled={tooNew(entry) || updatingAll}
                    loading={busy.includes(entry.uid)}
                    onPress={() => install(entry, 'updated')}
                  />
                }
              />
            </View>
          ))}
        </Section>
      )}

      <Section title={t('Installed · {count}', { count: entries.length })}>
        {entries.map((entry, index) => (
          <View key={entry.info.uid}>
            {index > 0 && <Divider inset={72} />}
            <AddonRow
              title={entry.info.label}
              iconUrl={addonHomeUrl(entry.info)}
              meta={installedMeta(entry)}
              desc={t(entry.info.desc)}
              onPress={() => navigation.navigate('AddonDetail', { uid: entry.info.uid })}
              action={
                updateByUid.has(entry.info.uid) ? (
                  <View style={[styles.dot, { backgroundColor: c.accent }]} accessibilityLabel={t('Update available')} />
                ) : undefined
              }
            />
          </View>
        ))}
      </Section>

      {available.length > 0 && (
        <Section title={t('In the repo · {count}', { count: available.length })}>
          {available.map((entry, index) => (
            <View key={entry.uid}>
              {index > 0 && <Divider inset={72} />}
              <AddonRow
                title={entryLabel(entry)}
                meta={[
                  `v${entry.version}`,
                  entry.sites !== undefined ? tn(entry.sites, '{count} site', '{count} sites') : '',
                  contentLabel(entry.content),
                  tooNew(entry) ? t('needs a newer app') : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                desc={entry.desc && t(entry.desc)}
                action={
                  <Button
                    title={t('Install')}
                    icon={Plus}
                    small
                    disabled={tooNew(entry)}
                    loading={busy.includes(entry.uid)}
                    onPress={() => install(entry, 'installed')}
                  />
                }
              />
            </View>
          ))}
        </Section>
      )}

      <Section
        title={t('Addon repo')}
        footer={t(
          'Addons run page-reading code inside the app. Only add repos you trust. The app only accepts packages that match the sha256 listed in the repo and that run in a test.',
        )}
      >
        {repoUrl ? (
          <>
            <ListItem
              title={getHost(repoUrl) || repoUrl}
              subtitle={
                repoError
                  ? t('Could not read the repo: {error}', { error: repoError })
                  : snapshot?.url === repoUrl
                    ? tn(snapshot.manifest.addons.length, '{count} addon · checked {time}', '{count} addons · checked {time}', {
                        time: formatRelative(snapshot.fetchedAt),
                      })
                    : t('Repo not read yet')
              }
              icon={Link}
              onPress={() => setRepoOpen(true)}
              right={
                <IconButton
                  icon={RefreshCw}
                  onPress={refresh}
                  disabled={loading}
                  accessibilityLabel={t('Reload addon repo')}
                />
              }
            />
            <Divider inset={52} />
            <SwitchRow
              icon={RefreshCw}
              title={t('Update addons automatically')}
              subtitle={t('Once a day when the app opens, installed addons only')}
              value={autoUpdate}
              onValueChange={autoUpdateAddons => set({ autoUpdateAddons })}
            />
          </>
        ) : (
          <ListItem
            title={t('Add addon repo')}
            subtitle={t('Paste a manifest.json URL to install and update addons without updating the app')}
            icon={Plus}
            onPress={() => setRepoOpen(true)}
          />
        )}
      </Section>

      <RepoDialog visible={repoOpen} onClose={() => setRepoOpen(false)} />
    </ScrollView>
  );
}

function RepoDialog({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const repoUrl = useSettings(s => s.addonRepoUrl);
  const set = useSettings(s => s.set);
  const [draft, setDraft] = useState(repoUrl);
  const [shownFor, setShownFor] = useState(false);
  if (visible !== shownFor) {
    setShownFor(visible);
    if (visible) {
      setDraft(repoUrl);
    }
  }
  const value = draft.trim();
  const valid = /^https?:\/\/\S+$/i.test(value);

  const save = () => {
    set({ addonRepoUrl: value });
    onClose();
    refreshRepo(value);
  };
  const remove = () => {
    set({ addonRepoUrl: '' });
    forgetRepo();
    onClose();
    toast(t('Addon repo removed. Installed addons stay.'));
  };

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={repoUrl ? t('Addon repo') : t('Add addon repo')}
      message={t("URL of the repo's manifest.json file.")}
      actions={[
        ...(repoUrl ? [{ label: t('Remove repo'), variant: 'danger' as const, onPress: remove }] : []),
        { label: t('Cancel'), variant: 'ghost' as const, onPress: onClose },
        { label: t('Save'), variant: 'primary' as const, disabled: !valid, onPress: save },
      ]}
    >
      <TextField
        icon={Link}
        value={draft}
        onChangeText={setDraft}
        placeholder="https://…/manifest.json"
        autoCapitalize="none"
        autoCorrect={false}
        autoFocus
        keyboardType="url"
        returnKeyType="done"
        onSubmitEditing={() => valid && save()}
      />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { paddingTop: space.md, paddingBottom: space.xl, gap: space.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 72, padding: space.lg },
  icon: { borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
