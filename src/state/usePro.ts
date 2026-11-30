import { create } from 'zustand';

import type { MetaRepo } from '../core/ports';

const KEY = 'pro';

/** The last status the store reported, kept so Pro holds when the app opens offline. */
export type ProState = {
  isPro: boolean;
  productId: string | null;
  /** iOS only: the end of the paid period. Past it, the cached status no longer counts. */
  expiresAt: number | null;
};

type ProStore = ProState & {
  setStatus: (status: { active: boolean; productId: string | null; expiresAt: number | null }) => void;
};

const FREE: ProState = { isPro: false, productId: null, expiresAt: null };

let repo: MetaRepo | null = null;

/** Reads a saved status. A broken value, or one whose paid period has ended, is free. */
export function parsePro(raw: string | null, now: number): ProState {
  if (!raw) return FREE;
  try {
    const data = JSON.parse(raw) as Partial<ProState>;
    if (data.isPro !== true) return FREE;
    const expiresAt = typeof data.expiresAt === 'number' ? data.expiresAt : null;
    if (expiresAt !== null && expiresAt < now) return FREE;
    return { isPro: true, productId: typeof data.productId === 'string' ? data.productId : null, expiresAt };
  } catch {
    return FREE;
  }
}

/** Manga Nova Pro: high quality export, and no ads once the app shows them. The store is the source of truth; this is its last answer. */
export const usePro = create<ProStore>()(set => ({
  ...FREE,
  setStatus: status => {
    const next: ProState = status.active
      ? { isPro: true, productId: status.productId, expiresAt: status.expiresAt }
      : FREE;
    set(next);
    repo?.set(KEY, JSON.stringify(next));
  },
}));

export function connectPro(next: MetaRepo | null): void {
  repo = next;
  usePro.setState(parsePro(next?.get(KEY) ?? null, Date.now()));
}
