import { Plant } from '../types';

/**
 * Compute Levenshtein edit distance for typo-tolerant plant search.
 */
function editDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

export function fuzzyScorePlant(plant: Plant, rawQuery: string): number {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return 1;

  const haystack = [
    plant.name,
    plant.scientificName,
    plant.category,
    plant.origin,
    plant.sunlight,
    plant.watering,
    plant.petSafe ? 'pet safe dog cat friendly non toxic' : 'keep away from pets',
    ...plant.tags,
    ...plant.roomTypes,
  ]
    .join(' ')
    .toLowerCase();

  if (haystack.includes(query)) {
    return plant.name.toLowerCase().includes(query) ? 100 : 75;
  }

  const queryWords = query.split(/\s+/).filter(Boolean);
  const hayWords = haystack.split(/[^a-z0-9]+/).filter(Boolean);
  let score = 0;

  for (const qw of queryWords) {
    if (haystack.includes(qw)) {
      score += 32;
      continue;
    }
    const maxDist = qw.length <= 4 ? 1 : 2;
    let best = maxDist + 1;
    for (const hw of hayWords) {
      if (Math.abs(hw.length - qw.length) > maxDist) continue;
      const d = editDistance(qw, hw);
      if (d < best) best = d;
    }
    if (best <= maxDist) {
      score += best === 1 ? 22 : 14;
    }
  }

  return score;
}

export function searchPlantsFuzzy(plants: Plant[], query: string): Plant[] {
  const trimmed = query.trim();
  if (!trimmed) return plants;
  return plants
    .map((plant) => ({ plant, score: fuzzyScorePlant(plant, trimmed) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.plant);
}
