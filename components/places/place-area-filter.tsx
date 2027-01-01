'use client';

import { Combobox } from '@base-ui/react/combobox';
import { ChevronDownIcon, MapPinIcon, SearchIcon } from 'lucide-react';

import { ComboboxContent, ComboboxItem } from '@/components/ui/combobox';
import { selectTriggerClassName } from '@/components/ui/select';
import type { AreaOption } from '@/lib/place-area';
import { cn, normalize } from '@/lib/utils';

// Fewer rows than this are quicker to read than to search.
const SEARCH_FROM = 10;

interface PlaceAreaFilterProps {
	options: AreaOption[];
	value: string;
	onChange: (value: string) => void;
}

export function PlaceAreaFilter({
	options,
	value,
	onChange
}: PlaceAreaFilterProps) {
	const searchable = options.length >= SEARCH_FROM;

	return (
		<Combobox.Root
			items={options}
			value={options.find(option => option.value === value) ?? null}
			onValueChange={option => option && onChange(option.value)}
			isItemEqualToValue={(a, b) => a.value === b.value}
			filter={(option: AreaOption, query) =>
				normalize(option.keywords).includes(normalize(query.trim()))
			}
		>
			<Combobox.Trigger
				data-size="sm"
				aria-label="Filtrar por lugar"
				className={cn(
					selectTriggerClassName,
					'min-h-9 max-w-52 sm:min-h-0'
				)}
			>
				<MapPinIcon
					className="text-muted-foreground size-3.5"
					aria-hidden="true"
				/>
				<span className="min-w-0 flex-1 truncate text-left">
					<Combobox.Value />
				</span>
				<ChevronDownIcon
					className="text-muted-foreground size-4"
					aria-hidden="true"
				/>
			</Combobox.Trigger>

			{/* Only the list scrolls, so the search stays in reach. On touch,
			    Base UI leaves the field unfocused and the keyboard closed. */}
			<ComboboxContent className="flex max-h-[min(22rem,var(--available-height))] min-w-60 flex-col overflow-hidden p-0">
				{/* Hidden rather than left out of a short list: it is what holds
				    the focus and lets the arrow keys move through the rows. */}
				<div
					className={cn(
						searchable
							? 'border-border/60 relative shrink-0 border-b'
							: 'sr-only'
					)}
				>
					<SearchIcon
						className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2"
						aria-hidden="true"
					/>
					<Combobox.Input
						aria-label="Buscar lugar"
						placeholder="Buscar lugar…"
						className="placeholder:text-muted-foreground h-10 w-full bg-transparent pr-2.5 pl-8 text-base outline-none md:text-sm"
					/>
				</div>
				<Combobox.Empty className="text-muted-foreground text-sm not-empty:px-2.5 not-empty:py-3">
					Ningún lugar coincide.
				</Combobox.Empty>
				<Combobox.List className="min-h-0 overflow-y-auto overscroll-contain not-empty:p-1">
					{(option: AreaOption) => (
						<ComboboxItem
							key={option.value}
							value={option}
							className={cn(
								'py-1.5',
								option.isCity ? 'pl-5' : 'font-medium'
							)}
						>
							<span className="truncate">{option.name}</span>
						</ComboboxItem>
					)}
				</Combobox.List>
			</ComboboxContent>
		</Combobox.Root>
	);
}
