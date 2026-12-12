'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { toggleOutfitFavouriteAction } from '@/features/wardrobe/actions';

type FavouriteOutfitButtonProps = {
  outfitId: string;
  outfitName: string;
  isFavourite: boolean;
};

export function FavouriteOutfitButton({ outfitId, outfitName, isFavourite }: FavouriteOutfitButtonProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggle = () => {
    setServerError(null);
    startTransition(async () => {
      const result = await toggleOutfitFavouriteAction(outfitId);
      if (!result.ok) setServerError(result.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        variant="ghost"
        size="sm"
        onClick={toggle}
        disabled={isPending}
        aria-pressed={isFavourite}
        aria-label={`${isFavourite ? 'Remove' : 'Add'} ${outfitName} ${isFavourite ? 'from' : 'to'} favourites`}
      >
        {isFavourite ? 'Favourited' : 'Favourite'}
      </Button>
      {serverError ? (
        <p role="alert" className="text-sm text-danger">
          {serverError}
        </p>
      ) : null}
    </div>
  );
}
