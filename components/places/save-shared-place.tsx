'use client';

import { BookmarkPlusIcon, Loader2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';

import { saveSharedPlace } from '@/app/places/actions';
import { showFlash } from '@/components/flash-toast';
import { DuplicateWarning } from '@/components/places/duplicate-warning';
import { Button } from '@/components/ui/button';
import type { CountryCode } from '@/lib/country';
import { toPlaceHref } from '@/lib/place-filters';
import type { Place } from '@/types/place';

interface SaveSharedPlaceProps {
	token: string;
	country?: CountryCode;
	// Places the visitor already has that look like this one.
	duplicates: Place[];
}

export function SaveSharedPlace({
	token,
	country,
	duplicates
}: SaveSharedPlaceProps) {
	// The ones the page opened with. Saving refreshes it on the way out, and by
	// then the new copy would be warning about itself.
	const [savedBefore] = useState(duplicates);
	const router = useRouter();
	// Stays pending until the new page is on screen, so the button can't be
	// pressed again meanwhile and leave two copies.
	const [pending, startTransition] = useTransition();

	const handleClick = () => {
		startTransition(async () => {
			try {
				const result = await saveSharedPlace(token);
				if (!result.ok) {
					showFlash('shared-place-save-error');
					return;
				}

				showFlash(
					result.missingImages
						? 'shared-place-saved-without-images'
						: 'shared-place-saved'
				);
				router.push(toPlaceHref(result.id, country));
			} catch (err) {
				console.error('[save-shared-place] no se ha guardado:', err);
				showFlash('shared-place-save-error');
			}
		});
	};

	return (
		<div className="flex w-full max-w-md flex-col items-start gap-3">
			{savedBefore.length > 0 && (
				<div className="w-full">
					<DuplicateWarning duplicates={savedBefore} />
				</div>
			)}
			<Button size="sm" onClick={handleClick} disabled={pending}>
				{pending ? (
					<Loader2Icon className="animate-spin" />
				) : (
					<BookmarkPlusIcon />
				)}
				{pending ? 'Guardando…' : 'Guardar en mi lista'}
			</Button>
		</div>
	);
}
