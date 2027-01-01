import {
	FileTextIcon,
	GlobeIcon,
	ImagesIcon,
	MapPinIcon,
	PhoneIcon
} from 'lucide-react';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { VolvereMark } from '@/components/icons/volvere';
import { PlaceCategoryBadge } from '@/components/places/place-category-badge';
import { PlaceField } from '@/components/places/place-field';
import { PlaceGallery } from '@/components/places/place-gallery';
import { PlaceLink } from '@/components/places/place-link';
import { SaveSharedPlace } from '@/components/places/save-shared-place';
import { toLocationLink } from '@/lib/location';
import { toPhoneList } from '@/lib/phone';
import { formatArea } from '@/lib/place-area';
import { findDuplicates } from '@/lib/place-duplicates';
import { getPlaces, isOwnSharedPlace } from '@/lib/places';
import { getSharedPlace, getSharedPlaceImages } from '@/lib/shared-places';
import { getClaims } from '@/lib/supabase/server';
import type { Place, SharedPlace } from '@/types/place';

// The one page anyone can open. What it may show is decided in SQL by
// public.get_shared_place, not here: the verdict and the date never reach this
// component in the first place, and the notes only when their owner chose to
// share them.

export async function generateMetadata({ params }: PageProps<'/s/[token]'>) {
	const { token } = await params;
	const place = await getSharedPlace(token);

	return {
		title: place ? `${place.name} · Volveré` : 'Volveré',
		// A share link is meant for one person, not for a search engine that
		// would keep serving it long after the token is revoked.
		robots: { index: false, follow: false }
	};
}

// The visitor's own places, never the sharer's: RLS decides what getPlaces sees.
async function findSavedAlready(shared: SharedPlace): Promise<Place[]> {
	try {
		return findDuplicates(shared, await getPlaces());
	} catch (err) {
		// Only a hint: the shared place is still worth showing without it.
		console.error('[shared-place] duplicate check failed:', err);
		return [];
	}
}

export default async function SharedPlacePage({
	params
}: PageProps<'/s/[token]'>) {
	const { token } = await params;
	const place = await getSharedPlace(token);

	// Revoked, mistyped, or never a token at all — all the same answer, so the
	// page never tells a stranger which of the three it was.
	if (!place) {
		notFound();
	}

	// Only decides which button to draw, so the local check is enough; saving
	// goes through getUser() in the action.
	const signedIn = (await getClaims()) !== null;
	const [images, isOwner] = await Promise.all([
		getSharedPlaceImages(token),
		signedIn && isOwnSharedPlace(token)
	]);
	const canSave = signedIn && !isOwner;
	const duplicates = canSave ? await findSavedAlready(place) : [];
	const locationLink = place.location && toLocationLink(place.location);
	const area = formatArea(place);
	const phones = toPhoneList(place);

	// Same rule as the owner's page for the text; the field itself only
	// renders when something reaches here, since "sin notas" would read as
	// the owner having written none, and that is not the visitor's business.
	const description = place.description?.trim();

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pt-6 pb-12 sm:px-8 sm:pt-8">
			{/* The layout's header only renders for a signed-in user, so this is
			    the only thing telling a visitor where the page comes from. */}
			{!signedIn && (
				<div className="text-muted-foreground flex items-center gap-2">
					<VolvereMark className="size-5 shrink-0" />
					<span className="text-sm font-medium">Volveré</span>
				</div>
			)}

			<div className="flex flex-col items-start gap-2">
				<h1 className="text-3xl font-semibold tracking-tight wrap-anywhere">
					{place.name}
				</h1>
				{/* "Otros" tells a visitor nothing, so it stays off the page. */}
				{place.category !== 'other' && (
					<PlaceCategoryBadge
						value={place.category}
						className="px-3 py-1 text-sm"
					/>
				)}
				{/* The owner opening their own link already has the place. */}
				{canSave && (
					<div className="w-full pt-2">
						<SaveSharedPlace
							token={token}
							country={place.country}
							duplicates={duplicates}
						/>
					</div>
				)}
			</div>

			{description && (
				<PlaceField
					label="Notas"
					icon={FileTextIcon}
					empty="Sin notas."
				>
					<p className="max-w-prose text-sm whitespace-pre-line wrap-break-word">
						{description}
					</p>
				</PlaceField>
			)}

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<PlaceField
					label="Ubicación"
					icon={MapPinIcon}
					empty="Sin ubicación."
				>
					{(area || locationLink) && (
						<div className="flex flex-col gap-1">
							{area && (
								<p className="text-sm wrap-anywhere">{area}</p>
							)}
							{locationLink && (
								<PlaceLink href={locationLink.href} external>
									{locationLink.label}
								</PlaceLink>
							)}
						</div>
					)}
				</PlaceField>

				<PlaceField
					label={phones.length > 1 ? 'Teléfonos' : 'Teléfono'}
					icon={PhoneIcon}
					empty="Sin teléfono."
				>
					{phones.length > 0 && (
						<div className="flex flex-col">
							{phones.map(({ field, number }) => (
								<PlaceLink
									key={field}
									href={`tel:${number}`}
									icon={PhoneIcon}
								>
									{number}
								</PlaceLink>
							))}
						</div>
					)}
				</PlaceField>
			</div>

			<PlaceField label="Web" icon={GlobeIcon} empty="Sin web.">
				{place.url && (
					<PlaceLink href={place.url} external>
						{place.url
							.replace(/^https?:\/\//, '')
							.replace(/\/$/, '')}
					</PlaceLink>
				)}
			</PlaceField>

			<PlaceField label="Fotos" icon={ImagesIcon} empty="Sin fotos.">
				{images.length > 0 && (
					<PlaceGallery images={images} placeName={place.name} />
				)}
			</PlaceField>

			{/* A quiet line rather than the button: there is no telling a
			    stranger from a user signed out in this browser, and a stranger
			    may not even be able to sign up. */}
			{!signedIn && (
				<div className="text-muted-foreground flex flex-col items-center gap-2 text-center text-sm">
					<p>
						¿Usas Volveré?{' '}
						<Link
							href={`/login?next=${encodeURIComponent(`/s/${token}`)}`}
							className="text-primary underline-offset-4 hover:underline"
						>
							Entra para guardarlo en tu lista
						</Link>
					</p>
					<p>
						<Link
							href="/about"
							className="underline-offset-4 hover:underline"
						>
							¿Qué es Volveré?
						</Link>
					</p>
				</div>
			)}
		</div>
	);
}
