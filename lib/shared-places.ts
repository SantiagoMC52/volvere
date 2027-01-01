import { cache } from 'react';

import type { CountryCode } from '@/lib/country';
import { IMAGE_BUCKET } from '@/lib/images';
import { signImagePaths } from '@/lib/place-images';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import type { PlaceCategory, PlaceImage, SharedPlace } from '@/types/place';

// Reading by token goes through two security definer functions instead of the
// tables: `anon` has no grant on public.places at all, and giving it one would
// mean a policy that lets anybody list every shared place. See the migration
// 20260826161515_add_place_share_token.sql.
//
// The client is the ordinary cookie-bound one: the visitor is usually
// anonymous, but the grants cover `authenticated` too, so the owner opening
// their own link sees the same page as everyone else.

interface SharedPlaceRow {
	name: string;
	category: PlaceCategory;
	// Null both when there are no notes and when they are not shared; the
	// function makes no difference between the two, on purpose.
	description: string | null;
	city: string | null;
	country: CountryCode | null;
	location: string | null;
	phone: string | null;
	phone_secondary: string | null;
	url: string | null;
}

// Postgres rejects a token that isn't a uuid before the function runs. A
// hand-typed or truncated link is a wrong link, not a server error.
const INVALID_TEXT_REPRESENTATION = '22P02';

// Wrapped in React.cache so generateMetadata and the page itself share one
// round trip instead of asking twice for the same token.
export const getSharedPlace = cache(
	async (token: string): Promise<SharedPlace | undefined> => {
		const supabase = await createClient();
		const { data, error } = await supabase.rpc('get_shared_place', {
			token
		});

		if (error) {
			if (error.code === INVALID_TEXT_REPRESENTATION) {
				return undefined;
			}
			throw new Error(
				`No se ha podido cargar el sitio compartido: ${error.message}`
			);
		}

		const row = (data as SharedPlaceRow[] | null)?.[0];
		if (!row) {
			return undefined;
		}

		return {
			name: row.name,
			category: row.category,
			description: row.description ?? undefined,
			city: row.city ?? undefined,
			country: row.country ?? undefined,
			location: row.location ?? undefined,
			phone: row.phone ?? undefined,
			phoneSecondary: row.phone_secondary ?? undefined,
			url: row.url ?? undefined
		};
	}
);

interface SharedImageRow {
	id: string;
	storage_path: string;
}

// Empty unless the token matches, which is what makes it safe for the two
// callers below to act on these paths with the secret key.
async function getSharedImageRows(token: string): Promise<SharedImageRow[]> {
	const supabase = await createClient();
	const { data, error } = await supabase.rpc('get_shared_place_images', {
		token
	});

	if (error) {
		if (error.code === INVALID_TEXT_REPRESENTATION) {
			return [];
		}
		throw new Error(`No se han podido cargar las fotos: ${error.message}`);
	}

	return (data ?? []) as SharedImageRow[];
}

export async function getSharedPlaceImages(
	token: string
): Promise<PlaceImage[]> {
	const rows = await getSharedImageRows(token);

	// Signed with the secret key rather than the visitor's own client: the
	// bucket grants `anon` nothing, and opening it to `anon` would also open it
	// to being listed. Safe here because `rows` came back empty unless the
	// token matched — the check has already happened.
	const urls = await signImagePaths(
		createAdminClient(),
		rows.map(row => row.storage_path)
	);

	return rows.flatMap(row => {
		const url = urls.get(row.storage_path);
		return url ? [{ id: row.id, path: row.storage_path, url }] : [];
	});
}

// Copies the photos of a shared place under the caller's own folder, so the
// saved place keeps them even if the original is edited, revoked or deleted.
//
// Needs the secret key because no session can read one user's folder and write
// to another's. `userId` must come from the authenticated session: it decides
// whose folder gets written to.
//
// A photo that fails to copy is left out instead of failing the whole save:
// the place is worth having without it, and `missing` lets the caller say so.
export async function copySharedPlaceImages(
	token: string,
	userId: string,
	placeId: string
): Promise<{ paths: string[]; missing: boolean }> {
	const rows = await getSharedImageRows(token);
	if (rows.length === 0) {
		return { paths: [], missing: false };
	}

	const bucket = createAdminClient().storage.from(IMAGE_BUCKET);
	const copies = await Promise.all(
		rows.map(async ({ storage_path: source }) => {
			const extension = source.split('.').pop();
			const target = `${userId}/${placeId}/${crypto.randomUUID()}.${extension}`;
			const { error } = await bucket.copy(source, target);

			if (error) {
				console.error('[shared-places] photo copy failed:', error);
				return null;
			}
			return target;
		})
	);
	const paths = copies.filter(path => path !== null);

	return { paths, missing: paths.length < rows.length };
}
