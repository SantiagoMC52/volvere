'use client';

import { BookmarkPlusIcon, Loader2Icon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTransition } from 'react';

import { saveSharedPlace } from '@/app/places/actions';
import { showFlash } from '@/components/flash-toast';
import { Button } from '@/components/ui/button';

export function SaveSharedPlaceButton({ token }: { token: string }) {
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
				router.push(`/places/${result.id}`);
			} catch (err) {
				console.error('[save-shared-place] no se ha guardado:', err);
				showFlash('shared-place-save-error');
			}
		});
	};

	return (
		<Button size="sm" onClick={handleClick} disabled={pending}>
			{pending ? (
				<Loader2Icon className="animate-spin" />
			) : (
				<BookmarkPlusIcon />
			)}
			{pending ? 'Guardando…' : 'Guardar en mi lista'}
		</Button>
	);
}
