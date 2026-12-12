import { apiFetchJson } from './client';

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type FoodKind = 'generic' | 'brand' | 'restaurant';

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

// One food from the merged database search (or one the person made).
export interface FoodItem {
  id: string;
  source: string;
  name: string;
  brand: string | null;
  kind: FoodKind;
  per100g: Macros | null;
  serving: { label: string; grams: number | null; macros: Macros } | null;
  barcode?: string | null;
  // For a saved meal or recipe: what it is made of.
  parts?: { name: string; amount: string; kcal: number }[];
}

export interface FoodLogEntry extends Macros {
  id: string;
  day: string;
  meal: Meal;
  name: string;
  brand: string | null;
  amount: string;
  grams: number | null;
  source: string | null;
  sourceId: string | null;
  createdAt: string;
}

export interface DayTotals extends Macros {
  day: string;
  waterMl: number;
}

export type SavedKind = 'favourite' | 'custom' | 'meal' | 'recipe';

export interface SavedFoodRow {
  id: string;
  kind: SavedKind;
  key: string;
  food: FoodItem;
}

export const searchFoods = (q: string, filter: 'all' | FoodKind) =>
  apiFetchJson<{ items: FoodItem[]; sources: string[] }>(`/api/foods/search?q=${encodeURIComponent(q)}&filter=${filter}`, { method: 'GET' });

export interface PhotoFood extends Macros {
  name: string;
  amount: string;
  grams: number;
}

// The foods found in a photo of a meal (base64 JPEG).
export const readMealPhoto = (image: string) => apiFetchJson<{ foods: PhotoFood[] }>('/api/foods/photo', { method: 'POST', body: JSON.stringify({ image }) });

export const lookupBarcode = (code: string) => apiFetchJson<FoodItem>(`/api/foods/barcode/${encodeURIComponent(code)}`, { method: 'GET' });

export const getFoodDay = (day: string) => apiFetchJson<{ logs: FoodLogEntry[]; waterMl: number }>(`/api/food-logs?day=${day}`, { method: 'GET' });

export const getFoodSummary = (from: string, to: string) => apiFetchJson<DayTotals[]>(`/api/food-logs/summary?from=${from}&to=${to}`, { method: 'GET' });

export const addFoodLog = (entry: Omit<FoodLogEntry, 'id' | 'createdAt'>) => apiFetchJson<FoodLogEntry>('/api/food-logs', { method: 'POST', body: JSON.stringify(entry) });

export type FoodLogPatch = Partial<Pick<FoodLogEntry, 'meal' | 'amount' | 'grams' | 'kcal' | 'protein' | 'carbs' | 'fat'>>;

export const updateFoodLog = (id: string, patch: FoodLogPatch) => apiFetchJson<FoodLogEntry>(`/api/food-logs/${id}`, { method: 'PATCH', body: JSON.stringify(patch) });

export const deleteFoodLog = (id: string) => apiFetchJson<{ ok: true }>(`/api/food-logs/${id}`, { method: 'DELETE' });

export const putWater = (day: string, ml: number) => apiFetchJson('/api/water', { method: 'PUT', body: JSON.stringify({ day, ml }) });

export const getBodyWeights = (from: string, to: string) => apiFetchJson<{ day: string; kg: number }[]>(`/api/body-weight?from=${from}&to=${to}`, { method: 'GET' });

export const putBodyWeight = (day: string, kg: number) => apiFetchJson('/api/body-weight', { method: 'PUT', body: JSON.stringify({ day, kg }) });

export const getSavedFoods = () => apiFetchJson<SavedFoodRow[]>('/api/saved-foods', { method: 'GET' });

export const putSavedFood = (kind: SavedKind, key: string, food: FoodItem) =>
  apiFetchJson<SavedFoodRow>('/api/saved-foods', { method: 'PUT', body: JSON.stringify({ kind, key, food }) });

export const deleteSavedFood = (id: string) => apiFetchJson<{ ok: true }>(`/api/saved-foods/${id}`, { method: 'DELETE' });

export interface OnboardingAnswersResponse {
  age: number | null;
  weightKg: number | null;
  heightCm: number | null;
  sex: 'male' | 'female' | null;
}

export const getOnboardingAnswers = () => apiFetchJson<OnboardingAnswersResponse | null>('/api/onboarding-answers', { method: 'GET' });

export const saveOnboardingBody = (fields: Partial<OnboardingAnswersResponse>) =>
  apiFetchJson('/api/onboarding-answers', { method: 'PUT', body: JSON.stringify(fields) });
