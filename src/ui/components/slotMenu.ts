import { TargetCount } from "@/defs/types";

/** Whether a slot offers the total/average calculation choice. */
export function slotShowsCalcType(option: TargetCount): boolean {
	return (
		option !== TargetCount.CURRENT_FILE &&
		option !== TargetCount.CURRENT_DAY &&
		option !== TargetCount.LAST_DAY &&
		option !== TargetCount.WHOLE_VAULT &&
		option !== TargetCount.CURRENT_STREAK
	);
}
