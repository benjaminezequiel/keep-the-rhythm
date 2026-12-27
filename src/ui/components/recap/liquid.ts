/** Pull of each point toward its neighbors; higher is a faster wave. */
const TENSION = 0.16;
/** Part of the speed that is left after each step. */
const DAMPING = 0.978;
/** Pulls the surface back to rest, so that it does not stay tilted. */
const RETURN = 0.004;
const LIMIT = 1;

/** A shallow surface of water, as a grid of heights around 0. Waves travel
 * between neighbors and bounce off the edges. Positions are in cells. */
export class LiquidSurface {
	readonly heights: Float32Array;
	private readonly speeds: Float32Array;

	constructor(
		readonly columns: number,
		readonly rows: number,
	) {
		this.heights = new Float32Array(columns * rows);
		this.speeds = new Float32Array(columns * rows);
	}

	/** Height at a cell; outside the grid, that of the nearest edge. */
	at(column: number, row: number): number {
		const x = Math.min(Math.max(column, 0), this.columns - 1);
		const y = Math.min(Math.max(row, 0), this.rows - 1);
		return this.heights[y * this.columns + x];
	}

	/** Something falls in: the surface dips and springs back in rings. */
	drop(x: number, y: number, strength: number, radius = 1.6) {
		this.forEachNear(x, y, radius, (index, _dx, _dy, weight) => {
			this.speeds[index] -= strength * weight;
		});
	}

	/** Something moves through by (moveX, moveY): the water rises in front
	 * of it and sinks behind it. */
	drag(x: number, y: number, moveX: number, moveY: number, radius = 1.8) {
		this.forEachNear(x, y, radius, (index, dx, dy, weight) => {
			this.speeds[index] += ((dx * moveX + dy * moveY) / radius) * weight;
		});
	}

	step() {
		const { columns, rows, heights, speeds } = this;
		for (let y = 0; y < rows; y++) {
			for (let x = 0; x < columns; x++) {
				const index = y * columns + x;
				const height = heights[index];
				// An edge has itself as its neighbor, so waves bounce off it.
				const pull =
					heights[x > 0 ? index - 1 : index] +
					heights[x < columns - 1 ? index + 1 : index] +
					heights[y > 0 ? index - columns : index] +
					heights[y < rows - 1 ? index + columns : index] -
					4 * height;
				speeds[index] =
					(speeds[index] + pull * TENSION - height * RETURN) *
					DAMPING;
			}
		}
		// Only after every speed is known, so that no side goes first.
		for (let index = 0; index < heights.length; index++) {
			heights[index] = Math.min(
				Math.max(heights[index] + speeds[index], -LIMIT),
				LIMIT,
			);
		}
	}

	private forEachNear(
		x: number,
		y: number,
		radius: number,
		visit: (index: number, dx: number, dy: number, weight: number) => void,
	) {
		const reach = Math.ceil(radius * 2);
		const column = Math.floor(x);
		const row = Math.floor(y);
		for (let r = row - reach; r <= row + reach; r++) {
			if (r < 0 || r >= this.rows) continue;
			for (let c = column - reach; c <= column + reach; c++) {
				if (c < 0 || c >= this.columns) continue;
				const dx = c + 0.5 - x;
				const dy = r + 0.5 - y;
				const weight = Math.exp(
					-(dx * dx + dy * dy) / (radius * radius),
				);
				visit(r * this.columns + c, dx, dy, weight);
			}
		}
	}
}
