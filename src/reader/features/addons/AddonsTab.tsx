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
import { errorMessage } from '../../lib/http';
import { getHost } from '../../lib/url';
import { formatRelative } from '../../lib/time';
import { catalogSources } from '../../sources/catalog';
import type { ContentType } from '../../sources/types';
import { useSettings } from '../../store/useSettings';
import { useSources } from '../../store/useSources';
import { font, radius, space, useTheme } from '../../theme';

const CONTENT_NAME: Record<ContentType, string> = { manga: 'Truyện tranh', novel: 'Tiểu thuyết' };

export function contentLabel(content: ContentType[] | undefined): string {
  return (content ?? []).map(k => CONTENT_NAME[k]).join(', ');
}

export function describeReport(report: UpdateReport): string {
  const parts: string[] = [];
  if (report.installed.length) {
    parts.push(`Đã cập nhật ${report.installed.map(a => `${a.label} v${a.version}`).join(', ')}`);
  }
  if (report.needsAppUpdate.length) {
    parts.push(`Cần bản app mới hơn cho ${report.needsAppUpdate.join(', ')}`);
  }
  if (report.errors.length) {
    parts.push(`Lỗi: ${report.errors.join('; ')}`);
  }
  return parts.join('. ') || 'Mọi addon đều đã là bản mới nhất';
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

  const install = async (entry: ManifestEntry, verb: 'Đã cài' | 'Đã cập nhật') => {
    if (!repoUrl) {
      return;
    }
    try {
      const pkg = await installFromRepo(entry, repoUrl);
      toast(`${verb} ${pkg.info.label} v${pkg.info.version}`);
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
      toast(`Không cập nhật được: ${errorMessage(error)}`);
    } finally {
      setUpdatingAll(false);
    }
  };

  const tooNew = (entry: ManifestEntry) => (entry.sdk ?? 1) > SDK_VERSION;

  const installedMeta = (entry: AddonEntry) =>
    [
      `v${entry.info.version}`,
      `${siteCount(entry.info.uid)} site`,
      contentLabel(entry.info.content),
      entry.origin === 'update' ? 'từ kho' : '',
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
          title={`Có bản cập nhật · ${updates.length}`}
          action={
            updates.length > 1 ? (
              <Button title="Cập nhật tất cả" variant="ghost" small loading={updatingAll} onPress={updateAll} />
            ) : undefined
          }
        >
          {updates.map((entry, index) => (
            <View key={entry.uid}>
              {index > 0 && <Divider inset={72} />}
              <AddonRow
                title={entryLabel(entry)}
                iconUrl={addonHomeUrl(addonInfo(entry.uid))}
                meta={tooNew(entry) ? `v${entry.version} cần bản app mới hơn` : `v${entry.version} đã có trong kho`}
                onPress={() => navigation.navigate('AddonDetail', { uid: entry.uid })}
                action={
                  <Button
                    title="Cập nhật"
                    small
                    disabled={tooNew(entry) || updatingAll}
                    loading={busy.includes(entry.uid)}
                    onPress={() => install(entry, 'Đã cập nhật')}
                  />
                }
              />
            </View>
          ))}
        </Section>
      )}

      <Section title={`Đã cài · ${entries.length}`}>
        {entries.map((entry, index) => (
          <View key={entry.info.uid}>
            {index > 0 && <Divider inset={72} />}
            <AddonRow
              title={entry.info.label}
              iconUrl={addonHomeUrl(entry.info)}
              meta={installedMeta(entry)}
              desc={entry.info.desc}
              onPress={() => navigation.navigate('AddonDetail', { uid: entry.info.uid })}
              action={
                updateByUid.has(entry.info.uid) ? (
                  <View style={[styles.dot, { backgroundColor: c.accent }]} accessibilityLabel="Có bản cập nhật" />
                ) : undefined
              }
            />
          </View>
        ))}
      </Section>

      {available.length > 0 && (
        <Section title={`Có trong kho · ${available.length}`}>
          {available.map((entry, index) => (
            <View key={entry.uid}>
              {index > 0 && <Divider inset={72} />}
              <AddonRow
                title={entryLabel(entry)}
                meta={[
                  `v${entry.version}`,
                  entry.sites !== undefined ? `${entry.sites} site` : '',
                  contentLabel(entry.content),
                  tooNew(entry) ? 'cần bản app mới hơn' : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
                desc={entry.desc}
                action={
                  <Button
                    title="Cài"
                    icon={Plus}
                    small
                    disabled={tooNew(entry)}
                    loading={busy.includes(entry.uid)}
                    onPress={() => install(entry, 'Đã cài')}
                  />
                }
              />
            </View>
          ))}
        </Section>
      )}

      <Section
        title="Kho addon"
        footer="Addon chạy code đọc trang ngay trong app. Chỉ thêm kho bạn tin tưởng. App chỉ nhận gói đúng mã sha256 ghi trong kho và chạy thử được."
      >
        {repoUrl ? (
          <>
            <ListItem
              title={getHost(repoUrl) || repoUrl}
              subtitle={
                repoError
                  ? `Không đọc được kho: ${repoError}`
                  : snapshot?.url === repoUrl
                    ? `${snapshot.manifest.addons.length} addon · kiểm tra ${formatRelative(snapshot.fetchedAt)}`
                    : 'Chưa đọc kho'
              }
              icon={Link}
              onPress={() => setRepoOpen(true)}
              right={
                <IconButton
                  icon={RefreshCw}
                  onPress={refresh}
                  disabled={loading}
                  accessibilityLabel="Đọc lại kho addon"
                />
              }
            />
            <Divider inset={52} />
            <SwitchRow
              icon={RefreshCw}
              title="Tự cập nhật addon"
              subtitle="Mỗi ngày một lần khi mở app, chỉ cập nhật addon đã cài"
              value={autoUpdate}
              onValueChange={autoUpdateAddons => set({ autoUpdateAddons })}
            />
          </>
        ) : (
          <ListItem
            title="Thêm kho addon"
            subtitle="Dán URL manifest.json để cài và cập nhật addon mà không cần cập nhật app"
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
    toast('Đã gỡ kho addon. Addon đã cài vẫn giữ nguyên.');
  };

  return (
    <Dialog
      visible={visible}
      onClose={onClose}
      title={repoUrl ? 'Kho addon' : 'Thêm kho addon'}
      message="URL tới file manifest.json của kho."
      actions={[
        ...(repoUrl ? [{ label: 'Gỡ kho', variant: 'danger' as const, onPress: remove }] : []),
        { label: 'Huỷ', variant: 'ghost' as const, onPress: onClose },
        { label: 'Lưu', variant: 'primary' as const, disabled: !valid, onPress: save },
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
