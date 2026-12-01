import { create } from 'zustand';

/**
 * Whether the Dock shows. The browser hides it while a web page fills the screen and shows it again on its
 * home page, so the floating bar never covers a site.
 */
export const useDock = create<{ hidden: boolean; setHidden: (hidden: boolean) => void }>(set => ({
  hidden: false,
  setHidden: hidden => set(state => (state.hidden === hidden ? state : { hidden })),
}));
