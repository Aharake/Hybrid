// Home → Stats layout: which blocks show, in what order and at what size. Kept on the
// phone and on the account (preferences.settings.statsLayout).
import { create } from 'zustand';
import * as SecureStore from 'expo-secure-store';
import { getPreferences, savePreferences } from '@/api/preferences';
import { BLOCKS, DEFAULT_LAYOUT, type BlockId, type BlockSize, type DetailMetric, type Range } from '@/engine/homeStats';

const KEY = 'hyvo.statsLayout.v1';

type Layout = { id: BlockId; size: BlockSize }[];

interface HomeStore {
  layout: Layout;
  loaded: boolean;
  range: Range;
  detail: DetailMetric | null; // the block whose history is open
  homeView: 'today' | 'stats' | 'calendar';
  setHomeView: (v: HomeStore['homeView']) => void;
  setRange: (r: Range) => void;
  openDetail: (m: DetailMetric) => void;
  load: () => Promise<void>;
  setLayout: (l: Layout) => void;
  resetLayout: () => void;
}

const clean = (l: { id: string; size: string }[]): Layout =>
  l.filter((x): x is { id: BlockId; size: BlockSize } => x.id in BLOCKS).map((x) => ({ id: x.id, size: BLOCKS[x.id].sizes.includes(x.size as BlockSize) ? (x.size as BlockSize) : BLOCKS[x.id].sizes[0] }));

export const useHomeStore = create<HomeStore>((set, get) => ({
  layout: DEFAULT_LAYOUT,
  loaded: false,
  range: 'week',
  detail: null,
  homeView: 'today',
  setHomeView: (homeView) => set({ homeView }),
  setRange: (range) => set({ range }),
  openDetail: (detail) => set({ detail }),
  load: async () => {
    if (get().loaded) return;
    set({ loaded: true });
    const local = await SecureStore.getItemAsync(KEY).catch(() => null);
    if (local) {
      try {
        set({ layout: clean(JSON.parse(local)) });
      } catch {
        // ignore a damaged copy
      }
    }
    const prefs = await getPreferences().catch(() => null);
    const remote = prefs?.settings?.statsLayout;
    if (remote?.length) set({ layout: clean(remote) });
  },
  setLayout: (l) => {
    const layout = clean(l);
    set({ layout });
    SecureStore.setItemAsync(KEY, JSON.stringify(layout)).catch(() => {});
    savePreferences({ settings: { statsLayout: layout } }).catch(() => {});
  },
  resetLayout: () => get().setLayout(DEFAULT_LAYOUT),
}));

export function resetHomeStore(): void {
  useHomeStore.setState({ layout: DEFAULT_LAYOUT, loaded: false, range: 'week', detail: null, homeView: 'today' });
}
