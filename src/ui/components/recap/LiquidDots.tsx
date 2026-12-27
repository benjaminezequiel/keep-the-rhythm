import React, { useEffect, useRef, useState, type ReactNode } from "react";
import { LiquidSurface } from "./liquid";
import { DOT_SHAPES, type DotShape } from "./looks";

const REVEAL_MS = 1400;
/** Steps of the liquid per second, whatever the refresh rate. */
const LIQUID_STEPS = 60;
const CLICK_STRENGTH = 0.36;
const DRAG_STRENGTH = 0.1;

const VERTEX = `
attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }
`;

/** One dot per cell. A slow swell of light moves through them, and they
 * float on the liquid surface: they grow on its crests, shrink in its
 * troughs and drift down its slopes. */
const FRAGMENT = `
precision highp float;
uniform vec2 u_size;
uniform float u_ratio;
uniform float u_pitch;
uniform vec2 u_grid;
uniform float u_count;
uniform vec2 u_pointer;
uniform float u_hover;
// 1 when the dots show values of their own instead of only the swell.
uniform float u_data;
// Place in DOT_SHAPES.
uniform float u_shape;
uniform float u_time;
uniform vec3 u_color;
uniform vec3 u_accent;
// Per dot: height, slope across, slope down and its value, from 0 to 1.
uniform sampler2D u_liquid;

float swell(vec2 position) {
	vec2 p = position * 0.0085;
	// Bends the wave fronts, so that they never look like straight bars.
	p += 0.5 * vec2(
		sin(p.y * 1.4 + u_time * 0.31),
		cos(p.x * 1.1 - u_time * 0.23)
	);
	float broad = 0.5 + 0.5 * sin(dot(p, vec2(1.5, -1.15)) - u_time * 0.5);
	float cross_ = 0.5 + 0.5 * sin(dot(p, vec2(1.0, 1.9)) + u_time * 0.37);
	float fine = 0.5 + 0.5 * sin(dot(p, vec2(3.4, -2.2)) - u_time * 0.9);
	// Squared: narrow bright crests between wide calm troughs, as on water.
	return broad * broad * (0.62 + 0.38 * cross_) + 0.16 * cross_ * fine;
}

/** Distance to the edge of a shape in a box from -1 to 1; negative inside. */
float shapeEdge(vec2 p) {
	vec2 q = abs(p);
	if (u_shape < 0.5) return length(p) - 1.0;
	if (u_shape < 1.5) {
		vec2 edge = q - 0.75;
		return length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0) - 0.25;
	}
	if (u_shape < 2.5) return (q.x + q.y - 1.0) * 0.7071;
	if (u_shape < 3.5) return max(q.x, q.x * 0.5 + q.y * 0.866) - 0.866;
	if (u_shape < 4.5) {
		return min(
			max(q.x - 1.0, q.y - 0.36),
			max(q.x - 0.36, q.y - 1.0)
		);
	}
	if (u_shape < 5.5) {
		return max(1.0 - length(q - 1.0), max(q.x, q.y) - 1.0);
	}
	// A heart: a square on its corner with half a circle on two sides.
	vec2 h = vec2(q.x * 0.6, 0.55 - p.y * 0.6);
	if (h.x + h.y > 1.0) {
		return (length(h - vec2(0.25, 0.75)) - 0.3536) / 0.6;
	}
	vec2 top = h - vec2(0.0, 1.0);
	vec2 side = h - 0.5 * max(h.x + h.y, 0.0);
	return sqrt(min(dot(top, top), dot(side, side))) * sign(h.x - h.y) / 0.6;
}

void main() {
	vec2 point = gl_FragCoord.xy / u_ratio;
	point.y = u_size.y - point.y;
	vec2 cell = floor(point / u_pitch);
	float index = cell.y * u_grid.x + cell.x;
	if (cell.x >= u_grid.x || index >= u_count) {
		gl_FragColor = vec4(0.0);
		return;
	}
	vec2 center = (cell + 0.5) * u_pitch;

	vec4 texel = texture2D(u_liquid, (cell + 0.5) / u_grid);
	float value = texel.a;
	vec3 liquid = texel.rgb * 2.0 - 1.0;
	// Bytes cannot hold an exact 0.
	liquid *= step(0.006, abs(liquid));
	float height = liquid.r;
	float grain = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
	float wave = clamp(swell(center) + (grain - 0.5) * 0.12, 0.0, 1.0);
	// Strongest under the pointer, and falls off with the distance.
	float away = distance(center, u_pointer) / 30.0;
	float lens = u_hover * exp(-away * away);

	float radius = mix(
		clamp(0.17 + 0.17 * wave + 0.22 * height + 0.14 * lens, 0.08, 0.44),
		clamp(0.07 + (0.36 + 0.02 * wave) * value + 0.05 * height + 0.06 * lens, 0.06, 0.47),
		u_data
	);
	// Never past the edge of its cell, where it would be cut off.
	// Dots with a value also bob a little on their own. The water moves them
	// less, so that their sizes stay readable.
	vec2 bob = 0.02 * u_data * vec2(sin(u_time * 0.5 + grain * 6.3), cos(u_time * 0.4 + grain * 11.0));
	vec2 drift = clamp(bob - liquid.gb * mix(0.3, 0.1, u_data), radius - 0.5, 0.5 - radius);
	center += drift * u_pitch;
	radius *= u_pitch;

	float shape = shapeEdge((point - center) / radius) * radius;
	float alpha = clamp(0.5 - shape * u_ratio, 0.0, 1.0);

	vec3 color = mix(u_color, u_accent, clamp(0.4 * max(height, 0.0) + lens, 0.0, 1.0));
	alpha *= mix(
		clamp(0.3 + 0.7 * wave + 0.6 * height + lens, 0.12, 1.0),
		clamp(0.3 + 0.7 * value + 0.15 * height + lens, 0.2, 1.0),
		u_data
	);
	gl_FragColor = vec4(color * alpha, alpha);
}
`;

const UNIFORMS = [
	"u_size",
	"u_ratio",
	"u_pitch",
	"u_grid",
	"u_count",
	"u_pointer",
	"u_hover",
	"u_data",
	"u_shape",
	"u_time",
	"u_color",
	"u_accent",
	"u_liquid",
] as const;

type Uniforms = Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;

function createProgram(gl: WebGLRenderingContext): Uniforms | null {
	const program = gl.createProgram();
	if (!program) return null;
	for (const [type, source] of [
		[gl.VERTEX_SHADER, VERTEX],
		[gl.FRAGMENT_SHADER, FRAGMENT],
	] as const) {
		const shader = gl.createShader(type);
		if (!shader) return null;
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
	}
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
	gl.useProgram(program);

	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	// One triangle that covers the whole canvas.
	gl.bufferData(
		gl.ARRAY_BUFFER,
		new Float32Array([-1, -1, 3, -1, -1, 3]),
		gl.STATIC_DRAW,
	);
	const position = gl.getAttribLocation(program, "a_position");
	gl.enableVertexAttribArray(position);
	gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

	return Object.fromEntries(
		UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
	) as Uniforms;
}

/** The surface and the values as a texture with one pixel per dot. */
function createLiquidTexture(gl: WebGLRenderingContext) {
	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
	for (const [name, value] of [
		[gl.TEXTURE_MIN_FILTER, gl.NEAREST],
		[gl.TEXTURE_MAG_FILTER, gl.NEAREST],
		// Needed for sizes that are not a power of two.
		[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
		[gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
	]) {
		gl.texParameteri(gl.TEXTURE_2D, name, value);
	}
	let pixels = new Uint8Array(0);
	const toByte = (value: number) =>
		Math.round((Math.min(Math.max(value, -1), 1) * 0.5 + 0.5) * 255);
	return (surface: LiquidSurface, values?: number[]) => {
		const { columns, rows } = surface;
		if (pixels.length !== columns * rows * 4) {
			pixels = new Uint8Array(columns * rows * 4);
		}
		for (let row = 0, i = 0; row < rows; row++) {
			for (let column = 0; column < columns; column++, i += 4) {
				pixels[i] = toByte(surface.at(column, row));
				pixels[i + 1] = toByte(
					surface.at(column + 1, row) - surface.at(column - 1, row),
				);
				pixels[i + 2] = toByte(
					surface.at(column, row + 1) - surface.at(column, row - 1),
				);
				pixels[i + 3] = Math.round(
					(values?.[row * columns + column] ?? 0) * 255,
				);
			}
		}
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.RGBA,
			columns,
			rows,
			0,
			gl.RGBA,
			gl.UNSIGNED_BYTE,
			pixels,
		);
	};
}

/** Reads any CSS color as red, green and blue from 0 to 1. */
function toRgb(color: string): [number, number, number] {
	const context = createEl("canvas").getContext("2d");
	if (!context) return [0.5, 0.5, 0.5];
	context.fillStyle = color;
	context.fillRect(0, 0, 1, 1);
	const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
	return [red / 255, green / 255, blue / 255];
}

export interface DotGrid {
	columns: number;
	rows: number;
	pitch: number;
	dots: number;
}

interface LiquidDotsProps {
	isActive: boolean;
	shape: DotShape;
	/** Places the dots in an area, in pixels. */
	getGrid: (width: number, height: number) => DotGrid;
	/** Size of each dot, from 0 to 1. Without them a swell moves through. */
	values?: number[];
	/** Tells how many dots there are. */
	onDots?: (count: number) => void;
	/** The dot under the pointer, or -1. */
	onSelect: (dot: number) => void;
	/** Shown where WebGL is not available. */
	fallback: ReactNode;
}

/** Dots that float on water, which the pointer and clicks disturb. Fills its
 * parent. */
export const LiquidDots = (props: LiquidDotsProps) => {
	const { isActive, values, fallback } = props;
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [isSupported, setIsSupported] = useState(true);
	const input = useRef(props);
	input.current = props;
	const revealed = useRef(false);
	const redraw = useRef<(() => void) | null>(null);

	useEffect(() => {
		const canvas = canvasRef.current;
		const win = canvas?.ownerDocument.defaultView;
		if (!canvas || !win || !isActive) return;
		const gl = canvas.getContext("webgl", { premultipliedAlpha: true });
		const uniforms = gl && createProgram(gl);
		if (!gl || !uniforms) {
			setIsSupported(false);
			return;
		}

		const still = win.matchMedia(
			"(prefers-reduced-motion: reduce)",
		).matches;
		const start = win.performance.now();
		const uploadLiquid = createLiquidTexture(gl);
		let liquid = new LiquidSurface(1, 1);
		let lastStep = start;
		/** Where the pointer last was, to know how it moves. */
		let last: { x: number; y: number } | null = null;
		const pointer = { x: 0, y: 0, targetX: 0, targetY: 0, over: false };
		let hover = 0;
		let selectedDot = -1;
		let frame = 0;
		/** Remembers the last color, since reading one is slow. */
		const createColor = () => {
			let css = "";
			let rgb = [0, 0, 0];
			return (next: string) => {
				if (next !== css) rgb = toRgb((css = next));
				return rgb;
			};
		};
		const toColor = createColor();
		const toAccent = createColor();

		const getGrid = () =>
			input.current.getGrid(canvas.clientWidth, canvas.clientHeight);
		const draw = (now: number) => {
			frame = 0;
			const width = canvas.clientWidth;
			const height = canvas.clientHeight;
			const ratio = Math.min(win.devicePixelRatio || 1, 2);
			if (width === 0 || height === 0) {
				if (!still) schedule();
				return;
			}
			const pixelWidth = Math.round(width * ratio);
			const pixelHeight = Math.round(height * ratio);
			if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
				canvas.width = pixelWidth;
				canvas.height = pixelHeight;
				gl.viewport(0, 0, pixelWidth, pixelHeight);
			}
			// The theme and the key color can change while the dialog is open.
			const style = win.getComputedStyle(canvas);
			const color = toColor(style.color);
			const accent = toAccent(style.outlineColor);

			const seconds = (now - start) / 1000;
			const progress =
				still || revealed.current
					? 1
					: Math.min((now - start) / REVEAL_MS, 1);
			if (progress === 1) revealed.current = true;

			const glide = still ? 1 : 0.22;
			pointer.x += (pointer.targetX - pointer.x) * glide;
			pointer.y += (pointer.targetY - pointer.y) * glide;
			hover += ((pointer.over ? 1 : 0) - hover) * (still ? 1 : 0.12);

			const { columns, rows, pitch, dots: count } = getGrid();
			input.current.onDots?.(count);
			if (liquid.columns !== columns || liquid.rows !== rows) {
				liquid = new LiquidSurface(columns, rows);
			}
			// After a pause, such as a hidden window, it does not catch up.
			const stepLength = 1000 / LIQUID_STEPS;
			lastStep = Math.max(lastStep, now - 5 * stepLength);
			while (!still && now - lastStep >= stepLength) {
				liquid.step();
				lastStep += stepLength;
			}
			uploadLiquid(liquid, input.current.values);
			gl.uniform2f(uniforms.u_size, width, height);
			gl.uniform1f(uniforms.u_ratio, ratio);
			gl.uniform1f(uniforms.u_pitch, pitch);
			gl.uniform2f(uniforms.u_grid, columns, rows);
			gl.uniform1i(uniforms.u_liquid, 0);
			gl.uniform1f(
				uniforms.u_count,
				Math.ceil(count * (1 - Math.pow(1 - progress, 3))),
			);
			gl.uniform2f(uniforms.u_pointer, pointer.x, pointer.y);
			gl.uniform1f(uniforms.u_hover, hover);
			gl.uniform1f(uniforms.u_data, input.current.values ? 1 : 0);
			gl.uniform1f(
				uniforms.u_shape,
				DOT_SHAPES.findIndex(({ id }) => id === input.current.shape),
			);
			gl.uniform1f(uniforms.u_time, still ? 0 : seconds);
			gl.uniform3f(uniforms.u_color, color[0], color[1], color[2]);
			gl.uniform3f(uniforms.u_accent, accent[0], accent[1], accent[2]);
			gl.drawArrays(gl.TRIANGLES, 0, 3);
			if (!still) schedule();
		};
		const schedule = () => {
			if (!frame) frame = win.requestAnimationFrame(draw);
		};

		const select = (dot: number) => {
			if (dot === selectedDot) return;
			selectedDot = dot;
			input.current.onSelect(dot);
		};
		/** Position in dots, and the dot there, or -1. */
		const locate = (event: PointerEvent) => {
			const box = canvas.getBoundingClientRect();
			const { columns, pitch, dots: count } = getGrid();
			const x = (event.clientX - box.left) / pitch;
			const y = (event.clientY - box.top) / pitch;
			const dot = Math.floor(y) * columns + Math.floor(x);
			const isOnDot =
				x >= 0 && x < columns && y >= 0 && dot >= 0 && dot < count;
			return { x, y, pitch, dot: isOnDot ? dot : -1 };
		};
		const onMove = (event: PointerEvent) => {
			const { x, y, dot, pitch } = locate(event);
			select(dot);
			pointer.targetX = x * pitch;
			pointer.targetY = y * pitch;
			if (!pointer.over && hover < 0.05) {
				// Start where the pointer came in, not where it last was.
				pointer.x = pointer.targetX;
				pointer.y = pointer.targetY;
			}
			pointer.over = true;
			if (last && !still) {
				const moveX = x - last.x;
				const moveY = y - last.y;
				const length = Math.hypot(moveX, moveY);
				// Fast movements skip dots; the wake has to be continuous.
				const parts = Math.min(Math.max(Math.ceil(length), 1), 40);
				const scale =
					(DRAG_STRENGTH * Math.min(length, 3)) /
					Math.max(length, 0.001);
				for (let part = 1; part <= parts; part++) {
					liquid.drag(
						last.x + (moveX * part) / parts,
						last.y + (moveY * part) / parts,
						moveX * scale,
						moveY * scale,
					);
				}
			}
			last = { x, y };
			schedule();
		};
		const onPress = (event: PointerEvent) => {
			if (still) return;
			const { x, y } = locate(event);
			liquid.drop(x, y, CLICK_STRENGTH);
		};
		const onLeave = () => {
			last = null;
			pointer.over = false;
			select(-1);
			schedule();
		};

		const resizeObserver = new ResizeObserver(schedule);
		resizeObserver.observe(canvas);
		canvas.addEventListener("pointermove", onMove);
		canvas.addEventListener("pointerdown", onPress);
		canvas.addEventListener("pointerleave", onLeave);
		redraw.current = schedule;
		schedule();
		return () => {
			redraw.current = null;
			win.cancelAnimationFrame(frame);
			resizeObserver.disconnect();
			canvas.removeEventListener("pointermove", onMove);
			canvas.removeEventListener("pointerdown", onPress);
			canvas.removeEventListener("pointerleave", onLeave);
			input.current.onSelect(-1);
		};
	}, [isActive, values]);

	// Without motion nothing else would show a new shape or color.
	useEffect(() => redraw.current?.());

	if (!isSupported) return <>{fallback}</>;
	return (
		<div className="ktr-recap__canvas">
			<canvas ref={canvasRef} aria-hidden="true" />
		</div>
	);
};
