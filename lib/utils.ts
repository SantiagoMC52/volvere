import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
	return twMerge(clsx(inputs));
}

// Accent- and case-insensitive: "cordoba" should still find "Córdoba".
export function normalize(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase();
}

// Next.js gives repeated `searchParams` keys as an array; most of the time
// we only care about the first value.
export function firstParam(value: string | string[] | undefined) {
	return Array.isArray(value) ? value[0] : value;
}
