import { create } from 'zustand';
import { getPreferences, savePreferences } from '@/api/preferences';
import type { RunProgramMeta } from '@/engine/runPrograms';

// The run program picked on Run → Change, when it started and which week was last laid into
// the schedule (account preferences). Kept apart from the Workout program so the two can't clash.
interface RunProgramStore {
  meta: RunProgramMeta | null;
  loaded: boolean;
  load: () => Promise<void>;
  setMeta: (meta: RunProgramMeta | null) => void;
  update: (patch: Partial<RunProgramMeta>) => void;
}

export const useRunProgramStore = create<RunProgramStore>((set, get) => ({
  meta: null,
  loaded: false,
  load: async () => {
    if (get().loaded) return;
    set({ loaded: true });
    const prefs = await getPreferences().catch(() => null);
    const saved = prefs?.settings?.runProgram;
    if (saved && saved.id !== 'none') set({ meta: saved as RunProgramMeta });
  },
  setMeta: (meta) => {
    set({ meta });
    // A cleared program is saved as one that never started, so it can't come back from the server.
    savePreferences({ settings: { runProgram: meta ?? { id: 'none', startedAt: 0 } } }).catch(() => {});
  },
  update: (patch) => {
    const cur = get().meta;
    if (!cur) return;
    const meta = { ...cur, ...patch };
    set({ meta });
    savePreferences({ settings: { runProgram: meta } }).catch(() => {});
  },
}));

export function resetRunProgramStore(): void {
  useRunProgramStore.setState({ meta: null, loaded: false });
}
