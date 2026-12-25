'use client';

import { Shirt, Sparkles } from 'lucide-react';
import Image from 'next/image';
import { useMemo, useState, useTransition } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { SelectInput } from '@/components/ui/form-controls';
import { createOutfitAction } from '@/features/wardrobe/actions';
import { suggestOutfits } from '@/features/wardrobe/lib/outfit-suggestions';
import {
  OCCASION_LABELS,
  OCCASIONS,
  SEASON_LABELS,
  SEASONS,
  type ClothingItemRecord,
  type Occasion,
  type Season,
} from '@/features/wardrobe/types/wardrobe.types';

type OutfitSuggesterProps = {
  items: ClothingItemRecord[];
};

export function OutfitSuggester({ items }: OutfitSuggesterProps) {
  const [occasion, setOccasion] = useState<Occasion | ''>('');
  const [season, setSeason] = useState<Season | ''>('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const suggestions = useMemo(
    () => (showSuggestions ? suggestOutfits(items, { occasion, season, limit: 3 }) : []),
    [items, occasion, season, showSuggestions],
  );

  const saveSuggestion = (name: string, suggestionOccasion: Occasion | null, itemIds: string[]) => {
    setError(null);
    setMessage(null);
    const formData = new FormData();
    formData.set('name', name);
    if (suggestionOccasion) formData.set('occasion', suggestionOccasion);
    itemIds.forEach((id) => formData.append('itemIds', id));

    startTransition(async () => {
      const result = await createOutfitAction(formData);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setMessage(`Saved "${name}" to your outfits.`);
    });
  };

  if (items.length < 2) return null;

  return (
    <section aria-labelledby="outfit-suggester-heading" className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 id="outfit-suggester-heading" className="flex items-center gap-1.5 text-sm font-semibold">
            <Sparkles aria-hidden="true" className="size-4 text-violet" />
            Local outfit ideas
          </h3>
          <p className="text-xs text-muted-foreground">
            Combines items you already own by occasion, season and colour. Runs locally — nothing is sent to AI services.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SelectInput
            aria-label="Filter suggestions by occasion"
            value={occasion}
            onChange={(event) => setOccasion(event.currentTarget.value as Occasion | '')}
            className="w-32"
          >
            <option value="">Any occasion</option>
            {OCCASIONS.map((value) => (
              <option key={value} value={value}>{OCCASION_LABELS[value]}</option>
            ))}
          </SelectInput>
          <SelectInput
            aria-label="Filter suggestions by season"
            value={season}
            onChange={(event) => setSeason(event.currentTarget.value as Season | '')}
            className="w-32"
          >
            <option value="">Any season</option>
            {SEASONS.map((value) => (
              <option key={value} value={value}>{SEASON_LABELS[value]}</option>
            ))}
          </SelectInput>
          <Button type="button" variant="secondary" size="sm" onClick={() => setShowSuggestions(true)}>
            Suggest outfits
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {message ? <p role="status" className="text-sm text-success">{message}</p> : null}

      {showSuggestions ? (
        suggestions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Add at least one top (shirt/t-shirt) and one bottom (trousers/jeans) matching these filters to see ideas.
          </p>
        ) : (
          <ul className="grid gap-3 md:grid-cols-3">
            {suggestions.map((suggestion) => (
              <li key={suggestion.key} className="flex flex-col gap-3 rounded-lg border border-border p-3">
                <div className="flex gap-1.5">
                  {suggestion.items.map((item) => (
                    <span
                      key={item.id}
                      title={item.name}
                      className="relative flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted"
                    >
                      {item.photoKey ? (
                        <Image
                          src={`/api/wardrobe/photos/${item.photoKey}`}
                          alt={item.name}
                          fill
                          unoptimized
                          sizes="48px"
                          className="object-cover"
                        />
                      ) : (
                        <Shirt aria-hidden="true" className="size-4 text-muted-foreground" />
                      )}
                    </span>
                  ))}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{suggestion.name}</p>
                  <p className="text-xs text-muted-foreground">{suggestion.reason}</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={isPending}
                  className="mt-auto self-start"
                  onClick={() =>
                    saveSuggestion(
                      suggestion.name,
                      suggestion.occasion,
                      suggestion.items.map((item) => item.id),
                    )
                  }
                >
                  Save outfit
                </Button>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </section>
  );
}
