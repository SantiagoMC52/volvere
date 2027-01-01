import { MapPinIcon } from 'lucide-react';
import Link from 'next/link';

import { FavoriteButton } from '@/components/places/favorite-button';
import { PlaceCategoryBadge } from '@/components/places/place-category-badge';
import { WouldReturnBadge } from '@/components/places/would-return-badge';
import { formatShortArea } from '@/lib/place-area';
import { cn } from '@/lib/utils';
import type { Place, WouldReturn } from '@/types/place';

// Same hues as WouldReturnBadge (see the palette note in
// app/globals.css), used here as a solid strip instead of a text/tint pair —
// the card gives its status colour away before you even read the badge.
export const STATUS_ACCENT: Record<WouldReturn, string> = {
	yes: 'bg-status-yes',
	no: 'bg-status-no',
	maybe: 'bg-status-maybe',
	pending: 'bg-status-pending'
};

// The card's look, apart from what makes it a link: the /about page draws its
// examples with these two so they can't drift from the real thing.
export function placeCardClassName(wouldReturn: WouldReturn): string {
	return cn(
		'border-border/70 bg-card ring-black/3 dark:ring-white/5 relative flex h-full flex-col gap-3 overflow-hidden rounded-2xl border p-5 shadow-sm ring-1 transition-all duration-200 group-hover:border-primary/40 group-hover:shadow-lg',
		// Dashed reads as "not filled in yet", so a place still to visit
		// stands apart from the ones with a verdict.
		wouldReturn === 'pending' &&
			'border-status-pending/50 group-hover:border-status-pending border-dashed'
	);
}

interface PlaceCardContentProps {
	place: Pick<
		Place,
		'name' | 'description' | 'wouldReturn' | 'category' | 'city' | 'country'
	>;
	heading?: 'h2' | 'p';
}

export function PlaceCardContent({
	place,
	heading: Heading = 'h2'
}: PlaceCardContentProps) {
	const description = place.description.trim();
	const area = formatShortArea(place);

	return (
		<>
			<span
				aria-hidden="true"
				className={cn(
					'absolute inset-y-0 left-0 w-1 opacity-80 transition-opacity group-hover:opacity-100',
					STATUS_ACCENT[place.wouldReturn]
				)}
			/>
			{/* `wrap-anywhere`, not `wrap-break-word`: the single mobile
			    column is sized by its content. See place-link.tsx. */}
			<Heading className="pr-8 leading-snug font-semibold tracking-tight text-balance wrap-anywhere">
				{place.name}
			</Heading>

			{description && (
				<p className="text-muted-foreground line-clamp-2 text-sm wrap-anywhere">
					{description}
				</p>
			)}
			<div className="mt-auto flex flex-wrap items-center gap-1.5">
				<WouldReturnBadge value={place.wouldReturn} />
				<PlaceCategoryBadge value={place.category} />
				{area && (
					<span className="text-muted-foreground flex min-w-0 items-center gap-1 text-xs">
						<MapPinIcon
							className="size-3 shrink-0"
							aria-hidden="true"
						/>
						<span className="truncate">{area}</span>
					</span>
				)}
			</div>
		</>
	);
}

interface PlaceCardProps {
	place: Place;
	// Position in the list currently on screen, used only for the first-paint
	// stagger below — not a stable identity, so don't use it as a key.
	index: number;
	listSearch: string;
	onFavoriteRemoved?: () => void;
}

export function PlaceCard({
	place,
	index,
	listSearch,
	onFavoriteRemoved
}: PlaceCardProps) {
	return (
		<li
			// A gentle stagger on first paint only — capped so a long list
			// doesn't leave the last cards waiting.
			className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500"
			style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
		>
			{/* The heart sits next to the link, not inside it: a button within
			    an anchor is invalid, and tapping it would open the place.
			    The wrapper takes the hover so both lift together. */}
			<div className="group relative h-full transition-transform duration-200 hover:-translate-y-1">
				<Link
					href={
						listSearch
							? `/places/${place.id}?${listSearch}`
							: `/places/${place.id}`
					}
					className={placeCardClassName(place.wouldReturn)}
				>
					<PlaceCardContent place={place} />
				</Link>
				<FavoriteButton
					placeId={place.id}
					placeName={place.name}
					favorite={place.favorite}
					onRemoved={onFavoriteRemoved}
					className="absolute top-3.5 right-3"
				/>
			</div>
		</li>
	);
}
