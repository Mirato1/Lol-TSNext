'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
	content: React.ReactNode;
	children: React.ReactNode;
	className?: string;
}

interface Anchor {
	x: number;
	top: number;
	bottom: number;
}

const HALF_WIDTH = 150;

/**
 * Tooltip flotante. Se dibuja en un portal con posicion fija para que no lo recorten
 * las tarjetas ni las tablas con scroll. Aparece al pasar el mouse o al enfocar.
 */
export function Tooltip({ content, children, className = '' }: TooltipProps) {
	const ref = useRef<HTMLSpanElement>(null);
	const [anchor, setAnchor] = useState<Anchor | null>(null);

	const show = () => {
		const rect = ref.current?.getBoundingClientRect();
		if (!rect) return;
		const x = Math.min(Math.max(rect.left + rect.width / 2, HALF_WIDTH + 8), window.innerWidth - HALF_WIDTH - 8);
		setAnchor({ x, top: rect.top, bottom: rect.bottom });
	};
	const hide = () => setAnchor(null);
	// Si no hay lugar arriba, se abre hacia abajo.
	const below = anchor !== null && anchor.top < 190;

	return (
		<span ref={ref} className={`inline-flex ${className}`} onPointerEnter={show} onPointerLeave={hide} onFocus={show} onBlur={hide}>
			{children}
			{anchor &&
				createPortal(
					<div
						role='tooltip'
						style={{
							left: anchor.x,
							top: below ? anchor.bottom + 8 : anchor.top - 8,
							transform: `translate(-50%, ${below ? '0' : '-100%'})`,
						}}
						className='pointer-events-none fixed z-50 w-max max-w-[300px] rounded-md border border-line-strong bg-[#120e11] px-3 py-2 text-xs leading-snug shadow-[0_12px_40px_-8px_rgb(0_0_0/0.9)]'
					>
						{content}
					</div>,
					document.body,
				)}
		</span>
	);
}
