// How-to guides for the exercises in the app: written steps, the muscles worked,
// and two photos (start and finish position). The data is the public-domain
// free-exercise-db (https://github.com/yuhonas/free-exercise-db, Unlicense),
// matched by hand to this app's exercise names and saved in data/exerciseGuides.json.
// The photos aren't bundled; they load on demand from a CDN, pinned to one
// version of the dataset so they can't change underneath the app.
import guides from '@/data/exerciseGuides.json';

export interface ExerciseGuide {
  id: string;
  name: string; // the dataset's own name for the movement
  level: string | null;
  equipment: string | null;
  primary: string[];
  secondary: string[];
  steps: string[];
  images: number;
}

const IMAGE_BASE = 'https://cdn.jsdelivr.net/gh/yuhonas/free-exercise-db@f00c92c7dcf1216a928a52c3706c7ce8e2f71ed5/exercises';

const BY_NAME = guides as Record<string, ExerciseGuide>;

// Null for exercises with no match (e.g. one you typed in yourself).
export function guideFor(name: string): ExerciseGuide | null {
  return BY_NAME[name.trim().toLowerCase()] ?? null;
}

export function guideImageUrls(guide: ExerciseGuide): string[] {
  return Array.from({ length: guide.images }, (_, i) => `${IMAGE_BASE}/${guide.id}/${i}.jpg`);
}
