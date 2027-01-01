'use client';

import { Autocomplete } from '@base-ui/react/autocomplete';
import { Combobox } from '@base-ui/react/combobox';
import { ChevronDownIcon } from 'lucide-react';
import { useRef } from 'react';

import {
	ComboboxContent,
	ComboboxItem,
	comboboxItemClassName
} from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { COUNTRY_CODES, countryLabel, type CountryCode } from '@/lib/country';
import { matchKnownCity, type KnownCity } from '@/lib/place-area';
import { CITY_MAX } from '@/lib/place-limits';
import { normalize } from '@/lib/utils';

const countryName = (code: CountryCode) => countryLabel[code];

interface PlaceAreaFieldsProps {
	city: string;
	onCityChange: (city: string) => void;
	country: CountryCode | null;
	onCountryChange: (country: CountryCode | null) => void;
	knownCities: KnownCity[];
	// The city the place being edited was saved with — see matchKnownCity.
	savedCity?: string;
}

export function PlaceAreaFields({
	city,
	onCityChange,
	country,
	onCountryChange,
	knownCities,
	savedCity
}: PlaceAreaFieldsProps) {
	// Only a city typed just now gets matched; passing through the field
	// changes nothing.
	const cityTyped = useRef(false);
	// A country picked by hand stands, whatever city is typed next to it. The
	// one a place opens with doesn't: it belonged to the previous city, or is
	// just the default.
	const countryPicked = useRef(false);

	function completeCity() {
		if (!cityTyped.current) {
			return;
		}
		cityTyped.current = false;

		const match = matchKnownCity(city, knownCities, savedCity);
		if (!match) {
			return;
		}

		onCityChange(match.city);
		if (match.country && !countryPicked.current) {
			onCountryChange(match.country);
		}
	}

	return (
		<div className="grid grid-cols-2 gap-3">
			<div className="flex min-w-0 flex-col gap-1.5">
				<Label htmlFor="city">Ciudad</Label>
				<Autocomplete.Root
					items={knownCities}
					itemToStringValue={known => known.city}
					filter={(known: KnownCity, query) =>
						normalize(known.city).includes(normalize(query.trim()))
					}
					value={city}
					onValueChange={value => {
						cityTyped.current = true;
						onCityChange(value);
					}}
				>
					<Autocomplete.Input
						id="city"
						maxLength={CITY_MAX}
						onBlur={completeCity}
						// Enter submits the form without leaving the field.
						onKeyDown={event => {
							if (event.key === 'Enter') {
								completeCity();
							}
						}}
						render={<Input />}
					/>
					<ComboboxContent>
						<Autocomplete.List>
							{(known: KnownCity) => (
								<Autocomplete.Item
									key={`${known.city}-${known.country}`}
									value={known}
									className={comboboxItemClassName}
									// The city itself arrives through
									// onValueChange. Picking one is explicit, so
									// it replaces whatever country was there.
									onClick={() => {
										cityTyped.current = false;
										if (known.country) {
											countryPicked.current = false;
											onCountryChange(known.country);
										}
									}}
								>
									<span className="min-w-0 wrap-anywhere">
										{known.city}
										{known.country && (
											<span className="text-muted-foreground block text-xs">
												{countryLabel[known.country]}
											</span>
										)}
									</span>
								</Autocomplete.Item>
							)}
						</Autocomplete.List>
					</ComboboxContent>
				</Autocomplete.Root>
			</div>

			<div className="flex min-w-0 flex-col gap-1.5">
				<Label htmlFor="country">País</Label>
				<Combobox.Root
					items={COUNTRY_CODES}
					itemToStringLabel={countryName}
					filter={(code: CountryCode, query) =>
						normalize(countryLabel[code]).includes(
							normalize(query.trim())
						)
					}
					autoHighlight
					value={country}
					onValueChange={value => {
						countryPicked.current = value !== null;
						onCountryChange(value);
					}}
				>
					<Combobox.InputGroup className="relative">
						<Combobox.Input
							id="country"
							// Validated here and not on the root, which would
							// hang the browser's message off a hidden input,
							// far from the field. `required` alone would take
							// any text, even one that matches no country.
							required
							ref={input => {
								input?.setCustomValidity(
									country ? '' : 'Elige un país de la lista.'
								);
							}}
							placeholder="Elige un país"
							// It usually opens filled in, so typing should
							// replace what is there instead of adding to it.
							onFocus={event => event.currentTarget.select()}
							render={<Input className="pr-8" />}
						/>
						<Combobox.Trigger
							aria-label="Ver los países"
							className="text-muted-foreground absolute top-1/2 right-1 flex size-6 -translate-y-1/2 items-center justify-center rounded-md"
						>
							<ChevronDownIcon className="size-4" />
						</Combobox.Trigger>
					</Combobox.InputGroup>
					<ComboboxContent>
						<Combobox.Empty className="text-muted-foreground text-sm not-empty:px-2.5 not-empty:py-2">
							Ningún país coincide.
						</Combobox.Empty>
						<Combobox.List>
							{(code: CountryCode) => (
								<ComboboxItem key={code} value={code}>
									{countryLabel[code]}
								</ComboboxItem>
							)}
						</Combobox.List>
					</ComboboxContent>
				</Combobox.Root>
			</div>
		</div>
	);
}
