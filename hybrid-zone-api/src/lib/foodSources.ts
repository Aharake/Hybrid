// One food search over several databases, merged into one list:
//
// - Open Food Facts (free, no key): packaged foods and barcodes, worldwide.
// - USDA FoodData Central (free; USDA_API_KEY, falls back to the rate-limited DEMO_KEY):
//   generic foods (raw/cooked ingredients) plus US branded foods.
// - FatSecret (optional; FATSECRET_CLIENT_ID + FATSECRET_CLIENT_SECRET): generic,
//   brand and restaurant foods with good coverage.
// - Nutritionix (optional; NUTRITIONIX_APP_ID + NUTRITIONIX_APP_KEY): restaurant chains.
//
// Every result is normalised to the same shape, so the app never needs to know where
// a food came from. A source that is slow, down or not configured is simply skipped.

export type FoodKind = 'generic' | 'brand' | 'restaurant';

export interface Macros {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface FoodItem {
  id: string; // "<source>:<sourceId>"
  source: 'off' | 'usda' | 'fatsecret' | 'nutritionix';
  name: string;
  brand: string | null;
  kind: FoodKind;
  per100g: Macros | null; // when the database gives values per 100 g
  serving: { label: string; grams: number | null; macros: Macros } | null; // one portion, as the label describes it
  barcode?: string | null;
}

const UA = 'Hyvo/1.0 (fitness app; food search)';
const TIMEOUT_MS = 6000;

async function getJson(url: string, init: RequestInit = {}): Promise<any> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, headers: { 'User-Agent': UA, Accept: 'application/json', ...(init.headers ?? {}) } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

const r1 = (n: number) => Math.round(n * 10) / 10;
const num = (v: unknown): number => {
  const n = typeof v === 'string' ? parseFloat(v) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : 0;
};
const scale = (m: Macros, f: number): Macros => ({ kcal: Math.round(m.kcal * f), protein: r1(m.protein * f), carbs: r1(m.carbs * f), fat: r1(m.fat * f) });
const tidy = (s: string) => s.replace(/\s+/g, ' ').trim();

/* ------------------------------------------------------------ Open Food Facts */

function offItem(p: any): FoodItem | null {
  const n = p?.nutriments ?? {};
  const name = tidy(p?.product_name_en || p?.product_name || '');
  if (!name) return null;
  let kcal = num(n['energy-kcal_100g']);
  if (!kcal && n['energy_100g']) kcal = num(n['energy_100g']) / 4.184; // kJ only
  if (!kcal) return null;
  const per100g: Macros = { kcal: Math.round(kcal), protein: r1(num(n.proteins_100g)), carbs: r1(num(n.carbohydrates_100g)), fat: r1(num(n.fat_100g)) };
  const sq = num(p?.serving_quantity);
  // Brands come as "Ferrero, Nutella" (product API) or ["xx:kirkland"] (search API).
  const rawBrand = Array.isArray(p?.brands) ? String(p.brands[0] ?? '') : String(p?.brands ?? '').split(',')[0];
  const cleaned = tidy(rawBrand.replace(/^[a-z]{2}:/, '').replace(/-/g, ' '));
  const brand = cleaned ? cleaned.replace(/\b\w/g, (c) => c.toUpperCase()) : null;
  return {
    id: `off:${p.code ?? p._id ?? name}`,
    source: 'off',
    name,
    brand,
    kind: brand ? 'brand' : 'generic',
    per100g,
    serving: sq > 0 ? { label: tidy(String(p.serving_size || `${sq} g`)), grams: sq, macros: scale(per100g, sq / 100) } : null,
    barcode: p.code ?? null,
  };
}

const OFF_FIELDS = 'code,product_name,product_name_en,brands,nutriments,serving_size,serving_quantity';

async function searchOff(q: string): Promise<FoodItem[]> {
  // Open Food Facts' search service (the old /cgi/search.pl endpoint is being retired).
  const url = `https://search.openfoodfacts.org/search?q=${encodeURIComponent(q)}&page_size=24&fields=${OFF_FIELDS}`;
  const data = await getJson(url);
  return (data?.hits ?? data?.products ?? []).map(offItem).filter(Boolean) as FoodItem[];
}

async function barcodeOff(code: string): Promise<FoodItem | null> {
  const data = await getJson(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=${OFF_FIELDS}`);
  return data?.status === 1 ? offItem({ ...data.product, code }) : null;
}

/* ---------------------------------------------------------------------- USDA */

function usdaNutrient(f: any, numbers: string[], names: RegExp, unit?: string): number {
  const ok = (x: any) => !unit || String(x.unitName ?? '').toUpperCase() === unit;
  const list = f.foodNutrients ?? [];
  const hit = list.find((x: any) => numbers.includes(String(x.nutrientNumber)) && ok(x)) ?? list.find((x: any) => names.test(String(x.nutrientName ?? '')) && ok(x));
  return hit ? num(hit.value) : 0;
}

function usdaItem(f: any): FoodItem | null {
  const name = tidy(String(f?.description ?? ''));
  if (!name) return null;
  const kcal = usdaNutrient(f, ['208', '957', '958'], /^Energy/i, 'KCAL'); // never the kJ value
  if (!kcal) return null;
  // Values from the search endpoint are per 100 g (branded foods too).
  const per100g: Macros = {
    kcal: Math.round(kcal),
    protein: r1(usdaNutrient(f, ['203'], /^Protein$/i)),
    carbs: r1(usdaNutrient(f, ['205'], /^Carbohydrate, by difference/i)),
    fat: r1(usdaNutrient(f, ['204'], /^Total lipid/i)),
  };
  const branded = f.dataType === 'Branded';
  const sGrams = branded && /^(g|ml|grm)$/i.test(String(f.servingSizeUnit ?? '')) ? num(f.servingSize) : 0;
  const prettyName = name.charAt(0) + name.slice(1).toLowerCase();
  return {
    id: `usda:${f.fdcId}`,
    source: 'usda',
    name: branded ? prettyName : name,
    brand: branded ? titleCase(tidy(String(f.brandName || f.brandOwner || ''))) || null : null,
    kind: branded ? 'brand' : 'generic',
    per100g,
    serving: sGrams > 0 ? { label: niceServing(String(f.householdServingFullText || ''), sGrams), grams: sGrams, macros: scale(per100g, sGrams / 100) } : null,
    barcode: f.gtinUpc ?? null,
  };
}

// "GIANT EAGLE" -> "Giant Eagle" (labels are often all caps).
function titleCase(s: string): string {
  return s === s.toUpperCase() ? s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : s;
}

// "2 ONZ" -> "2 oz (56 g)"; label text is often upper case.
function niceServing(text: string, grams: number): string {
  const t = tidy(text.toLowerCase().replace(/\bonz\b/g, 'oz').replace(/\bgrm\b/g, 'g'));
  const g = `${Math.round(grams)} g`;
  return t && !/^[\d.]+\s*g$/.test(t) ? `${t} (${g})` : g;
}

function usdaKey(): string {
  return process.env.USDA_API_KEY || 'DEMO_KEY';
}

async function searchUsda(q: string): Promise<FoodItem[]> {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${usdaKey()}&query=${encodeURIComponent(q)}&pageSize=24&dataType=${encodeURIComponent('Foundation,SR Legacy,Survey (FNDDS),Branded')}`;
  const data = await getJson(url);
  return (data?.foods ?? []).map(usdaItem).filter(Boolean) as FoodItem[];
}

async function barcodeUsda(code: string): Promise<FoodItem | null> {
  const url = `https://api.nal.usda.gov/fdc/v1/foods/search?api_key=${usdaKey()}&query=${encodeURIComponent(code)}&pageSize=5&dataType=Branded`;
  const data = await getJson(url);
  const hit = (data?.foods ?? []).find((f: any) => String(f.gtinUpc ?? '').replace(/^0+/, '') === code.replace(/^0+/, ''));
  return hit ? usdaItem(hit) : null;
}

/* ----------------------------------------------------------------- FatSecret */

let fsToken: { value: string; exp: number } | null = null;

async function fatsecretToken(): Promise<string | null> {
  const id = process.env.FATSECRET_CLIENT_ID;
  const secret = process.env.FATSECRET_CLIENT_SECRET;
  if (!id || !secret) return null;
  if (fsToken && fsToken.exp > Date.now() + 60_000) return fsToken.value;
  const res = await fetch('https://oauth.fatsecret.com/connect/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Authorization: `Basic ${Buffer.from(`${id}:${secret}`).toString('base64')}` },
    body: 'grant_type=client_credentials&scope=basic',
  });
  if (!res.ok) return null;
  const j: any = await res.json();
  fsToken = { value: j.access_token, exp: Date.now() + num(j.expires_in) * 1000 };
  return fsToken.value;
}

// "Per 100g - Calories: 165kcal | Fat: 3.57g | Carbs: 0.00g | Protein: 31.02g"
function parseFsDescription(d: string): { label: string; grams: number | null; macros: Macros } | null {
  const m = /^Per (.+?) - Calories: ([\d.]+)kcal \| Fat: ([\d.]+)g \| Carbs: ([\d.]+)g \| Protein: ([\d.]+)g/i.exec(d);
  if (!m) return null;
  const label = m[1].trim();
  const g = /^([\d.]+)\s*g$/i.exec(label);
  return { label, grams: g ? num(g[1]) : null, macros: { kcal: Math.round(num(m[2])), fat: r1(num(m[3])), carbs: r1(num(m[4])), protein: r1(num(m[5])) } };
}

async function searchFatsecret(q: string): Promise<FoodItem[]> {
  const token = await fatsecretToken();
  if (!token) return [];
  const url = `https://platform.fatsecret.com/rest/server.api?method=foods.search&search_expression=${encodeURIComponent(q)}&format=json&max_results=24`;
  const data = await getJson(url, { headers: { Authorization: `Bearer ${token}` } });
  const list = data?.foods?.food ? (Array.isArray(data.foods.food) ? data.foods.food : [data.foods.food]) : [];
  return list
    .map((f: any): FoodItem | null => {
      const s = parseFsDescription(String(f.food_description ?? ''));
      if (!s) return null;
      const per100g = s.grams ? scale(s.macros, 100 / s.grams) : null;
      const brand = f.brand_name ? tidy(String(f.brand_name)) : null;
      return { id: `fatsecret:${f.food_id}`, source: 'fatsecret', name: tidy(String(f.food_name)), brand, kind: brand ? 'brand' : 'generic', per100g, serving: s };
    })
    .filter(Boolean) as FoodItem[];
}

/* --------------------------------------------------------------- Nutritionix */

async function searchNutritionix(q: string): Promise<FoodItem[]> {
  const appId = process.env.NUTRITIONIX_APP_ID;
  const appKey = process.env.NUTRITIONIX_APP_KEY;
  if (!appId || !appKey) return [];
  const headers = { 'x-app-id': appId, 'x-app-key': appKey };
  const data = await getJson(`https://trackapi.nutritionix.com/v2/search/instant?query=${encodeURIComponent(q)}&branded=true&common=false&detailed=true`, { headers });
  return (data?.branded ?? [])
    .slice(0, 12)
    .map((b: any): FoodItem | null => {
      const get = (attr: number) => num((b.full_nutrients ?? []).find((x: any) => x.attr_id === attr)?.value);
      const macros: Macros = { kcal: Math.round(num(b.nf_calories)), protein: r1(get(203)), carbs: r1(get(205)), fat: r1(get(204)) };
      if (!macros.kcal) return null;
      const grams = num(b.serving_weight_grams) || null;
      const restaurant = b.brand_type === 1;
      return {
        id: `nutritionix:${b.nix_item_id}`,
        source: 'nutritionix',
        name: tidy(String(b.food_name)),
        brand: tidy(String(b.brand_name ?? '')) || null,
        kind: restaurant ? 'restaurant' : 'brand',
        per100g: grams ? scale(macros, 100 / grams) : null,
        serving: { label: `${num(b.serving_qty) || 1} ${b.serving_unit ?? 'serving'}`, grams, macros },
      };
    })
    .filter(Boolean) as FoodItem[];
}

/* -------------------------------------------------------------------- merge */

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function score(item: FoodItem, q: string): number {
  const n = norm(item.name);
  const words = norm(q).split(' ').filter(Boolean);
  let s = 0;
  if (n === norm(q)) s += 50;
  if (n.startsWith(norm(q))) s += 25;
  s += words.filter((w) => n.includes(w)).length * 10;
  if (words.length && words.every((w) => n.includes(w))) s += 15;
  s -= Math.min(12, n.length / 8); // shorter names are usually the plain food
  if (item.per100g) s += 4;
  if (item.serving) s += 2;
  if (item.kind === 'generic') s += 12; // a plain "chicken breast" before every brand's version
  if (item.kind === 'generic' && item.source === 'usda') s += 6; // lab-measured whole foods
  return s;
}

export async function searchFoods(q: string, filter: 'all' | FoodKind = 'all'): Promise<{ items: FoodItem[]; sources: string[] }> {
  const query = q.trim().slice(0, 80);
  if (!query) return { items: [], sources: [] };
  const sources: [string, Promise<FoodItem[]>][] = [
    ['usda', searchUsda(query)],
    ['off', searchOff(query)],
    ['fatsecret', searchFatsecret(query)],
    ['nutritionix', searchNutritionix(query)],
  ];
  const settled = await Promise.allSettled(sources.map(([, p]) => p));
  const used: string[] = [];
  const all: FoodItem[] = [];
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled' && r.value.length) {
      used.push(sources[i][0]);
      all.push(...r.value);
    }
  });
  // Same food from two databases: keep the one with the fuller data.
  const byKey = new Map<string, FoodItem>();
  for (const it of all) {
    const k = `${norm(it.name)}|${norm(it.brand ?? '')}`;
    const prev = byKey.get(k);
    const completeness = (x: FoodItem) => (x.per100g ? 2 : 0) + (x.serving ? 1 : 0);
    if (!prev || completeness(it) > completeness(prev)) byKey.set(k, it);
  }
  let items = [...byKey.values()];
  if (filter !== 'all') items = items.filter((it) => it.kind === filter);
  items.sort((a, b) => score(b, query) - score(a, query));
  return { items: items.slice(0, 60), sources: used };
}

export async function lookupBarcode(code: string): Promise<FoodItem | null> {
  const clean = code.replace(/\D/g, '');
  if (clean.length < 6) return null;
  for (const lookup of [barcodeOff, barcodeUsda]) {
    try {
      const hit = await lookup(clean);
      if (hit) return hit;
    } catch {
      // try the next database
    }
  }
  return null;
}
