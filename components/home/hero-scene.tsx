'use client';

import { useEffect, useRef, useState } from 'react';

/*
 * Hero en WebGL. El splash de Aatrox se dibuja con un shader que:
 *  - lo revela "quemandose" con un borde incandescente al cargar,
 *  - le da profundidad falsa (lo brillante se mueve mas con el mouse),
 *  - deforma el aire con calor y hace latir las venas rojas,
 * y encima corre un sistema de brasas calculado entero en la GPU.
 * Con reduced motion se dibuja un solo cuadro estatico. Sin WebGL queda el fondo ambiental.
 */

const QUAD_VERTEX = /* glsl */ `
varying vec2 vUv;
void main() {
	vUv = uv;
	gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const QUAD_FRAGMENT = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uMouse;
uniform vec3 uBg;
uniform float uImgAspect;
uniform float uTime;
uniform float uReveal;
uniform float uZoom;
uniform float uShift;
uniform float uLift;
uniform float uSideEnd;
uniform float uFloor;
uniform float uPlain;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
	vec2 i = floor(p), f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
	float v = 0.0, a = 0.5;
	for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
	return v;
}

void main() {
	float aspect = uRes.x / uRes.y;
	float wide = smoothstep(0.9, 1.3, aspect);

	// Encaje tipo "cover", con algo de zoom para que el paralaje tenga margen.
	vec2 scale = aspect > uImgAspect ? vec2(1.0, uImgAspect / aspect) : vec2(aspect / uImgAspect, 1.0);
	vec2 uv = (vUv - 0.5) * scale / uZoom + 0.5;
	// En pantallas anchas el personaje se corre a la derecha; el titular va a la izquierda.
	// En modo "plain" (tarjetas) no hay titular al costado: el arte queda centrado.
	uv.x -= mix(mix(-0.1, uShift, wide), uShift, uPlain);
	uv.y += uLift;

	float lum = dot(texture2D(uTex, uv).rgb, vec3(0.299, 0.587, 0.114));

	// Profundidad falsa: lo mas brillante esta "mas cerca" y se desplaza mas.
	uv += uMouse * (0.004 + lum * 0.016);

	// Calor: el aire tiembla mas cerca del suelo y sobre el metal al rojo.
	float heat = smoothstep(0.25, 0.9, lum) + (1.0 - vUv.y) * 0.4;
	vec2 flow = vec2(noise(uv * 13.0 + vec2(0.0, -uTime * 0.55)), noise(uv * 13.0 + vec2(5.2, -uTime * 0.45))) - 0.5;
	uv += flow * 0.0065 * heat;

	vec3 col = texture2D(uTex, uv).rgb;
	col = pow(col, vec3(1.1));

	// Las venas: el rojo saturado late.
	float hot = smoothstep(0.3, 0.75, col.r - (col.g + col.b) * 0.5);
	col += vec3(1.0, 0.32, 0.12) * hot * (0.16 + 0.14 * sin(uTime * 1.7 + uv.y * 18.0 + uv.x * 6.0));

	// Fundido hacia el fondo donde va el texto, y hacia abajo.
	float side = mix(1.0, smoothstep(0.04, uSideEnd, vUv.x), wide * (1.0 - uPlain));
	float top = mix(smoothstep(1.0, 0.42, vUv.y) * 0.75 + 0.1, 1.0, max(wide, uPlain));
	float floorFade = mix(1.0, smoothstep(0.0, 0.28, vUv.y), uFloor);
	col = mix(uBg, col, side * top * floorFade);

	// Revelado: el papel se quema al reves, con el borde encendido.
	float n = fbm(vUv * vec2(3.4, 2.3) + 4.0);
	float front = uReveal * 1.3 - 0.15;
	float shown = smoothstep(front + 0.015, front - 0.015, n);
	float rim = smoothstep(0.1, 0.0, abs(n - front)) * (1.0 - smoothstep(0.85, 1.0, uReveal));
	col = mix(uBg, col, shown);
	col += vec3(1.0, 0.4, 0.1) * rim * 1.5 * side;

	gl_FragColor = vec4(col, 1.0);
}`;

const EMBER_VERTEX = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform float uPixel;
uniform vec2 uMouse;
varying float vLife;
varying float vSeed;
void main() {
	float speed = mix(0.025, 0.085, aSeed.y);
	float life = fract(aSeed.x + uTime * speed);
	float x = aSeed.z * 2.0 - 1.0;
	// Deriva: zigzag fino mas un empuje lateral que crece al subir.
	x += sin(uTime * (0.35 + aSeed.w) + aSeed.x * 40.0) * 0.045 + life * life * (aSeed.w - 0.45) * 0.55;
	float y = -1.08 + life * 2.3;
	vec2 pos = vec2(x, y) - uMouse * 0.05 * aSeed.y;
	gl_Position = vec4(pos, 0.0, 1.0);
	gl_PointSize = uPixel * mix(1.5, 6.5, aSeed.w * aSeed.w) * (1.0 - life * 0.55);
	vLife = life;
	vSeed = aSeed.x;
}`;

const EMBER_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uReveal;
varying float vLife;
varying float vSeed;
void main() {
	float d = length(gl_PointCoord - 0.5);
	float glow = smoothstep(0.5, 0.0, d);
	glow *= glow;
	float flicker = 0.6 + 0.4 * sin(uTime * 7.0 + vSeed * 90.0);
	vec3 color = mix(vec3(1.0, 0.74, 0.4), vec3(0.92, 0.16, 0.1), vLife);
	gl_FragColor = vec4(color, glow * flicker * sin(vLife * 3.14159) * uReveal);
}`;

/*
 * hero: pantalla completa del home. banner: franja ancha y baja del perfil, encuadrada en la cara del campeon.
 * card: arte de una tarjeta (podio del ranking), sin fundidos propios: los pone la tarjeta con una mascara CSS.
 */
const VARIANTS = {
	hero: { embers: 380, reveal: 2.6, zoom: 1.1, shift: 0.09, lift: 0.02, sideEnd: 0.66, floor: 1, plain: 0 },
	// El banner no funde hacia abajo en el shader: lo hace una mascara CSS, para mezclarse con el fondo de la pagina.
	banner: { embers: 160, reveal: 1.6, zoom: 1.04, shift: 0.04, lift: 0.09, sideEnd: 0.5, floor: 0, plain: 0 },
	card: { embers: 70, reveal: 1.8, zoom: 1.14, shift: 0, lift: 0.03, sideEnd: 0.5, floor: 0, plain: 1 },
} as const;

export function HeroScene({ src, variant = 'hero' }: { src: string; variant?: keyof typeof VARIANTS }) {
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [ready, setReady] = useState(false);

	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas) return;
		let disposed = false;
		let cleanup = () => {};
		const settings = VARIANTS[variant];
		const EMBER_COUNT = settings.embers;
		const REVEAL_SECONDS = settings.reveal;

		void import('three').then((THREE) => {
			if (disposed) return;
			let renderer: InstanceType<typeof THREE.WebGLRenderer>;
			try {
				renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
			} catch {
				return; // Sin WebGL: queda el fondo ambiental.
			}
			const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			const pixelRatio = Math.min(window.devicePixelRatio, 1.75);
			renderer.setPixelRatio(pixelRatio);

			const scene = new THREE.Scene();
			const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
			const shared = {
				uTime: { value: 0 },
				uReveal: { value: reduceMotion ? 1 : 0 },
				uMouse: { value: new THREE.Vector2() },
			};

			const quadMaterial = new THREE.ShaderMaterial({
				vertexShader: QUAD_VERTEX,
				fragmentShader: QUAD_FRAGMENT,
				depthTest: false,
				uniforms: {
					...shared,
					uTex: { value: null },
					uRes: { value: new THREE.Vector2(1, 1) },
					uImgAspect: { value: 1.69 },
					uBg: { value: new THREE.Color('#09080a') },
					uZoom: { value: settings.zoom },
					uShift: { value: settings.shift },
					uLift: { value: settings.lift },
					uSideEnd: { value: settings.sideEnd },
					uFloor: { value: settings.floor },
					uPlain: { value: settings.plain },
				},
			});
			const quadGeometry = new THREE.PlaneGeometry(2, 2);
			scene.add(new THREE.Mesh(quadGeometry, quadMaterial));

			const seeds = new Float32Array(EMBER_COUNT * 4);
			for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
			const emberGeometry = new THREE.BufferGeometry();
			emberGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(EMBER_COUNT * 3), 3));
			emberGeometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));
			const emberMaterial = new THREE.ShaderMaterial({
				vertexShader: EMBER_VERTEX,
				fragmentShader: EMBER_FRAGMENT,
				transparent: true,
				depthTest: false,
				blending: THREE.AdditiveBlending,
				uniforms: { ...shared, uPixel: { value: pixelRatio } },
			});
			const embers = new THREE.Points(emberGeometry, emberMaterial);
			embers.frustumCulled = false;
			embers.renderOrder = 1;
			if (!reduceMotion) scene.add(embers);

			const render = () => renderer.render(scene, camera);
			const resize = () => {
				const { clientWidth: w, clientHeight: h } = canvas;
				if (w === 0 || h === 0) return;
				renderer.setSize(w, h, false);
				quadMaterial.uniforms.uRes?.value.set(w, h);
				if (reduceMotion && quadMaterial.uniforms.uTex?.value) render();
			};
			const resizeObserver = new ResizeObserver(resize);
			resizeObserver.observe(canvas);

			// El mouse se suaviza en el loop: nunca toca estado de React.
			const target = new THREE.Vector2();
			const onPointer = (event: PointerEvent) => {
				target.set((event.clientX / window.innerWidth) * 2 - 1, -((event.clientY / window.innerHeight) * 2 - 1));
			};
			if (!reduceMotion) window.addEventListener('pointermove', onPointer, { passive: true });

			let frame = 0;
			let visible = true;
			let startedAt = 0;
			const clock = new THREE.Clock();
			const tick = () => {
				frame = 0;
				if (!visible || document.hidden) return;
				const time = clock.getElapsedTime();
				shared.uTime.value = time;
				shared.uReveal.value = Math.min(1, (time - startedAt) / REVEAL_SECONDS);
				shared.uMouse.value.lerp(target, 0.05);
				render();
				frame = requestAnimationFrame(tick);
			};
			const wake = () => {
				if (!frame && !reduceMotion && quadMaterial.uniforms.uTex?.value) frame = requestAnimationFrame(tick);
			};
			const visibility = new IntersectionObserver(([entry]) => {
				visible = entry?.isIntersecting ?? true;
				wake();
			});
			visibility.observe(canvas);
			document.addEventListener('visibilitychange', wake);

			const loader = new THREE.TextureLoader();
			loader.setCrossOrigin('anonymous');
			const texture = loader.load(src, (loaded) => {
				if (disposed) return;
				const image = loaded.image as HTMLImageElement;
				if (quadMaterial.uniforms.uImgAspect) quadMaterial.uniforms.uImgAspect.value = image.width / image.height;
				if (quadMaterial.uniforms.uTex) quadMaterial.uniforms.uTex.value = loaded;
				resize();
				startedAt = clock.getElapsedTime();
				setReady(true);
				if (reduceMotion) render();
				else wake();
			});
			texture.minFilter = THREE.LinearFilter;
			texture.generateMipmaps = false;

			cleanup = () => {
				cancelAnimationFrame(frame);
				resizeObserver.disconnect();
				visibility.disconnect();
				window.removeEventListener('pointermove', onPointer);
				document.removeEventListener('visibilitychange', wake);
				texture.dispose();
				quadGeometry.dispose();
				quadMaterial.dispose();
				emberGeometry.dispose();
				emberMaterial.dispose();
				renderer.dispose();
			};
		});

		return () => {
			disposed = true;
			cleanup();
		};
	}, [src, variant]);

	return (
		<canvas
			ref={canvasRef}
			aria-hidden
			className={`absolute inset-0 size-full transition-opacity duration-700 ${ready ? 'opacity-100' : 'opacity-0'}`}
		/>
	);
}
