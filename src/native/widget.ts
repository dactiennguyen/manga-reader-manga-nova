import { Platform } from 'react-native';

import NativeWidget from '../../specs/NativeWidget';

/**
 * Only Android has a home screen widget. The iOS widget was taken out to keep the App Store setup to one App ID
 * and one profile (docs/19-widget.md), so iOS has no NativeWidget module.
 */
export const HAS_HOME_SCREEN_WIDGET = Platform.OS === 'android';

/** Hands the widget its new data. Does nothing on iOS and where the native module is missing, such as in tests. */
export function updateWidget(snapshot: string): void {
  if (!HAS_HOME_SCREEN_WIDGET) {
    return;
  }
  try {
    NativeWidget?.update(snapshot);
  } catch {
    // A widget that misses one update is fixed by the next one.
  }
}
