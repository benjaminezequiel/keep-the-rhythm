import { getDB } from "@/db/db";
import { createMockActivity } from "./mockActivity";

/** Fills the database with made-up activity. To fill data.json instead,
 * run `npm run mock-data`. */
export async function mockDailyActivity() {
	await getDB().dailyActivity.bulkPut(createMockActivity(new Date()));
}
