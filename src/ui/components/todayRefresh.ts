import { TargetCount } from "@/defs/types";

// Every TargetCount is computed from today: ranges end today, LAST_DAY is
// the last 24 hours, CURRENT_STREAK and WHOLE_VAULT are updated by typing.
export function dependsOnToday(_option: TargetCount): boolean {
	return true;
}
