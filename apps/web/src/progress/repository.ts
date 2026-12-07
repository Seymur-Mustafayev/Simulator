import { emptyProgress, ProgressState } from './model';

/** The one seam for persistence: swap LocalProgressRepository for an API-backed one to add a backend. */
export interface ProgressRepository {
  load(): ProgressState;
  save(s: ProgressState): void;
}

export const STORAGE_KEY = 'scope-progress';

export class LocalProgressRepository implements ProgressRepository {
  constructor(private storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {}

  load(): ProgressState {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      // shortcut: one schema version; add a migrate step here when `version` changes
      const parsed = raw ? ProgressState.safeParse(JSON.parse(raw)) : null;
      return parsed?.success ? parsed.data : emptyProgress();
    } catch {
      return emptyProgress(); // corrupt JSON or storage blocked: start fresh rather than crash
    }
  }

  save(s: ProgressState): void {
    try { this.storage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch { /* quota or private mode: keep in memory */ }
  }
}
