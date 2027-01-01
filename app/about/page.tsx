import { HeartIcon, Share2Icon } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { VolvereMark } from '@/components/icons/volvere';
import {
	PlaceCardContent,
	placeCardClassName
} from '@/components/places/place-card';
import { PlaceCategoryBadge } from '@/components/places/place-category-badge';
import { WouldReturnBadge } from '@/components/places/would-return-badge';
import { buttonVariants } from '@/components/ui/button';
import { PLACE_CATEGORY_VALUES } from '@/lib/place-category';
import { getClaims } from '@/lib/supabase/server';
import { cn } from '@/lib/utils';
import type { Place } from '@/types/place';

export const metadata: Metadata = {
	title: 'Qué es Volveré',
	description:
		'Guarda los sitios en los que has estado y si volverías, para no depender de la memoria.'
};

// Drawn with the listing's own card rather than screenshots, so they follow
// the theme and can't fall behind the design.
const EXAMPLES: Pick<
	Place,
	'name' | 'description' | 'wouldReturn' | 'category'
>[] = [
	{
		name: 'La tortilla de la esquina',
		description: 'Pídela poco hecha. Los domingos, mejor reservar.',
		wouldReturn: 'yes',
		category: 'food'
	},
	{
		name: 'Hotel junto a la estación',
		description: 'Muy céntrico, pero se oye el tren toda la noche.',
		wouldReturn: 'no',
		category: 'lodging'
	},
	{
		name: 'Ramen del mercado',
		description: 'Me lo recomendó Luna. Solo abren a mediodía.',
		wouldReturn: 'pending',
		category: 'food'
	}
];

interface FeatureProps {
	title: string;
	// What the feature looks like in the app, next to what it is for.
	sample: ReactNode;
	children: ReactNode;
}

function Feature({ title, sample, children }: FeatureProps) {
	return (
		<li className="border-border/70 grid grid-cols-1 gap-3 border-t py-6 sm:grid-cols-[15rem_1fr] sm:gap-8">
			<div
				aria-hidden="true"
				className="flex flex-wrap content-start items-center gap-1.5"
			>
				{sample}
			</div>
			<div className="flex flex-col gap-1">
				<h3 className="font-semibold tracking-tight">{title}</h3>
				<p className="text-muted-foreground max-w-prose text-sm text-pretty">
					{children}
				</p>
			</div>
		</li>
	);
}

// Public, like the share links: it is for whoever reaches the login or a
// shared place without knowing what this is.
export default async function AboutPage() {
	const signedIn = (await getClaims()) !== null;

	return (
		<div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-4 pt-6 pb-16 sm:gap-16 sm:px-8 sm:pt-8">
			{/* The layout's header only renders for a signed-in user. */}
			{!signedIn && (
				<div className="text-muted-foreground flex items-center gap-2">
					<VolvereMark className="size-5 shrink-0" />
					<span className="text-sm font-medium">Volveré</span>
				</div>
			)}

			<section className="grid grid-cols-1 items-center gap-10 sm:grid-cols-2">
				<div className="flex flex-col items-start gap-4">
					<h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
						¿Volverías?
					</h1>
					<p className="text-muted-foreground text-pretty">
						Quieres repetir en aquel sitio, pero no te acuerdas de
						cómo se llamaba, de qué pediste ni de si de verdad
						merecía la pena.
					</p>
					<p className="text-pretty">
						Volveré guarda los sitios en los que has estado y si
						volverías. Los buenos, para repetir. Los malos, para no
						caer otra vez.
					</p>
					<AccountAction signedIn={signedIn} />
				</div>

				<figure className="flex flex-col gap-3">
					<figcaption className="sr-only">
						Ejemplo de sitios guardados
					</figcaption>
					{EXAMPLES.map(place => (
						<div
							key={place.name}
							className={placeCardClassName(place.wouldReturn)}
						>
							<PlaceCardContent place={place} heading="p" />
						</div>
					))}
				</figure>
			</section>

			<section className="flex flex-col gap-5">
				<h2 className="text-2xl font-semibold tracking-tight">
					Qué puedes hacer
				</h2>
				<ul className="flex flex-col">
					<Feature
						title="Apuntar tu veredicto"
						sample={
							<>
								<WouldReturnBadge value="yes" />
								<WouldReturnBadge value="maybe" />
								<WouldReturnBadge value="no" />
							</>
						}
					>
						Di si volverías y añade lo que quieras recordar: notas,
						fotos, teléfono, web y ubicación.
					</Feature>
					<Feature
						title="Guardar los que te faltan por probar"
						sample={<WouldReturnBadge value="pending" />}
					>
						¿Has pasado por delante o te lo han recomendado?
						Guárdalo como pendiente y ponle veredicto cuando vayas.
					</Feature>
					<Feature
						title="Tener a mano tus favoritos"
						sample={
							<HeartIcon className="text-favorite size-5 fill-current" />
						}
					>
						Marca con un corazón los que más te gustan y
						encuéntralos con un toque.
					</Feature>
					<Feature
						title="Ir más allá de los restaurantes"
						sample={PLACE_CATEGORY_VALUES.filter(
							value => value !== 'other'
						).map(value => (
							<PlaceCategoryBadge key={value} value={value} />
						))}
					>
						También sirve para el hotel, el parking o aquella
						tienda. Luego filtras por categoría o ciudad, o buscas
						por nombre.
					</Feature>
					<Feature
						title="Pasar un sitio a alguien"
						sample={<Share2Icon className="text-primary size-5" />}
					>
						Manda un enlace y lo verá aunque no tenga cuenta. Si ya
						usa Volveré, puede guardarlo en su lista.
					</Feature>
				</ul>
			</section>

			<section className="border-border/70 bg-card ring-black/3 dark:ring-white/5 flex flex-col gap-2 rounded-2xl border p-6 shadow-sm ring-1">
				<h2 className="text-lg font-semibold tracking-tight">
					Tu lista solo la ves tú
				</h2>
				<p className="text-muted-foreground max-w-prose text-sm text-pretty">
					Un sitio solo se ve fuera si compartes su enlace, y puedes
					desactivarlo cuando quieras. Tu veredicto no se enseña
					nunca, y tus notas, solo si tú lo eliges.
				</p>
			</section>

			<footer className="text-muted-foreground text-center text-sm">
				Hecho por Santiago ·{' '}
				<a
					href="https://github.com/SantiagoMC52"
					target="_blank"
					rel="noreferrer"
					className="text-primary underline-offset-4 hover:underline"
				>
					GitHub
				</a>
			</footer>
		</div>
	);
}

// Sign-ups are closed in Supabase, which the app can't see from here, so the
// line under the button is fixed copy: it tells a stranger before they go
// through Google only to be turned away. Drop it if sign-ups open again.
function AccountAction({ signedIn }: { signedIn: boolean }) {
	return (
		<div className="flex flex-col items-start gap-2">
			<Link
				href={signedIn ? '/' : '/login'}
				className={cn(buttonVariants({ size: 'lg' }), 'px-4')}
			>
				{signedIn ? 'Ir a mi lista' : 'Entrar en mi cuenta'}
			</Link>
			{!signedIn && (
				<p className="text-muted-foreground text-xs">
					Ahora mismo Volveré no admite cuentas nuevas.
				</p>
			)}
		</div>
	);
}
