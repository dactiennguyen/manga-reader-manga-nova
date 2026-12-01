import { useIsFocused } from '@react-navigation/native';
import { useEffect } from 'react';

import { setKeepAwake } from '../../../native/screen';

export function useKeepScreenOn(enabled: boolean): void {
  const focused = useIsFocused();
  useEffect(() => {
    if (!enabled || !focused) {
      return;
    }
    setKeepAwake(true);
    return () => setKeepAwake(false);
  }, [enabled, focused]);
}
