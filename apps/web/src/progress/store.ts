import { create } from 'zustand';
import { applyAttempt, dayOf, emptyProgress, type Attempt, type ProgressState } from './model';
import { LocalProgressRepository, type ProgressRepository } from './repository';

const repo: ProgressRepository = new LocalProgressRepository();

interface ProgressStore {
  state: ProgressState;
  record: (a: Attempt) => void;
  reset: () => void;
}

export const today = () => dayOf(new Date());

export const useProgress = create<ProgressStore>((set) => ({
  state: repo.load(),
  record: (a) => set((p) => ({ state: applyAttempt(p.state, a, today()) })),
  reset: () => set({ state: emptyProgress() }),
}));
useProgress.subscribe((p) => repo.save(p.state));
