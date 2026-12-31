import Link from 'next/link';

import { PlaceCategoryBadge } from '@/components/places/place-category-badge';
import { WouldReturnBadge } from '@/components/places/would-return-badge';
import { cn } from '@/lib/utils';
import type { Place, WouldReturn } from '@/types/place';

// Same hues as WouldReturnBadge (see the palette note in
// app/globals.css), used here as a solid strip instead of a text/tint pair —
// the card gives its status colour away before you even read the badge.
const STATUS_ACCENT: Record<WouldReturn, string> = {
	yes: 'bg-status-yes',
	no: 'bg-status-no',
	maybe: 'bg-status-maybe',
	pending: 'bg-status-pending'
};

interface PlaceCardProps {
	place: Place;
	// Position in the list currently on screen, used only for the first-paint
	// stagger below — not a stable identity, so don't use it as a key.
	index: number;
	listSearch: string;
}

export function PlaceCard({ place, index, listSearch }: PlaceCardProps) {
	const description = place.description.trim();

	return (
		<li
			// A gentle stagger on first paint only — capped so a long list
			// doesn't leave the last cards waiting.
			className="animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500"
			style={{ animationDelay: `${Math.min(index, 8) * 60}ms` }}
		>
			<Link
				href={
					listSearch
						? `/places/${place.id}?${listSearch}`
						: `/places/${place.id}`
				}
				className={cn(
					'group border-border/70 bg-card ring-black/3 dark:ring-white/5 relative flex h-full flex-col gap-3 overflow-hidden rounded-2xl border p-5 shadow-sm ring-1 transition-all duration-200 hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg',
					// Dashed reads as "not filled in yet", so a place still
					// to visit stands apart from the ones with a verdict.
					place.wouldReturn === 'pending' &&
						'border-status-pending/50 hover:border-status-pending border-dashed'
				)}
			>
				<span
					aria-hidden="true"
					className={cn(
						'absolute inset-y-0 left-0 w-1 opacity-80 transition-opacity group-hover:opacity-100',
						STATUS_ACCENT[place.wouldReturn]
					)}
				/>
				{/* `wrap-anywhere`, not `wrap-break-word`: the single mobile
				    column is sized by its content. See place-link.tsx. */}
				<h2 className="pr-1 leading-snug font-semibold tracking-tight text-balance wrap-anywhere">
					{place.name}
				</h2>

				{description && (
					<p className="text-muted-foreground line-clamp-2 text-sm wrap-anywhere">
						{description}
					</p>
				)}
				<div className="mt-auto flex flex-wrap items-center gap-1.5">
					<WouldReturnBadge value={place.wouldReturn} />
					<PlaceCategoryBadge value={place.category} />
				</div>
			</Link>
		</li>
	);
}
