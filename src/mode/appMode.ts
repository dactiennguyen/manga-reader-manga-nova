import { create } from 'zustand';

/**
 * Which app this build runs. `maker` is Manganova as shipped. `reader` is the extension manga reader in
 * src/reader (the app from manga-reader-manga-android, in the Studio style). There is no switch in either
 * app: change APP_MODE here, or call setAppMode() from code while developing.
 */
export type AppMode = 'maker' | 'reader';

export const APP_MODE: AppMode = 'maker';

const useMode = create<{ mode: AppMode }>(() => ({ mode: APP_MODE }));

export function getAppMode(): AppMode {
  return useMode.getState().mode;
}

export function setAppMode(mode: AppMode): void {
  useMode.setState({ mode });
}

export function useAppMode(): AppMode {
  return useMode(state => state.mode);
}
