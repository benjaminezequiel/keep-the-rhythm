/**
 * One debounced, serialized writer for data.json (1.4). All saves go
 * through here: bursts coalesce into a single write, overlapping writes
 * never run concurrently, and `flush()` (used on unload) writes pending
 * data immediately.
 */
export class JsonWriter {
	private timer: ReturnType<typeof setTimeout> | number | null = null;
	private pending = false;
	private queue: Promise<void> = Promise.resolve();

	constructor(
		private readonly write: () => Promise<void>,
		private readonly debounceMs: number = 1000,
	) {}

	schedule(): void {
		this.pending = true;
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
		this.pending = false;
	}
}
