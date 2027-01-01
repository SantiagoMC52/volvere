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

// The two options of the filter that are neither a country nor a city.
export const ANY_AREA = 'all';
const NO_COUNTRY = 'none';

// One row of the listing's filter: a country, or a city under it.
export interface AreaOption {
	// Also what travels in the URL.
	value: string;
	// What the row says, right below its country.
	name: string;
	// What the closed filter says. Away from its country a city needs it back,
	// or the two Córdobas would look the same.
	label: string;
	isCity: boolean;
	// What the filter's own search looks through. A country answers to its
	// cities too, so that a city found is never left without its heading.
	keywords: string;
}

// "ES:cordoba". A country on its own is just its code, which can't be mistaken
// for one of these.
function cityValue(city: string, country?: CountryCode): string {
	return `${country ?? ''}:${cityKey(city)}`;
}

// The countries in use, each followed by its cities: the home country first,
// then the rest alphabetically, and whatever has no country at the end.
export function toAreaOptions(places: Area[]): AreaOption[] {
	const groups = new Map<CountryCode | undefined, Map<string, string>>();

	for (const { city, country } of places) {
		const cities = groups.get(country) ?? new Map<string, string>();
		groups.set(country, cities);

		if (city) {
			const value = cityValue(city, country);
			cities.set(value, cities.get(value) ?? city);
		}
	}

	const rank = (country?: CountryCode) =>
		country === HOME_COUNTRY ? 0 : country ? 1 : 2;
	const nameOf = (country?: CountryCode) =>
		country ? countryLabel[country] : 'Sin país';

	const byCountry = [...groups].sort(
		([a], [b]) =>
			rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b), 'es')
	);

	return [
		{
			value: ANY_AREA,
			name: 'Todos los lugares',
			label: 'Todos los lugares',
			isCity: false,
			keywords: 'Todos los lugares'
		},
		...byCountry.flatMap(([country, cities]) => {
			const name = nameOf(country);

			return [
				{
					value: country ?? NO_COUNTRY,
					name,
					label: name,
					isCity: false,
					keywords: [name, ...cities.values()].join(' ')
				},
				...[...cities]
					.sort(([, a], [, b]) => a.localeCompare(b, 'es'))
					.map(([value, city]) => ({
						value,
						name: city,
						label: formatShortArea({ city, country }),
						isCity: true,
						keywords: `${city} ${name}`
					}))
			];
		})
	];
}

export function matchesArea({ city, country }: Area, value: string): boolean {
	return (
		value === ANY_AREA ||
		value === (country ?? NO_COUNTRY) ||
		(city !== undefined && value === cityValue(city, country))
	);
}
