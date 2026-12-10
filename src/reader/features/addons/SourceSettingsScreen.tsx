import { useRoute, type RouteProp } from '@react-navigation/native';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { openInBrowser, useAppNavigation, type RootStackParamList } from '../../app/routes';
import {
  BookOpen,
  Eye,
  FolderOpen,
  Globe,
  Languages,
  Power,
  RotateCcw,
  SearchX,
  Trash2,
} from '../../components/icons';
import {
  confirm,
  Divider,
  EmptyState,
  FieldLabel,
  Header,
  ListItem,
  Screen,
  Section,
  Segmented,
  SwitchRow,
  TextField,
  toast,
} from '../../components/ui';
import { msg, t } from '../../i18n';
import { displayUrl } from '../../lib/url';
import { getEngine, languageName } from '../../sources';
import type { ContentType, SourceConfig } from '../../sources/types';
import { useSettings } from '../../store/useSettings';
import { catalogSite } from '../../sources/catalog';
import { getSource, useSource, useSources } from '../../store/useSources';
import { font, radius, space, useTheme } from '../../theme';
import { LanguageSheet } from './LanguageSheet';
import { Favicon } from '../../components/Favicon';

function cleanDir(value: string): string {
  return value.trim().replace(/^\/+|\/+$/g, '') || 'manga';
}

const CONTENT_OPTIONS: { value: ContentType; label: string }[] = [
  { value: 'manga', label: msg('Manga') },
  { value: 'novel', label: msg('Novel') },
];

export function SourceSettingsScreen() {
  const route = useRoute<RouteProp<RootStackParamList, 'SourceSettings'>>();
  const source = useSource(route.params.sourceId);
  const navigation = useAppNavigation();

  if (!source) {
    return (
      <Screen>
        <Header title={t('Source settings')} />
        <EmptyState
          icon={SearchX}
          title={t('Source not found')}
          message={t('This source was deleted or has not been added.')}
          action={{ label: t('Manage addons'), onPress: () => navigation.navigate('Addons') }}
        />
      </Screen>
    );
  }
  return <SourceSettingsBody source={source} />;
}

function SourceSettingsBody({ source }: { source: SourceConfig }) {
  const navigation = useAppNavigation();
  const { c } = useTheme();
  const updateSource = useSources(s => s.updateSource);
  const removeSource = useSources(s => s.removeSource);
  const newTab = useSettings(s => s.openNativeLinksInNewTab);
  const engine = getEngine(source.engine);
  const [langOpen, setLangOpen] = useState(false);
  const [langTarget, setLangTarget] = useState<'site' | 'chapter'>('site');
  const openLang = (target: 'site' | 'chapter') => {
    setLangTarget(target);
    setLangOpen(true);
  };

  const [name, setName] = useState(source.name);
  const [mangaDir, setMangaDir] = useState(source.options?.mangaDir ?? 'manga');
  const pending = useRef({ id: source.id, name, mangaDir });
  useEffect(() => {
    pending.current = { id: source.id, name, mangaDir };
  });

  const commitName = (text: string) => {
    const value = text.trim();
    if (!value) {
      setName(source.name);
    } else if (value !== source.name) {
      updateSource(source.id, { name: value });
    }
  };

  const commitDir = (text: string) => {
    const value = cleanDir(text);
    setMangaDir(value);
    if (value !== (source.options?.mangaDir ?? 'manga')) {
      updateSource(source.id, { options: { ...source.options, mangaDir: value } });
    }
  };

  const allowDir = engine.allowCustomSites;
  useEffect(
    () => () => {
      const { id, name: lastName, mangaDir: lastDir } = pending.current;
      const store = useSources.getState();
      const latest = getSource(id);
      if (!latest) {
        return;
      }
      const patch: Partial<SourceConfig> = {};
      if (lastName.trim() && lastName.trim() !== latest.name) {
        patch.name = lastName.trim();
      }
      const dir = cleanDir(lastDir);
      if (allowDir && dir !== (latest.options?.mangaDir ?? 'manga')) {
        patch.options = { ...latest.options, mangaDir: dir };
      }
      if (Object.keys(patch).length) {
        store.updateSource(id, patch);
      }
    },
    [allowDir],
  );

  const inCatalog = !!catalogSite(source.id);
  const customized = useSources(s => s.sources.some(src => src.id === source.id));
  const remove = async () => {
    const ok = inCatalog
      ? await confirm(
          t('Restore {name}?', { name: source.name }),
          t('Unpins it and resets the name, list folder and so on to the defaults. The site stays on the supported list.'),
          { confirmText: t('Restore') },
        )
      : await confirm(
          t('Delete source {name}?', { name: source.name }),
          t("Bookmarked stories and downloaded chapters from this source are kept, but they won't update anymore."),
          { confirmText: t('Delete'), destructive: true },
        );
    if (!ok) {
      return;
    }
    navigation.goBack();
    removeSource(source.id);
    toast(inCatalog ? t('Restored {name}', { name: source.name }) : t('Deleted {name}', { name: source.name }));
  };

  const chapterLang = source.options?.chapterLang ?? source.lang;

  return (
    <Screen>
      <Header title={source.name} subtitle={t('Source settings')} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <View style={[styles.hero, { backgroundColor: c.surface }]}>
          <Favicon url={source.baseUrl} label={source.name} size={56} tile />
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[font.heading, { color: c.text }]}>
              {source.name}
            </Text>
            <Text numberOfLines={1} style={[font.caption, { color: c.muted }]}>
              {displayUrl(source.baseUrl)}
            </Text>
            <Text style={[font.caption, { color: c.accent }]}>
              {source.builtin
                ? t('Addon {name} · built-in', { name: engine.label })
                : t('Addon {name}', { name: engine.label })}
            </Text>
          </View>
        </View>

        <Section title={t('Info')}>
          <View style={styles.fields}>
            <FieldLabel>{t('Display name')}</FieldLabel>
            <TextField
              value={name}
              onChangeText={setName}
              onEndEditing={e => commitName(e.nativeEvent.text)}
              placeholder={source.id}
              returnKeyType="done"
            />
            {engine.contents.length > 1 && (
              <>
                <FieldLabel>{t('Content type')}</FieldLabel>
                <Segmented
                  options={CONTENT_OPTIONS.map(o => ({ ...o, label: t(o.label) }))}
                  value={source.content}
                  onChange={content => updateSource(source.id, { content })}
                />
              </>
            )}
          </View>
          <ListItem
            icon={Languages}
            title={t('Site language')}
            subtitle={languageName(source.lang)}
            chevron
            onPress={() => openLang('site')}
          />
          {source.engine === 'mangadex' && (
            <>
              <Divider inset={52} />
              <ListItem
                icon={BookOpen}
                title={t('Chapter language')}
                subtitle={t('Only stories and chapters in {language}', { language: languageName(chapterLang) })}
                chevron
                onPress={() => openLang('chapter')}
              />
            </>
          )}
        </Section>

        <Section>
          <SwitchRow
            icon={Power}
            title={t('Pin site')}
            subtitle={t('Pinned sites show on Home and in Library › Sites, and are used when searching all sites.')}
            value={source.enabled}
            onValueChange={enabled => updateSource(source.id, { enabled })}
          />
          <Divider inset={52} />
          <SwitchRow
            icon={Eye}
            title={t('18+ content')}
            subtitle={t('18+ sources only show when adult content is turned on in Settings.')}
            value={source.nsfw}
            onValueChange={nsfw => updateSource(source.id, { nsfw })}
          />
        </Section>

        {engine.allowCustomSites && (
          <Section
            title={t('Story list')}
            footer={t('The path of the theme\'s list page, e.g. "manga", "series", "comics". Now loading from {url}', {
              url: `${displayUrl(source.baseUrl)}/${source.options?.mangaDir ?? 'manga'}/`,
            })}
          >
            <View style={styles.fields}>
              <FieldLabel>{t('List folder')}</FieldLabel>
              <TextField
                icon={FolderOpen}
                value={mangaDir}
                onChangeText={setMangaDir}
                onEndEditing={e => commitDir(e.nativeEvent.text)}
                placeholder="manga"
                autoCapitalize="none"
                autoCorrect={false}
                returnKeyType="done"
              />
            </View>
          </Section>
        )}

        <Section>
          <ListItem
            icon={BookOpen}
            title={t('Open catalog')}
            chevron
            onPress={() => navigation.navigate('Catalog', { sourceId: source.id })}
          />
          <Divider inset={52} />
          <ListItem
            icon={Globe}
            title={t('Open home page in the browser')}
            subtitle={displayUrl(source.baseUrl)}
            onPress={() => openInBrowser(navigation, source.baseUrl, { newTab })}
          />
          <Divider inset={52} />
          <ListItem
            icon={inCatalog ? RotateCcw : Trash2}
            title={inCatalog ? t('Restore defaults') : t('Delete source')}
            subtitle={
              source.builtin
                ? t("Built-in source, can't be deleted — unpin it if you don't use it.")
                : inCatalog
                  ? t('A site on the supported list: this only unpins it and drops your changes.')
                  : undefined
            }
            destructive={!inCatalog}
            disabled={source.builtin || (inCatalog && !customized)}
            onPress={remove}
          />
        </Section>
      </ScrollView>

      <LanguageSheet
        visible={langOpen}
        onClose={() => setLangOpen(false)}
        value={langTarget === 'chapter' ? chapterLang : source.lang}
        title={langTarget === 'chapter' ? t('Chapter language') : t('Site language')}
        onSelect={code =>
          langTarget === 'chapter'
            ? updateSource(source.id, { options: { ...source.options, chapterLang: code } })
            : updateSource(source.id, { lang: code })
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, gap: 2 },
  content: { paddingVertical: space.lg, gap: space.lg },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.lg,
    marginHorizontal: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
  },
  fields: { paddingHorizontal: space.lg, paddingBottom: space.md },
});
