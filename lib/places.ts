import type { CountryCode } from '@/lib/country';
import { toKnownCities, type KnownCity } from '@/lib/place-area';
import { createClient } from '@/lib/supabase/server';
import type { Place, PlaceCategory, WouldReturn } from '@/types/place';

export { wouldReturnLabel } from '@/lib/would-return';

// Shape of a row as it comes back from public.places, before mapping to the
// camelCase `Place` the UI works with.
interface PlaceRow {
	id: string;
	name: string;
	description: string | null;
	city: string | null;
	country: CountryCode | null;
	location: string | null;
	phone: string | null;
	phone_secondary: string | null;
	url: string | null;
	would_return: WouldReturn;
	category: PlaceCategory;
	created_at: string;
	is_favorite: boolean;
	// Absent from the listing query — see below.
	share_token?: string | null;
	share_description?: boolean;
}

const LIST_COLUMNS =
	'id, name, description, city, country, location, phone, phone_secondary, url, would_return, category, created_at, is_favorite';

// The token is the credential for a place's public link, and the listing hands
// its rows to a client component: selecting it there would ship every token
// the account has into the browser on every load, to render nothing. Only the
// detail page asks for it, and only that page has the button that uses it.
const PLACE_COLUMNS = `${LIST_COLUMNS}, share_token, share_description`;

function toPlace(row: PlaceRow): Place {
	return {
		id: row.id,
		name: row.name,
		description: row.description ?? '',
		city: row.city ?? undefined,
		country: row.country ?? undefined,
		location: row.location ?? undefined,
		phone: row.phone ?? undefined,
		phoneSecondary: row.phone_secondary ?? undefined,
		url: row.url ?? undefined,
		wouldReturn: row.would_return,
		category: row.category,
		createdAt: row.created_at,
		favorite: row.is_favorite,
		shareToken: row.share_token ?? undefined,
		shareDescription: row.share_description
	};
}

// RLS on public.places restricts every query to the signed-in user's own
// rows, so these already return the right data without filtering by user_id
// here.
export async function getPlaces(): Promise<Place[]> {
	const supabase = await createClient();
	const { data, error } = await supabase
		.from('places')
		.select(LIST_COLUMNS)
		.order('created_at', { ascending: false });

	if (error) {
		throw new Error(`No se han podido cargar los sitios: ${error.message}`);
	}

	// Photos are deliberately not fetched here: the cards show name and status
	// only, so pulling them in would cost a signing round trip per page load
	// for something nothing renders.
	return (data ?? []).map(toPlace);
}

export async function getPlaceById(id: string): Promise<Place | undefined> {
	const supabase = await createClient();
	const { data, error } = await supabase
		.from('places')
		.select(PLACE_COLUMNS)
		.eq('id', id)
		.maybeSingle();

	if (error) {
		// Postgres rejects a non-uuid id (e.g. a stray slug) before RLS even
		// runs — treat that the same as "not found" instead of a hard error.
		if (error.code === '22P02') {
			return undefined;
		}
		throw new Error(`No se ha podido cargar el sitio: ${error.message}`);
	}

	return data ? toPlace(data) : undefined;
}

// What the edit form suggests. The listing already has every place in hand and
// works this out from them; the detail page only has its own.
export async function getKnownCities(): Promise<KnownCity[]> {
	const supabase = await createClient();
	const { data, error } = await supabase
		.from('places')
		.select('city, country')
		.not('city', 'is', null)
		.order('created_at', { ascending: false });

	if (error) {
		// Only suggestions: not worth taking the whole page down for.
		console.error('[places] getKnownCities failed:', error);
		return [];
	}

	return toKnownCities(
		(data ?? []) as { city: string; country: CountryCode | null }[]
	);
}

// Whether a share link points at one of the caller's own places. RLS is what
// answers: somebody else's row never comes back, whatever its token.
export async function isOwnSharedPlace(token: string): Promise<boolean> {
	const supabase = await createClient();
	const { data, error } = await supabase
		.from('places')
		.select('id')
		.eq('share_token', token)
		.maybeSingle();

	if (error) {
		throw new Error(
			`No se ha podido comprobar de quién es el sitio: ${error.message}`
		);
	}

	return data !== null;
}

export interface PlaceInput {
	name: string;
	description: string | null;
	city: string | null;
	// The form always sends one; a copy of a shared place may not have it.
	country: CountryCode | null;
	location: string | null;
	phone: string | null;
	phoneSecondary: string | null;
	url: string | null;
	wouldReturn: WouldReturn;
	category: PlaceCategory;
}

function toRow(input: PlaceInput) {
	return {
		name: input.name,
		description: input.description,
		city: input.city,
		country: input.country,
		location: input.location,
		phone: input.phone,
		phone_secondary: input.phoneSecondary,
		url: input.url,
		would_return: input.wouldReturn,
		category: input.category
	};
}

// `userId` is a separate argument, not part of `PlaceInput`, because it must
// come from the authenticated session, never from form data. `id` is supplied
// instead of defaulted by the database because the photos are uploaded to
// {user_id}/{place_id}/… before this row exists — see app/places/actions.ts.
export async function insertPlace(
	userId: string,
	id: string,
	input: PlaceInput
): Promise<void> {
	const supabase = await createClient();
	const { error } = await supabase
		.from('places')
		.insert({ id, user_id: userId, ...toRow(input) });

	if (error) {
		throw new Error(`No se ha podido guardar el sitio: ${error.message}`);
	}
}

export async function updatePlace(
	id: string,
	input: PlaceInput
): Promise<void> {
	const supabase = await createClient();
	const { error } = await supabase
		.from('places')
		.update(toRow(input))
		.eq('id', id);

	if (error) {
		throw new Error(
			`No se ha podido actualizar el sitio: ${error.message}`
		);
	}
}

// Its own write, not a field of `PlaceInput`: the heart is toggled from the
// card, and saving the form shouldn't be able to overwrite it.
export async function setPlaceFavorite(
	id: string,
	favorite: boolean
): Promise<void> {
	const supabase = await createClient();
	const { error } = await supabase
		.from('places')
		.update({ is_favorite: favorite })
		.eq('id', id);

	if (error) {
		throw new Error(
			`No se ha podido cambiar el favorito: ${error.message}`
		);
	}
}

// Also its own write, for the same reason as the heart: it is set from the
// detail page, without the rest of the form.
export async function setPlaceWouldReturn(
	id: string,
	wouldReturn: WouldReturn
): Promise<void> {
	const supabase = await createClient();
	const { error } = await supabase
		.from('places')
		.update({ would_return: wouldReturn })
		.eq('id', id);

	if (error) {
		throw new Error(`No se ha podido cambiar el estado: ${error.message}`);
	}
}

// Writing a token publishes the place; writing null revokes every copy of the
// link that was ever handed out. `toRow` deliberately doesn't carry these
// columns, so editing a place leaves its link alone.
//
// Revoking also switches the notes back off. The next time this place is
// shared — maybe months from now — it should start out as private as a place
// shared for the first time, not however it was left.
export async function setPlaceShareToken(
	id: string,
	token: string | null
): Promise<void> {
	const supabase = await createClient();
	const { error } = await supabase
		.from('places')
		.update(
			token
				? { share_token: token }
				: { share_token: null, share_description: false }
		)
		.eq('id', id);

	if (error) {
		throw new Error(
			`No se ha podido cambiar el enlace del sitio: ${error.message}`
		);
	}
}

export async function setPlaceShareDescription(
	id: string,
	shared: boolean
): Promise<void> {
	const supabase = await createClient();
	const { error } = await supabase
		.from('places')
		.update({ share_description: shared })
		.eq('id', id);

	if (error) {
		throw new Error(
			`No se ha podido cambiar qué comparte el sitio: ${error.message}`
		);
	}
}

export async function deletePlace(id: string): Promise<void> {
	const supabase = await createClient();
	const { error } = await supabase.from('places').delete().eq('id', id);

	if (error) {
		throw new Error(`No se ha podido eliminar el sitio: ${error.message}`);
	}
}
