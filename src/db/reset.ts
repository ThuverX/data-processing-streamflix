import { reset } from "drizzle-seed";
import { db } from "./index";
import * as schema from "./schema";

try {
	// @ts-ignore
	await reset(db, schema);
} finally {
	// @ts-ignore
	await db.$client.close();
}
