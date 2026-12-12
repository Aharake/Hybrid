// Food tab state: what was eaten each day, water, the calorie target and saved foods.
// Logging is instant on the phone; the account is updated in the background and
// anything that couldn't be sent (offline) is kept and sent later.
import { create } from 'zustand';
import { File, Paths } from 'expo-file-system';
import {
  addFoodLog,
  deleteFoodLog,
  deleteSavedFood,
  updateFoodLog,
  getBodyWeights,
  getFoodDay,
  getFoodSummary,
  getOnboardingAnswers,
  getSavedFoods,
  putBodyWeight,
  putSavedFood,
  putWater,
  saveOnboardingBody,
  type DayTotals,
  type FoodItem,
  type FoodLogEntry,
  type FoodLogPatch,
  type Macros,
  type Meal,
  type SavedFoodRow,
} from '@/api/food';
import { getPreferences, savePreferences, type NutritionTarget } from '@/api/preferences';
import { dayKey } from '@/engine/dates';
import { useOnboardingStore } from '@/store/onboardingStore';
import { mealForTime, sumMacros, type BodyDetails, type Sex } from '@/engine/nutrition';

interface DayState {
  logs: FoodLogEntry[];
  waterMl: number;
  loaded: boolean;
}

type NewEntry = Omit<FoodLogEntry, 'id' | 'createdAt' | 'day'>;

interface FoodStore {
  day: string;
  days: Record<string, DayState>;
  summary: Record<string, DayTotals>;
  target: NutritionTarget | null;
  body: BodyDetails | null;
  bodyLoaded: boolean;
  saved: SavedFoodRow[];
  weights: { day: string; kg: number }[];
  pending: (NewEntry & { localId: string; day: string })[];
  ready: boolean;
  // Add-food flow: the meal being added to, and the food opened for details.
  meal: Meal;
  selected: FoodItem | null;
  setMeal: (m: Meal) => void;
  setSelected: (f: FoodItem | null) => void;

  ensure: () => Promise<void>;
  setDay: (day: string) => void;
  shiftDay: (delta: number) => void;
  loadDay: (day: string) => Promise<void>;
  loadSummary: (from: string, to: string) => Promise<void>;
  addEntry: (entry: NewEntry) => void;
  removeEntry: (id: string) => void;
  updateEntry: (id: string, patch: FoodLogPatch) => void;
  setWater: (ml: number) => void;
  saveTarget: (t: NutritionTarget) => void;
  saveBody: (b: Partial<BodyDetails>) => void;
  toggleFavourite: (item: FoodItem) => void;
  isFavourite: (item: FoodItem) => boolean;
  addCustomFood: (item: FoodItem) => void;
  saveComposite: (kind: 'meal' | 'recipe', item: FoodItem) => void;
  removeSaved: (id: string) => void;
  logWeight: (kg: number) => void;
  loadWeights: (from: string, to: string) => Promise<void>;
  retryPending: () => Promise<void>;
  totalsFor: (day: string) => Macros & { waterMl: number };
  recentFoods: () => FoodItem[];
}

const PENDING_FILE = 'hyvo-food-pending-v1.json';
function pendingFile() {
  return new File(Paths.document, PENDING_FILE);
}
function writePending(list: FoodStore['pending']) {
  try {
    const f = pendingFile();
    if (!list.length) {
      if (f.exists) f.delete();
      return;
    }
    if (!f.exists) f.create();
    f.write(JSON.stringify(list));
  } catch {
    // kept in memory at least
  }
}
function readPending(): FoodStore['pending'] {
  try {
    const f = pendingFile();
    return f.exists ? (JSON.parse(f.textSync()) as FoodStore['pending']) : [];
  } catch {
    return [];
  }
}

function shiftKey(day: string, delta: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + delta, 12).getTime());
}

function entryToItem(e: FoodLogEntry): FoodItem {
  const macros = { kcal: e.kcal, protein: e.protein, carbs: e.carbs, fat: e.fat };
  return {
    id: e.source && e.sourceId ? `${e.source}:${e.sourceId}` : `log:${e.name.toLowerCase()}`,
    source: e.source ?? 'custom',
    name: e.name,
    brand: e.brand,
    kind: e.brand ? 'brand' : 'generic',
    per100g: e.grams ? { kcal: Math.round((e.kcal / e.grams) * 100), protein: (e.protein / e.grams) * 100, carbs: (e.carbs / e.grams) * 100, fat: (e.fat / e.grams) * 100 } : null,
    serving: { label: e.amount, grams: e.grams, macros },
  };
}

const EMPTY_DAY: DayState = { logs: [], waterMl: 0, loaded: false };

export const useFoodStore = create<FoodStore>((set, get) => ({
  day: dayKey(Date.now()),
  days: {},
  summary: {},
  target: null,
  body: null,
  bodyLoaded: false,
  saved: [],
  weights: [],
  pending: [],
  ready: false,
  meal: mealForTime(),
  selected: null,
  setMeal: (meal) => set({ meal }),
  setSelected: (selected) => set({ selected }),

  ensure: async () => {
    if (get().ready) return;
    set({ ready: true, pending: readPending() });
    const [prefs, answers, saved] = await Promise.allSettled([getPreferences(), getOnboardingAnswers(), getSavedFoods()]);
    if (prefs.status === 'fulfilled' && prefs.value?.settings?.nutrition) set({ target: prefs.value.settings.nutrition });
    if (answers.status === 'fulfilled' && answers.value) {
      const a = answers.value;
      set({ body: { weightKg: a.weightKg ?? 70, heightCm: a.heightCm ?? 170, age: a.age ?? 25, sex: (a.sex as Sex | null) ?? null } });
    } else {
      // The quiz answers never reached the account (offline at sign-up?) — use what was just
      // entered on this phone and upload it now, so the Food page doesn't ask again.
      const q = useOnboardingStore.getState();
      if (q.weightKg && q.heightCm && q.age) {
        const mine = { weightKg: q.weightKg, heightCm: q.heightCm, age: q.age, sex: q.sex };
        set({ body: mine });
        saveOnboardingBody(mine).catch(() => {});
      }
    }
    set({ bodyLoaded: true });
    if (saved.status === 'fulfilled') set({ saved: saved.value });
    get().loadDay(get().day).catch(() => {});
    get().retryPending().catch(() => {});
  },

  setDay: (day) => {
    set({ day });
    if (!get().days[day]?.loaded) get().loadDay(day).catch(() => {});
  },
  shiftDay: (delta) => get().setDay(shiftKey(get().day, delta)),

  loadDay: async (day) => {
    const res = await getFoodDay(day);
    set((s) => {
      // Entries still waiting to upload stay visible.
      const waiting = s.pending.filter((p) => p.day === day).map((p) => ({ ...p, id: p.localId, createdAt: new Date().toISOString() }) as FoodLogEntry);
      return { days: { ...s.days, [day]: { logs: [...res.logs, ...waiting], waterMl: res.waterMl, loaded: true } } };
    });
  },

  loadSummary: async (from, to) => {
    const rows = await getFoodSummary(from, to);
    set((s) => {
      const summary = { ...s.summary };
      rows.forEach((r) => {
        summary[r.day] = r;
      });
      return { summary };
    });
  },

  addEntry: (entry) => {
    const day = get().day;
    const localId = `local-${Date.now()}`;
    const optimistic: FoodLogEntry = { ...entry, id: localId, day, createdAt: new Date().toISOString() };
    set((s) => {
      const d = s.days[day] ?? EMPTY_DAY;
      return { days: { ...s.days, [day]: { ...d, logs: [...d.logs, optimistic] } } };
    });
    addFoodLog({ ...entry, day })
      .then((saved) =>
        set((s) => {
          const d = s.days[day] ?? EMPTY_DAY;
          return { days: { ...s.days, [day]: { ...d, logs: d.logs.map((l) => (l.id === localId ? saved : l)) } } };
        }),
      )
      .catch(() => {
        const pending = [...get().pending, { ...entry, day, localId }];
        set({ pending });
        writePending(pending);
      });
  },

  // Change the portion or meal of something already logged.
  updateEntry: (id, patch) => {
    const day = get().day;
    set((s) => {
      const d = s.days[day] ?? EMPTY_DAY;
      return { days: { ...s.days, [day]: { ...d, logs: d.logs.map((l) => (l.id === id ? { ...l, ...patch } : l)) } } };
    });
    if (id.startsWith('local-')) {
      // Still waiting to upload: the queued copy changes too.
      const pending = get().pending.map((p) => (p.localId === id ? { ...p, ...patch } : p));
      set({ pending });
      writePending(pending);
    } else {
      updateFoodLog(id, patch).catch(() => {});
    }
  },

  removeEntry: (id) => {
    const day = get().day;
    set((s) => {
      const d = s.days[day] ?? EMPTY_DAY;
      return { days: { ...s.days, [day]: { ...d, logs: d.logs.filter((l) => l.id !== id) } } };
    });
    if (id.startsWith('local-')) {
      const pending = get().pending.filter((p) => p.localId !== id);
      set({ pending });
      writePending(pending);
    } else {
      deleteFoodLog(id).catch(() => {});
    }
  },

  setWater: (ml) => {
    const day = get().day;
    const v = Math.max(0, Math.min(10000, Math.round(ml)));
    set((s) => ({ days: { ...s.days, [day]: { ...(s.days[day] ?? EMPTY_DAY), waterMl: v } } }));
    putWater(day, v).catch(() => {});
  },

  saveTarget: (t) => {
    set({ target: t });
    savePreferences({ settings: { nutrition: t } }).catch(() => {});
  },

  saveBody: (b) => {
    const cur = get().body ?? { weightKg: 70, heightCm: 170, age: 25, sex: null };
    const next = { ...cur, ...b };
    set({ body: next });
    saveOnboardingBody({ weightKg: next.weightKg, heightCm: next.heightCm, age: next.age, sex: next.sex }).catch(() => {});
    if (b.weightKg !== undefined) get().logWeight(b.weightKg);
  },

  isFavourite: (item) => get().saved.some((r) => r.kind === 'favourite' && r.key === item.id),
  toggleFavourite: (item) => {
    const existing = get().saved.find((r) => r.kind === 'favourite' && r.key === item.id);
    if (existing) {
      set((s) => ({ saved: s.saved.filter((r) => r !== existing) }));
      if (!existing.id.startsWith('local-')) deleteSavedFood(existing.id).catch(() => {});
      return;
    }
    const row: SavedFoodRow = { id: `local-${Date.now()}`, kind: 'favourite', key: item.id, food: item };
    set((s) => ({ saved: [row, ...s.saved] }));
    putSavedFood('favourite', item.id, item)
      .then((savedRow) => set((s) => ({ saved: s.saved.map((r) => (r === row ? savedRow : r)) })))
      .catch(() => {});
  },
  addCustomFood: (item) => {
    const row: SavedFoodRow = { id: `local-${Date.now()}`, kind: 'custom', key: item.name.toLowerCase(), food: item };
    set((s) => ({ saved: [row, ...s.saved.filter((r) => !(r.kind === 'custom' && r.key === row.key))] }));
    putSavedFood('custom', row.key, item)
      .then((savedRow) => set((s) => ({ saved: s.saved.map((r) => (r === row ? savedRow : r)) })))
      .catch(() => {});
  },
  saveComposite: (kind, item) => {
    const key = item.name.toLowerCase();
    const row: SavedFoodRow = { id: `local-${Date.now()}`, kind, key, food: item };
    set((s) => ({ saved: [row, ...s.saved.filter((r) => !(r.kind === kind && r.key === key))] }));
    putSavedFood(kind, key, item)
      .then((savedRow) => set((s) => ({ saved: s.saved.map((r) => (r === row ? savedRow : r)) })))
      .catch(() => {});
  },
  removeSaved: (id) => {
    set((s) => ({ saved: s.saved.filter((r) => r.id !== id) }));
    if (!id.startsWith('local-')) deleteSavedFood(id).catch(() => {});
  },

  logWeight: (kg) => {
    const day = dayKey(Date.now());
    set((s) => ({ weights: [...s.weights.filter((w) => w.day !== day), { day, kg }].sort((a, b) => a.day.localeCompare(b.day)) }));
    putBodyWeight(day, kg).catch(() => {});
  },
  loadWeights: async (from, to) => {
    const rows = await getBodyWeights(from, to);
    set({ weights: rows.map((r) => ({ day: r.day, kg: r.kg })) });
  },

  retryPending: async () => {
    for (const p of [...get().pending]) {
      try {
        const { localId, ...entry } = p;
        const saved = await addFoodLog(entry);
        const pending = get().pending.filter((x) => x.localId !== localId);
        set((s) => {
          const d = s.days[p.day];
          return { pending, days: d ? { ...s.days, [p.day]: { ...d, logs: d.logs.map((l) => (l.id === localId ? saved : l)) } } : s.days };
        });
        writePending(pending);
      } catch {
        return; // still offline
      }
    }
  },

  totalsFor: (day) => {
    const d = get().days[day];
    if (d?.loaded || d?.logs.length) return { ...sumMacros(d.logs), waterMl: d.waterMl };
    const s = get().summary[day];
    return s ? { kcal: s.kcal, protein: s.protein, carbs: s.carbs, fat: s.fat, waterMl: s.waterMl } : { kcal: 0, protein: 0, carbs: 0, fat: 0, waterMl: d?.waterMl ?? 0 };
  },

  recentFoods: () => {
    const seen = new Set<string>();
    const out: FoodItem[] = [];
    Object.values(get().days)
      .flatMap((d) => d.logs)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .forEach((e) => {
        const k = e.name.toLowerCase();
        if (seen.has(k)) return;
        seen.add(k);
        out.push(entryToItem(e));
      });
    return out.slice(0, 30);
  },
}));

const INITIAL_FOOD_STATE = useFoodStore.getState();
export function resetFoodStore(): void {
  useFoodStore.setState({ ...INITIAL_FOOD_STATE, day: dayKey(Date.now()) }, true);
}

export type { Meal };
