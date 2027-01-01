import { HOME_COUNTRY, type CountryCode } from '@/lib/country';
import { ANY_AREA } from '@/lib/place-area';
import { firstParam } from '@/lib/utils';

export const QUERY_PARAM = 'q';
export const STATUS_PARAM = 'status';
export const CATEGORY_PARAM = 'category';
export const AREA_PARAM = 'area';
export const FAVORITE_PARAM = 'fav';
export const SORT_PARAM = 'sort';

export const FILTER_PARAMS = [
	QUERY_PARAM,
	STATUS_PARAM,
	CATEGORY_PARAM,
	AREA_PARAM,
	FAVORITE_PARAM,
	SORT_PARAM
] as const;

type SearchParams = Record<string, string | string[] | undefined>;

export function toListHref(params: SearchParams): string {
	const search = new URLSearchParams();

	for (const key of FILTER_PARAMS) {
		const value = firstParam(params[key]);
		if (value) {
			search.set(key, value);
		}
	}

	const query = search.toString();
	return query ? `/?${query}` : '/';
}

// A place's page, whose way back leads to a listing where that place shows. The
// listing opens on the home country, which hides anything from elsewhere.
export function toPlaceHref(id: string, country?: CountryCode): string {
	return country === HOME_COUNTRY
		? `/places/${id}`
		: `/places/${id}?${AREA_PARAM}=${country ?? ANY_AREA}`;
}
