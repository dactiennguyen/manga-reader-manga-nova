import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { persistStorage } from '../lib/storage';
import { getHost } from '../lib/url';
import { builtinSources, catalogSource, catalogSourceForUrl, catalogSources, isAdultSite } from '../sources/catalog';
import { hasEngine } from '../sources';
import type { SourceConfig } from '../sources/types';

type SourcesState = {
  sources: SourceConfig[];
  addSource: (source: SourceConfig) => void;
  updateSource: (id: string, patch: Partial<SourceConfig>) => void;
  removeSource: (id: string) => void;
};

export const useSources = create<SourcesState>()(
  persist(
    set => ({
      sources: builtinSources(),
      addSource: source =>
        set(state => source.nsfw ? state : ({
          sources: [...state.sources.filter(s => s.id !== source.id), source],
        })),
      updateSource: (id, patch) =>
        set(state => {
          if (state.sources.some(s => s.id === id)) {
            return { sources: state.sources.map(s => (s.id === id ? { ...s, ...patch } : s)) };
          }
          const base = catalogSource(id);
          return base ? { sources: [...state.sources, { ...base, addedAt: Date.now(), ...patch }] } : state;
        }),
      removeSource: id =>
        set(state => ({
          sources: state.sources.filter(s => s.id !== id || s.builtin),
        })),
    }),
    {
      name: 'sources',
      storage: persistStorage,
      version: 1,
      merge: (persisted, current) => {
        // A copy saved before a site was flagged 18+ (or a custom site guessed as adult) is dropped here.
        const saved = ((persisted as Partial<SourcesState> | undefined)?.sources ?? []).filter(
          s => !s.nsfw && !isAdultSite(s.id),
        );
        const missingBuiltins = builtinSources().filter(b => !saved.some(s => s.id === b.id));
        return { ...current, sources: [...missingBuiltins, ...saved] };
      },
    },
  ),
);

export function getSource(id: string): SourceConfig | undefined {
  return useSources.getState().sources.find(s => s.id === id) ?? catalogSource(id);
}

export function useSource(id: string | undefined): SourceConfig | undefined {
  const stored = useSources(state => (id ? state.sources.find(s => s.id === id) : undefined));
  return stored ?? (id ? catalogSource(id) : undefined);
}

/**
 * The site that opens on launch: the chosen one if it is still there, not for adults and its addon is installed,
 * else the first pinned site that can open, so the app always lands on a story list when any site is saved.
 */
export function resolveStartSource(id: string): SourceConfig | undefined {
  const { sources } = useSources.getState();
  const opens = (s: SourceConfig | undefined): s is SourceConfig => !!s && !s.nsfw && hasEngine(s.engine);
  const chosen = sources.find(s => s.id === id) ?? catalogSource(id);
  return opens(chosen) ? chosen : sources.find(s => s.enabled && opens(s));
}

export function withCatalog(sources: SourceConfig[]): SourceConfig[] {
  return [...catalogSources(), ...sources];
}

export function sourceIn(sources: SourceConfig[], id: string): SourceConfig | undefined {
  return sources.find(s => s.id === id) ?? catalogSource(id);
}

export function findSourceForUrl(url: string): SourceConfig | undefined {
  const host = getHost(url);
  if (!host) {
    return undefined;
  }
  const bare = host.replace(/^[mw]\./, '');
  const stored = useSources
    .getState()
    .sources.filter(s => !s.nsfw)
    .find(s => s.id === host || s.id === bare || getHost(s.baseUrl) === host);
  return stored ?? catalogSourceForUrl(url);
}
