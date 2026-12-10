import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { ErrorView } from '../../components/ErrorView';
import { Sheet } from '../../components/Sheet';
import { X } from '../../components/icons';
import { Button, Chip, SearchField } from '../../components/ui';
import { t } from '../../i18n';
import type { Genre, SourceConfig } from '../../sources/types';
import { font, space, useTheme } from '../../theme';
import { getCachedGenres, loadGenres } from './genreCache';
import { RecentSearches } from './RecentSearches';
import { useRequestToken } from './useRequestToken';

const FILTER_THRESHOLD = 24;

export function CatalogFilterSheet({
  visible,
  onClose,
  source,
  query,
  genre,
  onSearch,
  onGenre,
  onClear,
}: {
  visible: boolean;
  onClose: () => void;
  source: SourceConfig;
  query: string;
  genre?: Genre;
  onSearch: (query: string) => void;
  onGenre: (genre: Genre) => void;
  onClear: () => void;
}) {
  const { c } = useTheme();
  const [input, setInput] = useState(query);
  const [genres, setGenres] = useState<Genre[] | undefined>(() => getCachedGenres(source));
  const [error, setError] = useState<unknown>();
  const [genreFilter, setGenreFilter] = useState('');
  const token = useRequestToken();

  const load = useCallback(() => {
    const ticket = token.next();
    setError(undefined);
    loadGenres(source).then(
      list => token.isCurrent(ticket) && setGenres(list),
      e => token.isCurrent(ticket) && setError(e),
    );
  }, [source, token]);

  useEffect(() => {
    if (visible && !genres) {
      load();
    }
  }, [visible, genres, load]);

  const shownGenres = useMemo(() => {
    const q = genreFilter.trim().toLowerCase();
    return q && genres ? genres.filter(g => g.name.toLowerCase().includes(q)) : genres ?? [];
  }, [genres, genreFilter]);

  const submit = (raw: string) => {
    const q = raw.trim();
    if (!q) {
      return;
    }
    onSearch(q);
    onClose();
  };

  const pickGenre = (next: Genre) => {
    onGenre(next);
    onClose();
  };

  let genreBody;
  if (genres) {
    genreBody = genres.length ? (
      <>
        {genres.length > FILTER_THRESHOLD && (
          <SearchField
            value={genreFilter}
            onChangeText={setGenreFilter}
            onClear={() => setGenreFilter('')}
            placeholder={t('Filter genres')}
            style={styles.field}
          />
        )}
        <View style={styles.chips}>
          {shownGenres.map(g => (
            <Chip key={g.id} label={g.name} selected={g.id === genre?.id} onPress={() => pickGenre(g)} />
          ))}
        </View>
        {!shownGenres.length && (
          <Text style={[font.body, styles.message, { color: c.muted }]}>{t('No matching genres.')}</Text>
        )}
      </>
    ) : (
      <Text style={[font.body, styles.message, { color: c.muted }]}>
        {t("This site doesn't provide a genre list.")}
      </Text>
    );
  } else if (error) {
    genreBody = <ErrorView error={error} onRetry={load} style={styles.inline} />;
  } else {
    genreBody = (
      <View style={styles.loading}>
        <ActivityIndicator color={c.accent} />
        <Text style={[font.body, { color: c.muted }]}>{t('Loading genres…')}</Text>
      </View>
    );
  }

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t('Search & filter')}
      subtitle={source.name}
      right={
        (!!query || !!genre) && (
          <Button
            title={t('Clear filters')}
            icon={X}
            variant="ghost"
            small
            onPress={() => {
              onClear();
              onClose();
            }}
          />
        )
      }
    >
      <SearchField
        value={input}
        onChangeText={setInput}
        onClear={() => setInput('')}
        onSubmitEditing={() => submit(input)}
        placeholder={t('Search by story title')}
        style={styles.field}
      />
      <RecentSearches filter={input} onPick={submit} limit={5} embedded />
      <Text style={[font.overline, styles.title, { color: c.muted }]}>
        {genres?.length ? t('Genres ({count})', { count: genres.length }) : t('Genres')}
      </Text>
      {genreBody}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  field: { marginHorizontal: space.lg, marginBottom: space.sm },
  title: { paddingHorizontal: space.lg + 2, paddingTop: space.sm, paddingBottom: space.sm },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingBottom: space.md,
  },
  message: { textAlign: 'center', padding: space.xl },
  inline: { flex: 0, paddingVertical: space.lg },
  loading: { alignItems: 'center', gap: space.md, padding: space.xl },
});
