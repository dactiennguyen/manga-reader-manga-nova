import { Platform } from 'react-native';
import hotUpdate from 'react-native-app-core';
import ReactNativeBlobUtil from 'react-native-blob-util';
import DeviceInfo from 'react-native-device-info';

/**
 * Over-the-air JS updates through react-native-app-core, published by scripts/ota-release.sh.
 * The manifest lists one bundle per store version, so a phone only takes a bundle built for the version it runs.
 */
export const OTA_REPO = 'dactiennguyen/manga-nova-ota';
const MANIFEST_URL = `https://github.com/${OTA_REPO}/releases/latest/download/manifest.json`;

interface OtaEntry {
  version: number;
  android?: string;
  ios?: string;
}

interface OtaManifest {
  bundle_ids?: { android?: string; ios?: string };
  versions?: Record<string, OtaEntry>;
}

/** The bundle that matches this app version, or null when there is nothing newer than what runs. */
export function pickOtaBundle(
  manifest: OtaManifest,
  app: { os: 'android' | 'ios'; bundleId: string; version: string },
  currentVersion: number,
): { url: string; version: number } | null {
  const bundleId = manifest.bundle_ids?.[app.os];
  if (bundleId != null && bundleId !== app.bundleId) return null;
  const entry = manifest.versions?.[app.version];
  const url = entry?.[app.os];
  if (!entry || !url || !Number.isInteger(entry.version)) return null;
  return entry.version > currentVersion ? { url, version: entry.version } : null;
}

/** Downloads a newer bundle in the background. It runs from the next launch. Every failure is silent. */
export async function checkForOtaUpdate(): Promise<void> {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  try {
    // A bundle with its art is about 20 MB: never on mobile data. Loaded here so Jest never touches the native module.
    const NetInfo = (require('@react-native-community/netinfo') as { default: typeof import('@react-native-community/netinfo').default }).default;
    const network = await NetInfo.fetch();
    if (!network.isConnected || network.details?.isConnectionExpensive !== false) return;
    const response = await fetch(MANIFEST_URL, { headers: { 'Cache-Control': 'no-cache' } });
    if (!response.ok) return;
    const manifest = (await response.json()) as OtaManifest;
    const currentVersion = Number(await hotUpdate.getCurrentVersion()) || 0;
    const bundle = pickOtaBundle(
      manifest,
      { os: Platform.OS, bundleId: DeviceInfo.getBundleId(), version: DeviceInfo.getVersion() },
      currentVersion,
    );
    if (!bundle) return;
    hotUpdate.downloadBundleUri(ReactNativeBlobUtil, bundle.url, bundle.version, {
      restartAfterInstall: false,
      updateFail: () => undefined,
    });
  } catch {
    return;
  }
}

export function rollbackOta(): void {
  hotUpdate.rollbackToPreviousBundle();
}
