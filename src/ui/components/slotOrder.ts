/** Returns a new array with the item at `from` moved to `to`
 * (clamped to the array bounds). Out-of-range sources return an
 * equal copy; the input array is never mutated. */
export function moveSlot<T>(slots: T[], from: number, to: number): T[] {
	if (from < 0 || from >= slots.length) return [...slots];
	const clampedTo = Math.max(0, Math.min(to, slots.length - 1));
	if (from === clampedTo) return [...slots];
	const next = [...slots];
	const [moved] = next.splice(from, 1);
	next.splice(clampedTo, 0, moved);
	return next;
}
