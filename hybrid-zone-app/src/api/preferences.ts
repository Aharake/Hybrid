import { apiFetchJson } from './client';

// Per-account app settings that should follow the user to a new device.
export interface AppSettings {
  unitSystem?: 'metric' | 'imperial';
  restDuration?: number;
  runType?: 'open' | 'distance' | 'interval';
  distanceGoal?: number;
  metricOrder?: Record<string, string[]>;
  weeklyGoal?: { onboarded: boolean; includeRun: boolean; includeSteps: boolean; stepGoal: number };
  nutrition?: NutritionTarget;
  statsLayout?: { id: string; size: 'S' | 'M' | 'L' }[];
  program?: { id: string; startedAt: number; builtWeek?: number; name?: string };
  runProgram?: { id: string; startedAt: number; builtWeek?: number; goalKm?: number; weeks?: number; days?: string[] };
}

export type NutritionGoal = 'maintain' | 'cut' | 'bulk' | 'dirty_bulk';

export interface NutritionTarget {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  goal: NutritionGoal;
  activity: number; // multiplier on base metabolism, e.g. 1.45
  custom?: boolean; // the person adjusted the estimate by hand
  waterMl?: number;
}

export interface PreferencesPayload {
  enabledMetrics?: Record<string, Record<string, boolean>>;
  settings?: AppSettings;
}

export interface PreferencesResponse {
  id: string;
  userId: string;
  enabledMetrics: Record<string, Record<string, boolean>>;
  settings: AppSettings | null;
}

export async function getPreferences(): Promise<PreferencesResponse | null> {
  return apiFetchJson<PreferencesResponse | null>('/api/preferences', { method: 'GET' });
}

export async function savePreferences(payload: PreferencesPayload): Promise<PreferencesResponse> {
  return apiFetchJson<PreferencesResponse>('/api/preferences', { method: 'PUT', body: JSON.stringify(payload) });
}
