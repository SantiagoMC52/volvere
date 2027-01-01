import { countryLabel, HOME_COUNTRY, type CountryCode } from '@/lib/country';
import { normalize } from '@/lib/utils';

// Everything about where a place is, its address aside: how a city is matched,
// how an area reads, and how the listing groups and filters by it.
//
// The country is required by the form, but not by the database: places saved
// before it existed have none, and neither may a copy of a shared one. So it
// stays optional in the types, and "no country" has to work everywhere here.

export interface Area {
	city?: string;
	country?: CountryCode;
}

export interface KnownCity {
	city: string;
	country?: CountryCode;
}

// What makes two spellings the same city: "sevilla" and "Sevilla" are one.
export function cityKey(city: string): string {
	return normalize(city.trim());
}

// The distinct cities among some places, alphabetically. Two that share a name
// stay apart if their countries differ. The spelling kept is the first one
// found, so callers pass the newest places first.
export function toKnownCities(
	places: { city?: string | null; country?: CountryCode | null }[]
): KnownCity[] {
	const byName = new Map<string, KnownCity[]>();

	for (const { city, country } of places) {
		if (!city) {
			continue;
		}

		const key = cityKey(city);
		const sameName = byName.get(key) ?? [];
		if (!sameName.some(known => known.country === (country ?? undefined))) {
			sameName.push({ city, country: country ?? undefined });
			byName.set(key, sameName);
		}
	}

	return [...byName.values()]
		.flatMap(sameName => {
			// Without a country it is only worth suggesting when that is all
			// there is: next to "Lisboa, Portugal", a bare "Lisboa" is noise.
			const complete = sameName.filter(known => known.country);
			return complete.length > 0 ? complete : sameName;
		})
		.sort((a, b) => a.city.localeCompare(b.city, 'es'));
}

// The known city somebody meant by what they typed, so "cordoba" is saved the
// way it was the first time, in the country it is in.
//
// `savedCity` is what the place being edited already has. Retyping that same
// city is how its spelling gets fixed, so it must not be changed back.
export function matchKnownCity(
	typed: string,
	knownCities: KnownCity[],
	savedCity?: string
): KnownCity | undefined {
	const key = cityKey(typed);
	if (!key || (savedCity && cityKey(savedCity) === key)) {
		return undefined;
	}

	const matches = knownCities.filter(known => cityKey(known.city) === key);

	// With several countries to choose from, only the spelling is certain.
	return matches.length > 1 ? { city: matches[0].city } : matches[0];
}

export function formatArea({ city, country }: Area): string {
	return [city, country && countryLabel[country]].filter(Boolean).join(', ');
}

// For a card, where "España" on nearly every one would be noise.
export function formatShortArea(area: Area): string {
	return area.city && area.country === HOME_COUNTRY
		? area.city
		: formatArea(area);
}

export interface AreaGroup {
	// Absent for the cities saved without a country.
	country?: CountryCode;
	cities: { value: string; city: string }[];
}

// How a city reads in the filter and in the URL: "ES:cordoba". A country on its
// own is just its code, which can't be mistaken for one of these.
function cityValue(city: string, country?: CountryCode): string {
	return `${country ?? ''}:${cityKey(city)}`;
}

// The countries and cities in use: the home country first, then the rest
// alphabetically, and whatever has no country at the end.
export function toAreaGroups(places: Area[]): AreaGroup[] {
	const groups = new Map<CountryCode | undefined, Map<string, string>>();

	for (const { city, country } of places) {
		if (!city && !country) {
			continue;
		}

		const cities = groups.get(country) ?? new Map<string, string>();
		groups.set(country, cities);

		if (city) {
			const value = cityValue(city, country);
			cities.set(value, cities.get(value) ?? city);
		}
	}

	const rank = (country?: CountryCode) =>
		country === HOME_COUNTRY ? 0 : country ? 1 : 2;
	const label = (country?: CountryCode) =>
		country ? countryLabel[country] : '';

	return [...groups]
		.sort(
			([a], [b]) =>
				rank(a) - rank(b) || label(a).localeCompare(label(b), 'es')
		)
		.map(([country, cities]) => ({
			country,
			cities: [...cities]
				.map(([value, city]) => ({ value, city }))
				.sort((a, b) => a.city.localeCompare(b.city, 'es'))
		}));
}

export function matchesArea(place: Area, value: string): boolean {
	return (
		place.country === value ||
		(place.city !== undefined &&
			cityValue(place.city, place.country) === value)
	);
}
