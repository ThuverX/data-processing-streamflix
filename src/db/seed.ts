import { seed } from "drizzle-seed";
import { is } from "drizzle-orm";
import { PgTable } from "drizzle-orm/pg-core";
import { db } from "./index";
import * as schema from "./schema";

// top level await is allowed here

try {
	// @ts-ignore
	await seed(db, schema, { count: 100 }).refine(() =>
		Object.fromEntries(
			Object.entries(schema)
				.filter(
					([_, table]) => is(table, PgTable) && "deleted_at" in table,
				)
				.map(([name]) => [
					name,
					{
						columns: {
							deleted_at: false as const,
						},
					},
				]),
		),
	);
} finally {
	// @ts-ignore
	await db.$client.close();
}
