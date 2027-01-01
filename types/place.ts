import type { CountryCode } from '@/lib/country';

// Mirrors public.would_return. 'pending' is a place not visited yet, so it has
// no verdict: the two are mutually exclusive, hence one field and not two.
export type WouldReturn = 'yes' | 'no' | 'maybe' | 'pending';

// Mirrors public.place_category. The list lives in lib/place-category.ts.
export type PlaceCategory =
	'food' | 'lodging' | 'parking' | 'leisure' | 'shopping' | 'other';

export interface PlaceImage {
	id: string;
	// Object key inside the place-images bucket. Kept next to the URL because
	// the URL is a short-lived signature and can't identify the object once it
	// expires.
	path: string;
	// Absent when Storage couldn't sign it. The photo still exists as far as
	// anyone knows, so it is shown as unavailable and never treated as gone.
	url?: string;
}

export interface Place {
	id: string;
	name: string;
	description: string;
	// Free text and a closed list. Either can be set without the other.
	city?: string;
	country?: CountryCode;
	location?: string;
	phone?: string;
	phoneSecondary?: string;
	url?: string;
	wouldReturn: WouldReturn;
	category: PlaceCategory;
	createdAt: string;
	// On top of the status, not instead of it: any place can be a favourite.
	favorite: boolean;
	// Present only while the place has a public link. It is the credential for
	// that link, so it never leaves the owner's own pages.
	shareToken?: string;
	// Whether that link shows the notes. Only fetched alongside `shareToken`,
	// so it is optional for the same reason.
	shareDescription?: boolean;
}

// What a visitor opening a share link gets to see. Deliberately not a subset
// of `Place` built with Pick: the fields it leaves out are a privacy decision
// enforced by public.get_shared_place, and tying the two together would let a
// change to `Place` silently widen it.
export interface SharedPlace {
	name: string;
	category: PlaceCategory;
	// Only when the owner chose to share the notes — see share_description.
	description?: string;
	city?: string;
	country?: CountryCode;
	location?: string;
	phone?: string;
	phoneSecondary?: string;
	url?: string;
}
