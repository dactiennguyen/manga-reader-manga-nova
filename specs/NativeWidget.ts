import type { TurboModule } from 'react-native';
import { TurboModuleRegistry } from 'react-native';

export interface Spec extends TurboModule {
  /**
   * Saves what the home screen widget shows (the JSON from core/widget/snapshot.ts) in SharedPreferences, where
   * the widget reads it, and asks the system to draw the widget again. Android only: iOS has no widget, so the
   * module is missing there and get() returns null.
   */
  update(snapshot: string): void;
}

export default TurboModuleRegistry.get<Spec>('NativeWidget');
