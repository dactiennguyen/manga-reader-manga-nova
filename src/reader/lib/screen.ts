import { orientationSupported as nativeOrientation, setOrientationLock as nativeOrientationLock, setSecureScreen as nativeSecure } from '../../native/screen';

// The reader app shares Manganova's NativeScreen module (src/native/screen.ts), so the APK has one.

export type OrientationLock = 'auto' | 'portrait' | 'landscape';

export function setOrientationLock(mode: OrientationLock): void {
  nativeOrientationLock(mode);
}

export function setSecureScreen(enabled: boolean): void {
  nativeSecure(enabled);
}

export const orientationSupported = nativeOrientation;

export type BatteryState = { level: number; charging: boolean };

/** Manganova's NativeScreen has no battery reading yet, so the reader hides its battery indicator. */
export function getBatteryState(): BatteryState | undefined {
  return undefined;
}
