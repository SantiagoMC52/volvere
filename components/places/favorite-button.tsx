'use client';

import { HeartIcon } from 'lucide-react';
import { startTransition, useOptimistic } from 'react';

import { setFavorite } from '@/app/places/actions';
import { showFlash } from '@/components/flash-toast';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface FavoriteButtonProps {
	placeId: string;
	placeName: string;
	favorite: boolean;
	// Called once a removal is saved. It may run after this button is gone:
	// under the favourites filter, that same save takes the card away.
	onRemoved?: () => void;
	className?: string;
}

export function FavoriteButton({
	placeId,
	placeName,
	favorite,
	onRemoved,
	className
}: FavoriteButtonProps) {
	// The heart flips on tap, before the save. The action revalidates the page,
	// so `favorite` arrives updated by the time the optimistic value is
	// dropped; if the save fails it never does, and the heart goes back alone.
	const [shown, setShown] = useOptimistic(favorite);

	const handleClick = () => {
		const next = !shown;

		startTransition(async () => {
			setShown(next);

			try {
				const result = await setFavorite(placeId, next);
				if (!result.ok) {
					showFlash('favorite-error');
				} else if (!next) {
					onRemoved?.();
				}
			} catch (err) {
				// The request itself failed, e.g. no signal.
				console.error('[favorite] no se ha podido guardar:', err);
				showFlash('favorite-error');
			}
		});
	};

	return (
		<Button
			variant="ghost"
			size="icon-lg"
			onClick={handleClick}
			// The label stays put and aria-pressed carries the state: changing
			// both would announce "remove from favourites, pressed".
			aria-label={`Favorito: ${placeName}`}
			aria-pressed={shown}
			className={cn(
				'rounded-full',
				shown
					? 'text-favorite hover:text-favorite'
					: 'text-muted-foreground',
				className
			)}
		>
			<HeartIcon
				className={cn('size-5', shown && 'fill-current')}
				aria-hidden="true"
			/>
		</Button>
	);
}
