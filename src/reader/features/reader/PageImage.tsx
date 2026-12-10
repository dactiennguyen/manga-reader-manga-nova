import { useRecyclingState } from '@shopify/flash-list';
import { memo, useCallback, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Image,
  PixelRatio,
  Pressable,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type ImageLoadEvent,
} from 'react-native';

import { ImageOff, RotateCw, ShieldCheck } from '../../components/icons';
import { t } from '../../i18n';
import { withUserAgent } from '../../lib/http';
import type { Page } from '../../sources/types';
import { space } from '../../theme';
import { getPageRatio, rememberPageRatio, rememberPageSize, usePageReload, wantsFullSize } from './pageImageCache';

export const PLACEHOLDER_RATIO = 1.4;

/** A decode narrower than this share of the on-screen width was shrunk by Android. */
const UNDERSAMPLED = 0.6;

type Status = 'loading' | 'loaded' | 'error';

type Props = {
  page: Page;
  index: number;
  width: number;
  height?: number;
  highRes: boolean;
  onPress: (event: GestureResponderEvent) => void;
  onLongPress?: (index: number) => void;
  onVerify?: () => void;
};

export const PageImage = memo(function PageImageView({
  page,
  index,
  width,
  height,
  highRes,
  onPress,
  onLongPress,
  onVerify,
}: Props) {
  const { uri, headers } = page;
  const [ratio, setRatio] = useRecyclingState<number | undefined>(() => getPageRatio(uri), [uri]);
  const [status, setStatus] = useRecyclingState<Status>('loading', [uri]);
  const [attempt, setAttempt] = useRecyclingState(0, [uri]);
  const [full, setFull] = useRecyclingState(() => wantsFullSize(uri), [uri]);
  // FlashList reuses this cell for other pages, so a late size reply must check it still shows the same one.
  const shown = useRef(uri);
  shown.current = uri;

  const reload = useCallback(() => {
    setStatus('loading', true);
    setAttempt(value => value + 1, true);
  }, [setStatus, setAttempt]);
  const onReloadRequest = useCallback(
    (failedOnly: boolean) => {
      if (!failedOnly || status === 'error') {
        reload();
      }
    },
    [reload, status],
  );
  usePageReload(uri, onReloadRequest);

  const source = useMemo(
    () => (uri.startsWith('file://') ? { uri } : { uri, headers: withUserAgent(headers) }),
    [uri, headers],
  );

  const onLoad = useCallback(
    (event: ImageLoadEvent) => {
      const { width: w, height: h } = event.nativeEvent.source;
      if (w > 0 && h > 0) {
        rememberPageRatio(uri, h / w);
        setRatio(h / w);
        // The size here is the decoded one. Android shrinks a long webtoon strip to fit its decode limit,
        // which smears the text. When the decode is much narrower than the page on screen, ask for the real
        // size and load it again at full resolution; the blurry first decode shows until then.
        if (!full && w < width * PixelRatio.get() * UNDERSAMPLED) {
          const done = (real: { width: number; height: number }) => {
            if (shown.current === uri && real.width > w && rememberPageSize(uri, real.width, real.height)) {
              setFull(true, true);
            }
          };
          (uri.startsWith('file://') ? Image.getSize(uri) : Image.getSizeWithHeaders(uri, withUserAgent(headers))).then(
            done,
            () => {},
          );
        }
      }
      setStatus('loaded', true);
    },
    [uri, headers, full, width, setRatio, setStatus, setFull],
  );
  const onError = useCallback(() => setStatus('error', true), [setStatus]);
  const handleLongPress = useMemo(
    () => (onLongPress ? () => onLongPress(index) : undefined),
    [onLongPress, index],
  );

  const boxHeight = height ?? Math.round(width * (ratio ?? PLACEHOLDER_RATIO));

  return (
    <Pressable
      onPress={onPress}
      onLongPress={handleLongPress}
      delayLongPress={450}
      style={[styles.box, { width, height: boxHeight }]}
    >
      {status !== 'error' && (
        <Image
          key={attempt}
          source={source}
          style={styles.image}
          resizeMode="contain"
          resizeMethod={full ? 'none' : highRes ? 'scale' : 'resize'}
          onLoad={onLoad}
          onError={onError}
        />
      )}
      {status === 'loading' && (
        <View style={styles.overlay} pointerEvents="none">
          <ActivityIndicator color="#fff" />
          <Text style={styles.number}>{index + 1}</Text>
        </View>
      )}
      {status === 'error' && (
        <View style={styles.overlay}>
          <ImageOff size={28} color="#fff" />
          <Text style={styles.errorTitle}>{t("Couldn't load the image")}</Text>
          <Text style={styles.number}>{t('Page {n}', { n: index + 1 })}</Text>
          <View style={styles.actions}>
            <Pressable onPress={reload} hitSlop={8} style={styles.action} accessibilityRole="button">
              <RotateCw size={16} color="#fff" />
              <Text style={styles.actionText}>{t('Try again')}</Text>
            </Pressable>
            {onVerify && (
              <Pressable onPress={onVerify} hitSlop={8} style={styles.action} accessibilityRole="button">
                <ShieldCheck size={16} color="#fff" />
                <Text style={styles.actionText}>{t('Verify')}</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
});

const fill = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

const styles = StyleSheet.create({
  box: { backgroundColor: '#000', alignSelf: 'center' },
  image: fill,
  overlay: {
    ...fill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    padding: space.lg,
  },
  number: { color: 'rgba(255,255,255,0.7)', fontSize: 13, fontFamily: 'Inter-SemiBold' },
  errorTitle: { color: '#fff', fontSize: 15, fontFamily: 'Inter-Bold' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.sm, marginTop: space.xs },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.5)',
  },
  actionText: { color: '#fff', fontSize: 14, fontFamily: 'Inter-SemiBold' },
});
