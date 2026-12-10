import { useIsFocused } from '@react-navigation/native';
import { useCallback, useEffect } from 'react';
import { Dimensions } from 'react-native';

import { toast } from '../../components/ui';
import { t } from '../../i18n';
import { orientationSupported, setOrientationLock } from '../../lib/screen';
import { useReaderSettings } from '../../store/useReaderSettings';

export function useOrientationLock() {
  const lock = useReaderSettings(s => s.orientationLock);
  const focused = useIsFocused();

  useEffect(() => {
    if (!focused || lock === 'auto') {
      return;
    }
    setOrientationLock(lock);
    return () => setOrientationLock('auto');
  }, [focused, lock]);

  const toggle = useCallback(() => {
    const store = useReaderSettings.getState();
    if (store.orientationLock !== 'auto') {
      store.set({ orientationLock: 'auto' });
      toast(t('Screen rotates freely'));
      return;
    }
    const { width, height } = Dimensions.get('window');
    const next = width > height ? 'landscape' : 'portrait';
    store.set({ orientationLock: next });
    toast(next === 'portrait' ? t('Locked to portrait') : t('Locked to landscape'));
  }, []);

  return { lock, toggle, supported: orientationSupported };
}
