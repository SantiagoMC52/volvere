import { ExternalLinkIcon } from 'lucide-react';
import Link from 'next/link';

import { WouldReturnBadge } from '@/components/places/would-return-badge';
import { formatShortArea } from '@/lib/place-area';
import type { Place } from '@/types/place';

// More than these would push the form away for no extra information.
const MAX_SHOWN = 2;

// The live region is always there, only its content comes and goes: one that
// appears together with its text goes unread.
export function DuplicateWarning({ duplicates }: { duplicates: Place[] }) {
	const hidden = duplicates.length - MAX_SHOWN;

	return (
		<div aria-live="polite">
			{duplicates.length > 0 && (
				<div className="border-status-maybe/35 bg-status-maybe/10 mt-1 flex flex-col gap-1 rounded-lg border px-2.5 py-2 text-sm">
					<p className="font-medium">
						Parece que ya lo tienes guardado
					</p>
					<ul className="flex flex-col">
						{duplicates.slice(0, MAX_SHOWN).map(place => {
							const area = formatShortArea(place);

							return (
								<li key={place.id}>
									{/* In a new tab, so that looking doesn't
									    cost what is already typed. */}
									<Link
										href={`/places/${place.id}`}
										target="_blank"
										className="focus-visible:ring-ring/50 flex items-center gap-2 rounded-md py-1 outline-none hover:underline focus-visible:ring-3"
									>
										<span className="min-w-0 flex-1 wrap-anywhere">
											{place.name}
											{area && (
												<span className="text-muted-foreground">
													{' '}
													· {area}
												</span>
											)}
										</span>
										<WouldReturnBadge
											value={place.wouldReturn}
										/>
										<ExternalLinkIcon
											className="text-muted-foreground size-3.5 shrink-0"
											aria-hidden="true"
										/>
										<span className="sr-only">
											(se abre en una pestaña nueva)
										</span>
									</Link>
								</li>
							);
						})}
					</ul>
					{hidden > 0 && (
						<p className="text-muted-foreground text-xs">
							Y {hidden} más con el mismo nombre.
						</p>
					)}
				</div>
			)}
		</div>
	);
}
