// Calorie target and portion maths for the Food tab.
import type { FoodItem, Macros, Meal } from '@/api/food';
import type { NutritionGoal, NutritionTarget } from '@/api/preferences';

export type Sex = 'male' | 'female';

export interface BodyDetails {
  weightKg: number;
  heightCm: number;
  age: number;
  sex: Sex | null;
}

export const ACTIVITY_LEVELS: { id: string; label: string; sub: string; factor: number }[] = [
  { id: 'low', label: 'Low', sub: 'Little training, mostly sitting', factor: 1.25 },
  { id: 'light', label: 'Light', sub: '1–2 sessions a week', factor: 1.35 },
  { id: 'active', label: 'Active', sub: '3–5 sessions a week', factor: 1.45 },
  { id: 'very', label: 'Very active', sub: '6+ sessions a week', factor: 1.65 },
];

export const GOALS: { id: NutritionGoal; label: string; sub: string; offset: number }[] = [
  { id: 'maintain', label: 'Maintain', sub: 'Keep your weight, fuel training', offset: 0 },
  { id: 'cut', label: 'Cut', sub: 'Lose about 0.5 kg a week', offset: -500 },
  { id: 'bulk', label: 'Bulk', sub: 'Lean gain, about 0.25 kg a week', offset: 300 },
  { id: 'dirty_bulk', label: 'Dirty bulk', sub: 'Fast gain, more fat along the way', offset: 600 },
];

export const PROTEIN_PER_KG = 2.2;
export const DEFAULT_WATER_ML = 3000;
export const GLASS_ML = 250;

// Activity level matching how many sessions a week the person's program has.
export function activityForSessions(perWeek: number): number {
  if (perWeek >= 6) return 1.65;
  if (perWeek >= 3) return 1.45;
  if (perWeek >= 1) return 1.35;
  return 1.25;
}

// Mifflin-St Jeor resting metabolism. With no sex given, the midpoint of the two.
export function baseMetabolism(b: BodyDetails): number {
  const core = 10 * b.weightKg + 6.25 * b.heightCm - 5 * b.age;
  const adj = b.sex === 'male' ? 5 : b.sex === 'female' ? -161 : -78;
  return Math.round(core + adj);
}

const round = (n: number, step: number) => Math.round(n / step) * step;

export function estimateTarget(b: BodyDetails, activity: number, goal: NutritionGoal): { bmr: number; activityKcal: number; offset: number; kcal: number } {
  const bmr = baseMetabolism(b);
  const maintain = round(bmr * activity, 50);
  const offset = GOALS.find((g) => g.id === goal)?.offset ?? 0;
  return { bmr, activityKcal: maintain - bmr, offset, kcal: Math.max(1200, maintain + offset) };
}

// Protein from body weight, fat ~28% of calories, carbs the rest.
export function macroSplit(kcal: number, weightKg: number): { protein: number; carbs: number; fat: number } {
  const protein = round(weightKg * PROTEIN_PER_KG, 5);
  const fat = round((kcal * 0.28) / 9, 5);
  const carbs = Math.max(0, round((kcal - protein * 4 - fat * 9) / 4, 5));
  return { protein, carbs, fat };
}

// Protein and fat set by hand; carbs take whatever calories are left.
export function splitWith(kcal: number, protein: number, fat: number): { protein: number; carbs: number; fat: number } {
  return { protein, fat, carbs: Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4)) };
}

export function buildTarget(b: BodyDetails, activity: number, goal: NutritionGoal, kcalOverride?: number, macros?: { protein: number; fat: number }): NutritionTarget {
  const est = estimateTarget(b, activity, goal);
  const kcal = kcalOverride ?? est.kcal;
  const split = macros ? splitWith(kcal, macros.protein, macros.fat) : macroSplit(kcal, b.weightKg);
  return { kcal, ...split, goal, activity, custom: kcalOverride !== undefined && kcalOverride !== est.kcal };
}

/* ------------------------------------------------------------------ portions */

export type PortionUnit = 'g' | 'serving' | 'oz';

export function unitsFor(item: FoodItem): PortionUnit[] {
  const u: PortionUnit[] = [];
  if (item.per100g) u.push('g');
  if (item.serving) u.push('serving');
  if (item.per100g) u.push('oz');
  return u.length ? u : ['serving'];
}

export function defaultPortion(item: FoodItem): { unit: PortionUnit; qty: number } {
  if (item.serving) return { unit: 'serving', qty: 1 };
  return { unit: 'g', qty: 100 };
}

const OZ = 28.35;

export function portionMacros(item: FoodItem, unit: PortionUnit, qty: number): { macros: Macros; grams: number | null; amount: string } {
  const r1 = (n: number) => Math.round(n * 10) / 10;
  const scale = (m: Macros, f: number): Macros => ({ kcal: Math.round(m.kcal * f), protein: r1(m.protein * f), carbs: r1(m.carbs * f), fat: r1(m.fat * f) });
  if (unit === 'serving' && item.serving) {
    const grams = item.serving.grams ? item.serving.grams * qty : null;
    const label = qty === 1 ? item.serving.label : `${qty} × ${item.serving.label}`;
    return { macros: scale(item.serving.macros, qty), grams, amount: label };
  }
  const per100 = item.per100g ?? item.serving?.macros ?? { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  const grams = unit === 'oz' ? qty * OZ : qty;
  return { macros: scale(per100, grams / 100), grams, amount: unit === 'oz' ? `${qty} oz` : `${Math.round(grams)} g` };
}

export function stepFor(unit: PortionUnit): number {
  return unit === 'g' ? 10 : unit === 'oz' ? 0.5 : 0.5;
}

/* ---------------------------------------------------------------------- misc */

export function mealForTime(d: Date = new Date()): Meal {
  const h = d.getHours();
  if (h >= 4 && h < 11) return 'breakfast';
  if (h >= 11 && h < 15) return 'lunch';
  if (h >= 17 && h < 22) return 'dinner';
  return 'snack';
}

export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snack' };

export function sumMacros(list: Macros[]): Macros {
  return list.reduce((a, m) => ({ kcal: a.kcal + m.kcal, protein: a.protein + m.protein, carbs: a.carbs + m.carbs, fat: a.fat + m.fat }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}
