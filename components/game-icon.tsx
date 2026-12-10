/* eslint-disable @next/next/no-img-element */

interface GameIconProps {
	src: string | null;
	alt: string;
	/** Clases de tamaño y radio, ej. "size-6 rounded-md". */
	className: string;
	eager?: boolean;
}

/**
 * Icono de Data Dragon. Ya vienen chicos y cacheados por su CDN, asi que se sirven directo
 * (sin pasar cientos de imagenes por el optimizador). Sin src dibuja el hueco vacio.
 */
export function GameIcon({ src, alt, className, eager = false }: GameIconProps) {
	if (!src) return <span aria-hidden className={`block shrink-0 bg-fg/[0.06] ${className}`} />;
	return (
		<img
			src={src}
			alt={alt}
			loading={eager ? 'eager' : 'lazy'}
			decoding='async'
			className={`block max-w-none shrink-0 bg-fg/[0.06] object-cover ${className}`}
		/>
	);
}
