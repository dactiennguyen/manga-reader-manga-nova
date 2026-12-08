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
import { errorMessage } from '../../lib/http';
import { getHost } from '../../lib/url';
import { languageName } from '../../sources';
import { catalogSources } from '../../sources/catalog';
import type { SourceConfig } from '../../sources/types';
import { useSettings } from '../../store/useSettings';
import { useSources } from '../../store/useSources';
import { font, radius, space, useTheme } from '../../theme';
import { AddonIcon, addonHomeUrl, contentLabel } from './AddonsTab';

/** Sites shown on the detail screen before "Xem tất cả". */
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
        <EmptyState icon={Puzzle} title="Không tìm thấy addon" message="Addon này không còn trong app." />
      </Screen>
    );
  }

  const { info } = entry;
  const manifest = repoUrl && snapshot?.url === repoUrl ? snapshot.manifest : undefined;
  const update = pendingUpdates(manifest).find(e => e.uid === uid);
  const fromRepoOnly = entry.origin === 'update' && entry.builtinVersion === undefined;
  const updatedBuiltin = entry.origin === 'update' && entry.builtinVersion !== undefined;
  const source = fromRepoOnly ? 'Cài từ kho' : updatedBuiltin ? 'Cập nhật từ kho' : 'Có sẵn trong app';

  const runUpdate = async () => {
    if (!update || !repoUrl) {
      return;
    }
    try {
      const pkg = await installFromRepo(update, repoUrl);
      toast(`Đã cập nhật ${pkg.info.label} v${pkg.info.version}`);
    } catch (error) {
      toast(`Không cập nhật được: ${errorMessage(error)}`);
    }
  };

  const restore = async () => {
    const ok = await confirm(
      `Gỡ bản cập nhật của ${info.label}?`,
      `Addon sẽ quay về bản có sẵn trong app (v${entry.builtinVersion}).`,
      { confirmText: 'Gỡ bản cập nhật' },
    );
    if (ok) {
      uninstallAddon(uid);
      toast(`${info.label}: đã về bản có sẵn`);
    }
  };

  const remove = async () => {
    const ok = await confirm(
      `Gỡ ${info.label}?`,
      'Các site dùng addon này sẽ không mở được bằng giao diện của app cho tới khi bạn cài lại.',
      { confirmText: 'Gỡ addon', destructive: true },
    );
    if (ok) {
      uninstallAddon(uid);
      toast(`Đã gỡ ${info.label}`);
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
                Phiên bản {info.version} · {source}
              </Text>
              <Text style={[font.caption, { color: c.muted }]}>
                {[contentLabel(info.content), info.allowCustomSites ? 'thêm được site khác' : ''].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </View>
          {(update || updatedBuiltin || fromRepoOnly) && (
            <View style={styles.actions}>
              {update && (
                <Button
                  title={update.sdk > SDK_VERSION ? `v${update.version} cần app mới hơn` : `Cập nhật lên v${update.version}`}
                  icon={RefreshCw}
                  disabled={update.sdk > SDK_VERSION}
                  loading={busy}
                  onPress={runUpdate}
                  style={styles.flex}
                />
              )}
              {updatedBuiltin && (
                <Button
                  title={`Về bản có sẵn (v${entry.builtinVersion})`}
                  icon={RotateCcw}
                  variant="secondary"
                  onPress={restore}
                  style={styles.flex}
                />
              )}
              {fromRepoOnly && (
                <Button title="Gỡ addon" icon={Trash2} variant="danger" onPress={remove} style={styles.flex} />
              )}
            </View>
          )}
        </View>

        {!!info.desc && (
          <Section title="Giới thiệu">
            <Text style={[font.body, styles.desc, { color: c.textSecondary }]}>{info.desc}</Text>
          </Section>
        )}

        <Section title={`Site · ${sites.length}`}>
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
                title={`Xem tất cả ${sites.length} site`}
                chevron
                onPress={() => navigation.navigate('Addons', { engine: uid, tab: 'sites' })}
              />
            </>
          )}
          {info.allowCustomSites && (
            <>
              {sites.length > 0 && <Divider />}
              <ListItem
                title="Thêm site dùng addon này"
                icon={Plus}
                iconColor={c.accent}
                onPress={() => navigation.navigate('AddSite', { engine: uid })}
              />
            </>
          )}
          {!sites.length && !info.allowCustomSites && (
            <Text style={[font.body, styles.desc, { color: c.muted }]}>Addon này chưa có site nào.</Text>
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
