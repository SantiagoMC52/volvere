'use client';

import { CirclePlus, CircleX, PencilIcon } from 'lucide-react';
import {
	startTransition,
	useActionState,
	useCallback,
	useRef,
	useState,
	type ChangeEvent,
	type ReactNode,
	type RefObject,
	type SubmitEvent
} from 'react';
import { flushSync } from 'react-dom';

import {
	createPlace,
	updatePlace,
	type PlaceFormState
} from '@/app/places/actions';
import { showFlash } from '@/components/flash-toast';
import { DuplicateWarning } from '@/components/places/duplicate-warning';
import { PlaceAreaFields } from '@/components/places/place-area-fields';
import {
	PlaceImagesField,
	toPickedImages,
	type PickedImage
} from '@/components/places/place-images-field';
import { Button } from '@/components/ui/button';
import {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { HOME_COUNTRY, type CountryCode } from '@/lib/country';
import type { Area, KnownCity } from '@/lib/place-area';
import { findDuplicates } from '@/lib/place-duplicates';
import {
	DESCRIPTION_MAX,
	LOCATION_MAX,
	NAME_MAX,
	PHONE_MAX_DIGITS,
	PHONE_MIN_DIGITS,
	URL_MAX
} from '@/lib/place-limits';
import { digitsOnly } from '@/lib/phone';
import {
	PLACE_CATEGORY_VALUES,
	placeCategoryLabel
} from '@/lib/place-category';
import { removeUploadedImages, uploadPlaceImages } from '@/lib/upload-images';
import { WOULD_RETURN_VALUES, wouldReturnLabel } from '@/lib/would-return';
import type {
	Place,
	PlaceCategory,
	PlaceImage,
	WouldReturn
} from '@/types/place';

const initialState: PlaceFormState = null;

const SELECT_FIELDS = new Set(['wouldReturn', 'category']);

// A name rarely goes near 50 characters, so its counter stays out of the way
// until the limit is close enough to matter.
const NAME_COUNTER_FROM = NAME_MAX - 10;

// Keeps the phone field to digits, whether they were typed, pasted or dropped
// in. The input stays uncontrolled like the rest of the form, so the value is
// rewritten in place; the caret then goes back to however many digits preceded
// it, which is where the user was typing.
function keepDigitsOnly(event: ChangeEvent<HTMLInputElement>) {
	const input = event.currentTarget;
	const { value } = input;
	const digits = digitsOnly(value);

	if (digits === value) {
		return;
	}

	const caret = digitsOnly(
		value.slice(0, input.selectionStart ?? value.length)
	).length;

	input.value = digits;
	input.setSelectionRange(caret, caret);
}

interface PhoneFieldProps {
	name: string;
	label: string;
	defaultValue?: string;
	action?: ReactNode;
	inputRef?: RefObject<HTMLInputElement | null>;
}

// Both phones render through this, so the rules below only have to be got
// right once.
function PhoneField({
	name,
	label,
	defaultValue,
	action,
	inputRef
}: PhoneFieldProps) {
	return (
		<div className="flex flex-col gap-1.5">
			<Label htmlFor={name}>{label}</Label>
			<div className="flex items-center gap-2">
				<Input
					ref={inputRef}
					id={name}
					name={name}
					type="tel"
					inputMode="numeric"
					// Backstop for the rare case the change handler never runs
					// (autofill on submit, no JS).
					pattern="[0-9]*"
					// `minLength` only bites once something has been typed, so
					// an empty field stays valid — the phone is optional.
					minLength={PHONE_MIN_DIGITS}
					maxLength={PHONE_MAX_DIGITS}
					onChange={keepDigitsOnly}
					// A number saved before this rule could still carry
					// separators; drop them so an edit doesn't start out
					// invalid.
					defaultValue={defaultValue && digitsOnly(defaultValue)}
				/>
				{/* Held open whether or not there is a button in it — `size-8`
				    matches the icon buttons — so the two phone rows line up.
				    Without it the row that has no button stretches its input
				    wider than the one above. */}
				<div className="size-8 shrink-0">{action}</div>
			</div>
		</div>
	);
}

// The form's values as one comparable string. Trimmed, like the Server Action
// trims. The selects are left out and compared from state instead: Base UI
// writes their value into a hidden input after this has already run, so
// reading them here would always be one selection behind.
//
// Empty fields are dropped rather than compared as '': the second phone comes
// and goes from the DOM, and FormData only reports what is in it, so an empty
// field has to read the same as an absent one.
function serializeFields(form: HTMLFormElement) {
	return JSON.stringify(
		[...new FormData(form)]
			.map(([name, value]) => [name, String(value).trim()])
			.filter(([name, value]) => !SELECT_FIELDS.has(name) && value !== '')
	);
}

interface PlaceFormDialogProps {
	// Place to edit; omit to render the "add" flow instead.
	place?: Place;
	// Photos already stored for `place`. Only meaningful when editing.
	images?: PlaceImage[];
	// Cities already in use, offered as suggestions.
	knownCities?: KnownCity[];
	// What a new place is checked against, to warn that it may be saved already.
	existingPlaces?: Place[];
	// Takes over announcing a new place, for a caller that may not be showing
	// it. Without it the dialog shows its own toast.
	onCreated?: (area: Area) => void;
}

export function PlaceFormDialog({
	place,
	images = [],
	knownCities = [],
	existingPlaces = [],
	onCreated
}: PlaceFormDialogProps) {
	const [open, setOpen] = useState(false);
	// Keys written by the submit in flight, to clean up if the action fails.
	const uploadedRef = useRef<string[]>([]);

	// Controlled because a known city brings its country along. Their inputs
	// carry no `name`, so they are compared on their own and added on submit.
	//
	// Only a new place starts in the home country. An older one without any
	// shows it empty, since guessing would save something nobody said.
	const initialCity = place?.city ?? '';
	const initialCountry = place ? (place.country ?? null) : HOME_COUNTRY;
	const [city, setCity] = useState(initialCity);
	const [country, setCountry] = useState<CountryCode | null>(initialCountry);

	// Toasts as soon as the save answers, not in an effect on `state`: adding
	// the very first place swaps the empty state for the list, which unmounts
	// this dialog before any effect of its own would run.
	const action = async (prevState: PlaceFormState, formData: FormData) => {
		const result = place
			? await updatePlace(place.id, prevState, formData)
			: await createPlace(prevState, formData);

		if (result?.ok) {
			if (place) {
				showFlash('place-updated');
			} else if (onCreated) {
				onCreated({ city, country: country ?? undefined });
			} else {
				showFlash('place-created');
			}
		} else {
			showFlash(place ? 'place-update-error' : 'place-create-error');
			// The photos reached Storage but no row points at them. The picked
			// files are still in state, so retrying uploads them again.
			void removeUploadedImages(uploadedRef.current);
		}
		uploadedRef.current = [];

		return result;
	};
	const [state, formAction, pending] = useActionState(action, initialState);

	// The text fields are uncontrolled and reset via the <form> `key` below,
	// but the photo list is state, so it needs resetting on the same
	// open/close edge. Same for the description counter: the `key` remounts
	// the form, not this component, so its state would otherwise still be
	// showing the length of whatever was typed last time.
	const [picked, setPicked] = useState<PickedImage[]>(() =>
		toPickedImages(images)
	);
	// A copy for the counter and the duplicate check; the input itself stays
	// uncontrolled.
	const [typedName, setTypedName] = useState(() => place?.name ?? '');
	const [descriptionLength, setDescriptionLength] = useState(
		() => place?.description.length ?? 0
	);

	const [showSecondPhone, setShowSecondPhone] = useState(() =>
		Boolean(place?.phoneSecondary)
	);
	const secondPhoneRef = useRef<HTMLInputElement | null>(null);

	// Editing something and changing nothing is not a save, so the button stays
	// dead until the form differs from the values it opened with — compared as
	// a snapshot rather than by controlling every field, which the `key` on the
	// <form> below deliberately rules out.
	const [fieldsDirty, setFieldsDirty] = useState(false);
	const initialValues = useRef<string | null>(null);
	const formRef = useRef<HTMLFormElement | null>(null);

	// Taken from the mounted form rather than from `place`, so it starts from
	// the values as rendered: the phone field strips the separators out of an
	// older number, and that is not an edit the user made.
	//
	// `useCallback` is load-bearing here. React reinvokes a ref callback
	// whenever its identity changes, so an inline arrow would retake the
	// snapshot on the very re-render that marking the form dirty causes, and
	// the button would never go back to disabled.
	const captureInitialValues = useCallback((form: HTMLFormElement | null) => {
		formRef.current = form;
		initialValues.current = form && serializeFields(form);
	}, []);

	// What the form's `onInput` does, on demand. Taking the second phone away
	// changes what gets submitted without anything being typed, so that
	// listener never fires and the save button would stay dead on a real edit.
	function syncFieldsDirty() {
		const form = formRef.current;
		setFieldsDirty(
			!!form && serializeFields(form) !== initialValues.current
		);
	}

	function addSecondPhone() {
		// Flushed rather than left to the next render: the focus below has to
		// land on a field that already exists.
		flushSync(() => setShowSecondPhone(true));
		secondPhoneRef.current?.focus();
	}

	function removeSecondPhone() {
		// Emptied before it goes: the input is about to leave the DOM, and
		// clearing it is what makes the removal register below as an edit
		// rather than as a field quietly vanishing.
		if (secondPhoneRef.current) {
			secondPhoneRef.current.value = '';
		}
		setShowSecondPhone(false);
		syncFieldsDirty();
	}

	// The fields that have to be controlled anyway. Base UI writes a select's
	// value into a hidden input from React, which fires no `input` event for
	// the form-level listener below to catch, so their values are held here
	// and compared on their own.
	const [wouldReturn, setWouldReturn] = useState<WouldReturn | null>(
		() => place?.wouldReturn ?? null
	);
	const [category, setCategory] = useState<PlaceCategory | null>(
		() => place?.category ?? null
	);

	const [lastOpen, setLastOpen] = useState(open);
	if (open !== lastOpen) {
		setLastOpen(open);
		if (open) {
			setPicked(toPickedImages(images));
			setTypedName(place?.name ?? '');
			setDescriptionLength(place?.description.length ?? 0);
			setFieldsDirty(false);
			setShowSecondPhone(Boolean(place?.phoneSecondary));
			setWouldReturn(place?.wouldReturn ?? null);
			setCategory(place?.category ?? null);
			setCity(initialCity);
			setCountry(initialCountry);
		}
	}

	// Uploading happens before the action is dispatched, so `pending` doesn't
	// cover it and the button has to watch both. Compressing a photo comes
	// even earlier — it starts when the file is picked — and it has to block
	// the save too: those photos are not in `picked` until it finishes.
	const [processingImages, setProcessingImages] = useState(false);
	const [uploading, setUploading] = useState(false);

	// Close the dialog once the action succeeds. Adjusting state during render
	// (vs. a useEffect) avoids an extra commit; the form below is keyed on
	// `open` so it remounts fresh from `place` every time it opens (see the
	// `key` on the <form>).
	const [handledState, setHandledState] = useState(state);
	if (state !== handledState) {
		setHandledState(state);
		// Leave it open on failure so the user can retry without retyping.
		if (state?.ok) {
			setOpen(false);
		}
	}

	// Wraps the action: the photos have to be in Storage first, since all the
	// Server Action receives is their object keys.
	//
	// Deliberately `onSubmit` and not `<form action>`: React asks the form to
	// reset the moment an action is dispatched through it, before that action
	// even runs, so any failed save wiped every field the user had typed.
	// Dispatching by hand keeps them; the form still starts clean on reopen,
	// because the `key` below remounts it.
	async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
		event.preventDefault();
		// Read before the first await: React clears `currentTarget` once the
		// handler returns.
		const formData = new FormData(event.currentTarget);
		formData.set('city', city);
		formData.set('country', country ?? '');

		// An edit reuses the place's id; a new place needs one now, because
		// the upload path contains it. Generated here rather than in state so
		// it can't differ between the server and client renders.
		const placeId = place?.id ?? crypto.randomUUID();
		const blobs = picked.flatMap(image =>
			image.kind === 'new' ? [image.blob] : []
		);

		let uploaded: string[] = [];
		if (blobs.length > 0) {
			setUploading(true);
			try {
				uploaded = await uploadPlaceImages(placeId, blobs);
			} catch (err) {
				console.error('[places] image upload failed:', err);
				showFlash('image-upload-error');
				return;
			} finally {
				setUploading(false);
			}
		}
		uploadedRef.current = uploaded;

		// Walk `picked`, not the two lists separately: it carries the order
		// shown on screen, which is the order the photos are saved in.
		let next = 0;
		for (const image of picked) {
			formData.append(
				'imagePaths',
				image.kind === 'stored' ? image.path : uploaded[next++]
			);
		}
		formData.set('id', placeId);

		// `formAction` has to run inside a transition for `pending` to flip to
		// true — nothing opened one here, since the submit is handled by hand.
		startTransition(() => {
			formAction(formData);
		});
	}

	const busy = processingImages || uploading || pending;

	// The photos never travel in the form — they are uploaded separately and
	// only their keys are appended on submit — so they compare on their own.
	const imagesDirty =
		picked.length !== images.length ||
		picked.some(
			(image, index) =>
				image.kind === 'new' || image.path !== images[index]?.path
		);

	// Not while saving: the list refreshes with the new place in it just before
	// the dialog closes, and the place would be a duplicate of itself.
	const duplicates =
		open && !place && !pending
			? findDuplicates(
					{ name: typedName, city, country: country ?? undefined },
					existingPlaces
				)
			: [];

	// Adding a place is always saveable; there is nothing to compare against.
	const dirty =
		!place ||
		fieldsDirty ||
		imagesDirty ||
		wouldReturn !== place.wouldReturn ||
		category !== place.category ||
		city.trim() !== initialCity ||
		country !== initialCountry;

	return (
		<Dialog open={open} onOpenChange={setOpen}>
			<DialogTrigger
				render={
					place ? (
						<Button variant="outline">
							<PencilIcon />
							Editar
						</Button>
					) : (
						<Button>+ Añadir sitio</Button>
					)
				}
			/>
			{/*
				`p-0` moves the padding onto the three bands below, so the
				scroll container is the fields band alone. Scrolling the popup
				itself instead would leave its bottom padding as scrollable
				area under a sticky footer, and the content shows through
				there.
			*/}
			<DialogContent className="flex flex-col overflow-hidden p-0 sm:max-w-md">
				{/*
					`key` forces a remount on every open/close so the
					uncontrolled inputs below always initialize from the
					current `place`. Without this, saving an edit revalidates
					the page and hands this dialog a new `place` while its
					inputs are still mounted with the old `defaultValue` —
					which Base UI's Input flags as an uncontrolled-field
					warning. It is also what empties the form after a save,
					now that the submit no longer goes through the `action`
					prop that used to reset it.
				*/}
				<form
					key={String(open)}
					ref={captureInitialValues}
					onInput={event =>
						setFieldsDirty(
							serializeFields(event.currentTarget) !==
								initialValues.current
						)
					}
					onSubmit={event => void handleSubmit(event)}
					className="flex min-h-0 flex-col"
				>
					<DialogHeader className="shrink-0 p-4 pb-0">
						<DialogTitle>
							{place ? 'Editar sitio' : 'Añadir sitio'}
						</DialogTitle>
						<DialogDescription>
							Guarda un restaurante o sitio para recordar si
							volver.
						</DialogDescription>
					</DialogHeader>

					{/* `min-h-0` is what lets this shrink below its content
					    height so the overflow actually scrolls — without it a
					    flex item floors at its intrinsic size. */}
					<div className="flex min-h-0 flex-col gap-4 overflow-y-auto overscroll-contain p-4">
						<div className="flex flex-col gap-1.5">
							<div className="flex items-baseline justify-between gap-2">
								<Label htmlFor="name">Nombre</Label>
								{/*
									Always in the DOM, only its content is
									conditional: a live region that appears at
									the same moment as its text goes unread.
								*/}
								<span
									aria-live="polite"
									className="text-muted-foreground text-xs"
								>
									{typedName.length >= NAME_COUNTER_FROM &&
										`${typedName.length}/${NAME_MAX}`}
								</span>
							</div>
							<Input
								id="name"
								name="name"
								maxLength={NAME_MAX}
								onChange={event =>
									setTypedName(event.currentTarget.value)
								}
								defaultValue={place?.name}
								required
							/>
							<DuplicateWarning duplicates={duplicates} />
						</div>

						<div className="flex flex-col gap-1.5">
							<Label htmlFor="category">Categoría</Label>
							<Select
								name="category"
								required
								items={placeCategoryLabel}
								value={category}
								onValueChange={setCategory}
							>
								<SelectTrigger id="category" className="w-full">
									<SelectValue placeholder="Elige una categoría" />
								</SelectTrigger>
								<SelectContent>
									{PLACE_CATEGORY_VALUES.map(value => (
										<SelectItem key={value} value={value}>
											{placeCategoryLabel[value]}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className="flex flex-col gap-1.5">
							{/* The only counter always on: this is the field long
								enough that running out of room is a surprise. */}
							<div className="flex items-baseline justify-between gap-2">
								<Label htmlFor="description">Descripción</Label>
								<span className="text-muted-foreground text-xs">
									{descriptionLength}/{DESCRIPTION_MAX}
								</span>
							</div>
							<Textarea
								id="description"
								name="description"
								rows={3}
								maxLength={DESCRIPTION_MAX}
								onChange={event =>
									setDescriptionLength(
										event.currentTarget.value.length
									)
								}
								defaultValue={place?.description}
							/>
						</div>

						<PlaceAreaFields
							city={city}
							onCityChange={setCity}
							country={country}
							onCountryChange={setCountry}
							knownCities={knownCities}
							savedCity={place?.city}
						/>

						<div className="flex flex-col gap-1.5">
							<Label htmlFor="location">Ubicación</Label>
							{/* Deliberately not type="url": an address typed by
						    hand is as valid here as a pasted link. */}
							<Input
								id="location"
								name="location"
								maxLength={LOCATION_MAX}
								placeholder="Dirección o enlace de Google Maps"
								defaultValue={place?.location}
							/>
						</div>

						<PhoneField
							name="phone"
							label="Teléfono"
							defaultValue={place?.phone}
							action={
								!showSecondPhone && (
									<Button
										type="button"
										variant="ghost"
										size="icon"
										className="text-muted-foreground"
										onClick={addSecondPhone}
										aria-label="Añadir otro teléfono"
									>
										<CirclePlus />
									</Button>
								)
							}
						/>

						{showSecondPhone && (
							<PhoneField
								name="phoneSecondary"
								label="Otro teléfono"
								defaultValue={place?.phoneSecondary}
								inputRef={secondPhoneRef}
								action={
									<Button
										type="button"
										variant="ghost"
										size="icon"
										className="text-muted-foreground"
										onClick={removeSecondPhone}
										aria-label="Quitar el segundo teléfono"
									>
										<CircleX />
									</Button>
								}
							/>
						)}

						<div className="flex flex-col gap-1.5">
							<Label htmlFor="url">URL</Label>
							<Input
								id="url"
								name="url"
								type="url"
								maxLength={URL_MAX}
								placeholder="https://…"
								defaultValue={place?.url}
							/>
						</div>

						<div className="flex flex-col gap-1.5">
							<Label htmlFor="wouldReturn">Estado</Label>
							<Select
								name="wouldReturn"
								required
								items={wouldReturnLabel}
								value={wouldReturn}
								onValueChange={setWouldReturn}
							>
								<SelectTrigger
									id="wouldReturn"
									className="w-full"
								>
									<SelectValue placeholder="Selecciona una opción" />
								</SelectTrigger>
								<SelectContent>
									{WOULD_RETURN_VALUES.map(value => (
										<SelectItem key={value} value={value}>
											{wouldReturnLabel[value]}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<PlaceImagesField
							images={picked}
							onChange={setPicked}
							processing={processingImages}
							onProcessingChange={setProcessingImages}
							disabled={busy}
						/>
					</div>

					<DialogFooter className="mx-0 mb-0 shrink-0">
						<DialogClose
							render={
								<Button variant="outline" type="button">
									Cancelar
								</Button>
							}
						/>
						<Button type="submit" disabled={busy || !dirty}>
							{processingImages
								? 'Procesando fotos…'
								: uploading
									? 'Subiendo fotos…'
									: pending
										? 'Guardando…'
										: place
											? 'Guardar cambios'
											: 'Guardar'}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
