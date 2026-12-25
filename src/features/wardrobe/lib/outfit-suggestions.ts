import type { ClothingItemRecord, Occasion, Season } from '@/features/wardrobe/types/wardrobe.types';

export type SuggestedOutfit = {
  key: string;
  name: string;
  occasion: Occasion | null;
  items: ClothingItemRecord[];
  reason: string;
  score: number;
};

const NEUTRAL_COLOURS = new Set([
  'black',
  'white',
  'grey',
  'gray',
  'charcoal',
  'navy',
  'beige',
  'cream',
  'brown',
  'tan',
  'khaki',
  'olive',
  'denim',
  'blue',
]);

function normalizeColour(colour: string): string {
  return colour.trim().toLocaleLowerCase();
}

function isNeutral(colour: string): boolean {
  const normalized = normalizeColour(colour);
  if (!normalized) return false;
  return [...NEUTRAL_COLOURS].some((neutral) => normalized.includes(neutral));
}

function matchesOccasion(item: ClothingItemRecord, occasion: Occasion | ''): boolean {
  if (!occasion) return true;
  return item.occasion === occasion || item.occasion === null;
}

function matchesSeason(item: ClothingItemRecord, season: Season | ''): boolean {
  if (!season) return true;
  return item.season === season || item.season === 'all-season' || item.season === null;
}

function colourScore(items: ClothingItemRecord[]): { score: number; label: string } {
  const colours = items.map((item) => normalizeColour(item.colour)).filter(Boolean);
  if (colours.length < 2) return { score: 0, label: '' };
  if (colours.every((colour) => colour === colours[0])) return { score: 2, label: 'Monochrome pairing' };
  if (colours.every((colour) => isNeutral(colour))) return { score: 2, label: 'Easy neutral palette' };
  if (colours.some((colour) => isNeutral(colour))) return { score: 1, label: 'Balanced with neutral' };
  return { score: 0, label: '' };
}

/**
 * Deterministic, local-only outfit suggestions built strictly from items the user owns.
 * Makes zero external API calls.
 */
export function suggestOutfits(
  items: ClothingItemRecord[],
  options: { occasion?: Occasion | ''; season?: Season | ''; limit?: number } = {},
): SuggestedOutfit[] {
  const occasion = options.occasion ?? '';
  const season = options.season ?? '';
  const limit = options.limit ?? 3;

  const eligible = items.filter((item) => matchesOccasion(item, occasion) && matchesSeason(item, season));
  const tops = eligible.filter((item) => item.category === 'shirt' || item.category === 't-shirt');
  const bottoms = eligible.filter((item) => item.category === 'trousers' || item.category === 'jeans');
  const shoes = eligible.filter((item) => item.category === 'shoes');

  if (tops.length === 0 || bottoms.length === 0) return [];

  const candidates: SuggestedOutfit[] = [];

  for (const top of tops) {
    for (const bottom of bottoms) {
      const pairShoes = shoes.find((shoe) =>
        (!occasion || shoe.occasion === occasion || shoe.occasion === null) &&
        (!season || shoe.season === season || shoe.season === 'all-season' || shoe.season === null),
      );
      const combo = pairShoes ? [top, bottom, pairShoes] : [top, bottom];
      const reasons: string[] = [];
      let score = 0;

      const sharedOccasion =
        occasion ||
        (top.occasion && bottom.occasion && top.occasion === bottom.occasion ? top.occasion : null);
      if (sharedOccasion) {
        score += 2;
        reasons.push(`${sharedOccasion[0]?.toUpperCase()}${sharedOccasion.slice(1)} ready`);
      }

      if (season && (top.season === season || bottom.season === season)) {
        score += 1;
        reasons.push(`Fits ${season}`);
      } else if (top.season && bottom.season && top.season === bottom.season) {
        score += 1;
        reasons.push(`Same season`);
      }

      const colour = colourScore(combo);
      score += colour.score;
      if (colour.label) reasons.push(colour.label);

      candidates.push({
        key: combo.map((item) => item.id).sort().join('|'),
        name: `${top.name} + ${bottom.name}`,
        occasion: sharedOccasion || top.occasion || bottom.occasion || null,
        items: combo,
        reason: reasons.length > 0 ? reasons.join(' · ') : 'Simple top and bottom combo',
        score,
      });
    }
  }

  const seen = new Set<string>();
  return candidates
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
    .filter((candidate) => {
      if (seen.has(candidate.key)) return false;
      seen.add(candidate.key);
      return true;
    })
    .slice(0, limit);
}
