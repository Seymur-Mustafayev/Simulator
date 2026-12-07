import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Lang } from '@scope/engine';

export type Theme = 'system' | 'light' | 'dark';
export type ViewMode = 'group' | 'sub' | 'step';

interface Settings {
  lang: Lang;
  theme: Theme;
  mode: ViewMode;
  speed: number;
  /** optional AI tutor; off by default, and nothing is sent anywhere while it is off */
  tutor: boolean;
  set: (p: Partial<Omit<Settings, 'set'>>) => void;
}

export const useSettings = create<Settings>()(
  persist((set) => ({ lang: 'az', theme: 'system', mode: 'sub', speed: 900, tutor: false, set: (p) => set(p) }), {
    name: 'scope-settings',
    version: 1,
  }),
);
