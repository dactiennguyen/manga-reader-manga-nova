import { create } from 'zustand';

import { t } from '../i18n';
import { errorMessage, getJson, getText } from '../lib/http';
import { sha256 } from '../lib/sha256';
import { readJSON, writeJSON } from '../lib/storage';
import { resolveUrl } from '../lib/url';
import type { ContentType } from '../sources/types';
import { addonInfo, installAddon } from './registry';
import { SDK_VERSION } from './sdk';
import type { AddonPackage } from './types';


export const ADDON_CHECK_KEY = 'addons:lastCheck';
const REPO_KEY = 'addons:repo';

export type ManifestEntry = {
  uid: string;
  label?: string;
  desc?: string;
  content?: ContentType[];
  sites?: number;
  version: number;
  sdk: number;
  file: string;
  sha256: string;
  size?: number;
};

export type AddonManifest = { sdk: number; addons: ManifestEntry[] };

export type UpdateReport = {
  installed: { uid: string; label: string; version: number }[];
  needsAppUpdate: string[];
  errors: string[];
};

/** The last manifest read from the addon repo, kept so the list shows without a network round trip. */
type RepoSnapshot = { url: string; fetchedAt: number; manifest: AddonManifest };

type RepoState = {
  snapshot: RepoSnapshot | null;
  loading: boolean;
  error: string | null;
  /** uids being downloaded right now. */
  busy: string[];
};

export const useAddonRepo = create<RepoState>(() => ({
  snapshot: readJSON<RepoSnapshot>(REPO_KEY) ?? null,
  loading: false,
  error: null,
  busy: [],
}));

function validManifest(value: unknown): value is AddonManifest {
  const m = value as AddonManifest;
  return !!m && Array.isArray(m.addons) && m.addons.every(e => e && typeof e.uid === 'string' && typeof e.file === 'string');
}

export function entryLabel(entry: ManifestEntry): string {
  return entry.label ?? addonInfo(entry.uid)?.label ?? entry.uid;
}

async function fetchManifest(manifestUrl: string): Promise<AddonManifest> {
  const manifest = await getJson<unknown>(manifestUrl);
  if (!validManifest(manifest)) {
    throw new Error(t('The addon repo returned an invalid manifest.'));
  }
  return manifest;
}

/** The repo the user asked for last. A slower answer from a repo they have since changed or removed is dropped. */
let currentRepoUrl: string | null = null;

/** Reads the repo's manifest and remembers it. Installs nothing. */
export async function refreshRepo(manifestUrl: string): Promise<AddonManifest | null> {
  currentRepoUrl = manifestUrl;
  useAddonRepo.setState({ loading: true, error: null });
  try {
    const manifest = await fetchManifest(manifestUrl);
    if (currentRepoUrl !== manifestUrl) {
      return manifest;
    }
    const snapshot = { url: manifestUrl, fetchedAt: Date.now(), manifest };
    writeJSON(REPO_KEY, snapshot);
    useAddonRepo.setState({ snapshot, loading: false });
    return manifest;
  } catch (error) {
    if (currentRepoUrl === manifestUrl) {
      useAddonRepo.setState({ loading: false, error: errorMessage(error) });
    }
    return null;
  }
}

/** Forgets the repo and its last manifest. Installed addons stay. */
export function forgetRepo(): void {
  currentRepoUrl = null;
  writeJSON(REPO_KEY, null);
  useAddonRepo.setState({ snapshot: null, loading: false, error: null });
}

/** Downloads in progress by uid, so the launch auto-update and a tap on "Update" share one download. */
const installing = new Map<string, Promise<AddonPackage>>();

/** Downloads one package, checks it against the manifest and installs it. */
export function installFromRepo(entry: ManifestEntry, manifestUrl: string): Promise<AddonPackage> {
  const running = installing.get(entry.uid);
  if (running) {
    return running;
  }
  const task = downloadAndInstall(entry, manifestUrl).finally(() => installing.delete(entry.uid));
  installing.set(entry.uid, task);
  return task;
}

async function downloadAndInstall(entry: ManifestEntry, manifestUrl: string): Promise<AddonPackage> {
  if ((entry.sdk ?? 1) > SDK_VERSION) {
    throw new Error(t('{name} needs a newer version of the app.', { name: entryLabel(entry) }));
  }
  useAddonRepo.setState(state => ({ busy: [...state.busy, entry.uid] }));
  try {
    const text = await getText(resolveUrl(entry.file, manifestUrl), {
      headers: { Accept: 'application/json' },
    });
    if (sha256(text) !== entry.sha256) {
      throw new Error(t('the downloaded package does not match its checksum (sha256)'));
    }
    const pkg = JSON.parse(text) as AddonPackage;
    if (pkg?.info?.uid !== entry.uid || pkg.info.version !== entry.version || typeof pkg.code !== 'string') {
      throw new Error(t('the package contents do not match the manifest'));
    }
    installAddon(pkg);
    return pkg;
  } finally {
    useAddonRepo.setState(state => ({ busy: state.busy.filter(uid => uid !== entry.uid) }));
  }
}

/** Repo entries newer than the addon the app runs now. Addons the user never installed are not updates. */
export function pendingUpdates(manifest: AddonManifest | undefined): ManifestEntry[] {
  return (manifest?.addons ?? []).filter(entry => {
    const current = addonInfo(entry.uid);
    return !!current && entry.version > current.version;
  });
}

/** Repo entries the app does not have at all. */
export function notInstalled(manifest: AddonManifest | undefined): ManifestEntry[] {
  return (manifest?.addons ?? []).filter(entry => !addonInfo(entry.uid));
}

/**
 * Updates the addons the app already has to the repo's newer versions.
 * New addons in the repo are left for the user to install by hand.
 */
export async function checkAddonUpdates(manifestUrl: string): Promise<UpdateReport> {
  const report: UpdateReport = { installed: [], needsAppUpdate: [], errors: [] };
  const manifest = await fetchManifest(manifestUrl);
  const snapshot = { url: manifestUrl, fetchedAt: Date.now(), manifest };
  writeJSON(REPO_KEY, snapshot);
  useAddonRepo.setState({ snapshot, error: null });
  for (const entry of pendingUpdates(manifest)) {
    const label = entryLabel(entry);
    if ((entry.sdk ?? 1) > SDK_VERSION) {
      report.needsAppUpdate.push(label);
      continue;
    }
    try {
      const pkg = await installFromRepo(entry, manifestUrl);
      report.installed.push({ uid: entry.uid, label: pkg.info.label, version: pkg.info.version });
    } catch (error) {
      report.errors.push(`${label}: ${errorMessage(error)}`);
    }
  }
  return report;
}
