'use client';

import { useTransition } from 'react';

import { setWouldReturn } from '@/app/places/actions';
import { showFlash } from '@/components/flash-toast';
import { STATUS_ACCENT } from '@/components/places/place-card';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { wouldReturnLabel } from '@/lib/would-return';
import type { WouldReturn } from '@/types/place';

// From best to worst, unlike the form's select: here the three sit side by
// side and read as a scale.
const VERDICTS = ['yes', 'maybe', 'no'] as const satisfies WouldReturn[];

async function save(placeId: string, value: WouldReturn): Promise<boolean> {
	try {
		const result = await setWouldReturn(placeId, value);
		if (result.ok) {
			return true;
		}
	} catch (err) {
		// The request itself failed, e.g. no signal.
		console.error('[verdict] no se ha podido guardar:', err);
	}

	showFlash('verdict-error');
	return false;
}

// Closes a pending place in one tap, without going through the whole form.
// Saving takes this off the page, since the place is no longer pending, so the
// way back has to travel in the toast.
export function PendingVerdict({ placeId }: { placeId: string }) {
	const [saving, startTransition] = useTransition();

	const handleClick = (value: WouldReturn) => {
		startTransition(async () => {
			if (await save(placeId, value)) {
				showFlash('verdict-saved', {
					label: 'Deshacer',
					onClick: () => void save(placeId, 'pending')
				});
			}
		});
	};

	return (
		<section
			aria-labelledby="pending-verdict"
			className="border-status-pending/50 bg-status-pending/5 flex flex-col gap-3 rounded-2xl border border-dashed p-4"
		>
			<h2 id="pending-verdict" className="text-sm font-medium">
				¿Ya has ido? ¿Volverías?
			</h2>
			<div className="flex flex-wrap gap-1.5 sm:gap-2">
				{VERDICTS.map(value => (
					<Button
						key={value}
						variant="outline"
						disabled={saving}
						onClick={() => handleClick(value)}
						className="h-10 flex-1 px-1.5 sm:h-9 sm:flex-none sm:px-4"
					>
						<span
							aria-hidden="true"
							className={cn(
								'size-2 shrink-0 rounded-full',
								STATUS_ACCENT[value]
							)}
						/>
						{wouldReturnLabel[value]}
					</Button>
				))}
			</div>
		</section>
	);
}
