import { cityKey, type Area } from '@/lib/place-area';
import { normalize } from '@/lib/utils';
import type { Place } from '@/types/place';

// Words people add or leave out without meaning another place: "La Tasca",
// "Tasca" and "Restaurante La Tasca" are the same one. A kind of place that
// tells two apart ("Hotel Central", "Parking Central") must not go in here.
const IGNORED_WORDS = new Set([
	'el',
	'la',
	'los',
	'las',
	'bar',
	'restaurante',
	'restaurant'
]);

function nameKey(name: string): string {
	// Dropped rather than split on, so that "Joe's" and "Joes" agree.
	const words = normalize(name)
		.replace(/['’`´]/g, '')
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean);
	const telling = words.filter(word => !IGNORED_WORDS.has(word));

	// A place can be called just "El Bar".
	return (telling.length > 0 ? telling : words).join(' ');
}

// Whether the two could be in the same spot, going by what is known so far.
function mayShareArea(typed: Area, saved: Area): boolean {
	const typedCity = cityKey(typed.city ?? '');

	// Without a city the country proves nothing: it is most likely still the
	// one the form opened with.
	if (!typedCity) {
		return true;
	}

	// By prefix, so the warning doesn't blink away and back, moving the form,
	// while the very same city is being typed. The country stays out of it for
	// the same reason: it only catches up once the city is complete.
	if (saved.city) {
		return cityKey(saved.city).startsWith(typedCity);
	}

	return !saved.country || typed.country === saved.country;
}

// The saved places that a new one seems to repeat. Only ever a hint: a chain
// can have two in the same city.
export function findDuplicates(
	typed: Area & { name: string },
	places: Place[]
): Place[] {
	const key = nameKey(typed.name);
	if (!key) {
		return [];
	}

	return places.filter(
		place => nameKey(place.name) === key && mayShareArea(typed, place)
	);
}
