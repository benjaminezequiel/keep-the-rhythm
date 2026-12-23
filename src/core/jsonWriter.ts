/**
 * One debounced, serialized writer for data.json (1.4). All saves go
 * through here: bursts coalesce into a single write, overlapping writes
 * never run concurrently, and `flush()` (used on unload) writes pending
 * data immediately.
 *
 * The debounce timer resets on every schedule(), so nonstop typing would
 * otherwise postpone a write indefinitely. A maxWait timer, started on
 * the first schedule() of a burst and not reset, forces a write at most
 * maxWaitMs after the first unsaved change (3.1).
 */
export class JsonWriter {
	private timer: ReturnType<typeof setTimeout> | number | null = null;
	private maxTimer: ReturnType<typeof setTimeout> | number | null = null;
	private pending = false;
	private queue: Promise<void> = Promise.resolve();

	constructor(
		private readonly write: () => Promise<void>,
		private readonly debounceMs: number = 1000,
		private readonly maxWaitMs: number = 10000,
	) {}

	schedule(): void {
		this.pending = true;
		if (this.maxTimer === null) {
			this.maxTimer = window.setTimeout(() => {
				this.maxTimer = null;
				void this.flush();
			}, this.maxWaitMs);
		}
		if (this.timer !== null) window.clearTimeout(this.timer);
		this.timer = window.setTimeout(() => {
			this.timer = null;
			void this.flush();
		}, this.debounceMs);
	}

	/** Writes pending data now, cancelling any scheduled write. */
	async flush(): Promise<void> {
		if (this.timer !== null) {
			window.clearTimeout(this.timer);
			this.timer = null;
		}
		if (this.maxTimer !== null) {
			window.clearTimeout(this.maxTimer);
			this.maxTimer = null;
		}
		if (!this.pending) return;
		this.pending = false;
		this.queue = this.queue.then(() => this.write());
		await this.queue;
	}

	cancel(): void {
		if (this.timer !== null) {
			window.clearTimeout(this.timer);
			this.timer = null;
		}
		if (this.maxTimer !== null) {
			window.clearTimeout(this.maxTimer);
			this.maxTimer = null;
		}
		this.pending = false;
	}
}
